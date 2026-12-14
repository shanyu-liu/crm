import type { ClueRegionAssignment } from '@/api/clue'
import { formatRegionPath } from '@/utils/constants/chinaRegion'
import {
  formatPersonRecordRef,
  isRegionConflict,
  type RegionAssignmentUser
} from './regionAssignmentExcel'

/**
 * 人员显示名：写成「姓名（工号）」，无工号时只显示姓名。
 * @param users 人员清单
 * @param codeForAll true 时每人都附工号（选人下拉，可按工号搜索）；false 时只给同名人员附工号（列表展示）
 */
export function buildAssignmentUserLabels(
  users: RegionAssignmentUser[],
  codeForAll = false
): Map<number, string> {
  const counts = new Map<string, number>()
  for (const user of users) counts.set(user.name, (counts.get(user.name) ?? 0) + 1)
  return new Map(
    users.map(({ id, name, code }) => [
      id,
      code && (codeForAll || (counts.get(name) ?? 0) > 1) ? `${name}（${code}）` : name
    ])
  )
}

/**
 * 保存前检查所选人员仍存在且启用。
 * retained：已保存配置里本来就负责这些地域的人员（见 retainedUserIds），其中停用或已删除的放行，分配时自动跳过；
 * 新加入的停用人员、不存在的人员一律拒绝。
 */
export function validateAssignmentUsers(
  ids: number[],
  users: RegionAssignmentUser[],
  retained: ReadonlySet<number> = new Set(),
  regionLabel = ''
): string | null {
  const byId = new Map(users.map((user) => [user.id, user]))
  const where = regionLabel ? `地域「${regionLabel}」的` : ''
  for (const id of new Set(ids)) {
    if (retained.has(id)) continue
    const user = byId.get(id)
    if (!user) return `${where}人员 ID ${id} 已不存在，请移除后重试`
    if (user.status !== 1) return `${where}人员「${user.name}」已停用，不能新加入分配，请移除后重试`
  }
  return null
}

/** 编辑使用独立副本，只有确认后才回填配置。 */
export function copyAssignment(row: ClueRegionAssignment): ClueRegionAssignment {
  return {
    regionPaths: row.regionPaths.map((path) => [...path]),
    userIds: [...row.userIds]
  }
}

/** 校验组内和组间的重复地域与上下级覆盖。 */
export function validateAssignment(row: ClueRegionAssignment, occupied: string[][]): string | null {
  if (!row.regionPaths.length || !row.userIds.length) return '请选择地域和对应人员'
  if (new Set(row.userIds).size !== row.userIds.length) return '对应人员不可重复'
  for (const [index, path] of row.regionPaths.entries()) {
    if (
      isRegionConflict(path, occupied) ||
      isRegionConflict(path, row.regionPaths.slice(0, index))
    ) {
      return `地域重复或重叠：「${formatRegionPath(path)}」`
    }
  }
  return null
}

/** savedPath 与 path 相同，或是 path 的上级地域时，path 在 savedPath 的负责范围内。 */
export function isPathCovered(path: string[], savedPath: string[]): boolean {
  return (
    savedPath.length > 0 &&
    savedPath.length <= path.length &&
    savedPath.every((value, index) => value === path[index])
  )
}

/**
 * 已保存配置里本来就负责该地域组全部地域的人员。
 * 地域组的每条路径，都要被某个含该人员的已保存地域组覆盖（路径相同或为其上级）。
 * 所以缩小范围（省→市）照常放行；扩大范围、并组、分两次保存把人挪到别的地域，都不放行。
 * 后端 src/mock/regionAssignRule.ts 用同一口径。
 */
export function retainedUserIds(
  row: ClueRegionAssignment,
  savedRows: ClueRegionAssignment[] = []
): Set<number> {
  if (!row.regionPaths.length) return new Set()
  const candidates = new Set(savedRows.flatMap((saved) => saved.userIds))
  return new Set(
    [...candidates].filter((id) =>
      row.regionPaths.every((path) =>
        savedRows.some(
          (saved) =>
            saved.userIds.includes(id) &&
            saved.regionPaths.some((savedPath) => isPathCovered(path, savedPath))
        )
      )
    )
  )
}

/**
 * 逐个地域组校验人员：已保存配置里原有的停用或已删除人员放行，新加入的拒绝，报错写明地域。
 * 整份配置保存与导入提交共用，保证两条路径与后端口径一致。
 */
export function validateAssignmentRowsUsers(
  rows: ClueRegionAssignment[],
  users: RegionAssignmentUser[],
  savedRows: ClueRegionAssignment[] = []
): string | null {
  for (const row of rows) {
    const userError = validateAssignmentUsers(
      row.userIds,
      users,
      retainedUserIds(row, savedRows),
      row.regionPaths.map(formatRegionPath).join('、')
    )
    if (userError) return userError
  }
  return null
}

export interface InactiveAssignment {
  region: string
  /** 停用人员姓名；已删除的人员显示为「人员档案编号 x（已删除）」 */
  names: string[]
  /** 组内已无可用人员：分配取最精确的地域组、不回退上级组，这些地域的线索会转入公海池 */
  noActive: boolean
}

/** 按地域组汇总配置里仍保留的停用或已删除人员，供保存前提示。 */
export function listInactiveAssignments(
  rows: ClueRegionAssignment[],
  users: RegionAssignmentUser[]
): InactiveAssignment[] {
  const byId = new Map(users.map((user) => [user.id, user]))
  return rows
    .map((row) => {
      const names: string[] = []
      let activeCount = 0
      for (const id of row.userIds) {
        const user = byId.get(id)
        if (!user) names.push(`${formatPersonRecordRef(id)}（已删除）`)
        else if (user.status !== 1) names.push(user.name)
        else activeCount++
      }
      return {
        region: row.regionPaths.map(formatRegionPath).join('、'),
        names,
        noActive: activeCount === 0
      }
    })
    .filter((item) => item.names.length)
}
