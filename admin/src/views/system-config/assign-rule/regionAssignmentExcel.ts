import type { ClueRegionAssignment } from '@/api/clue'
import type { ImportFieldDef } from '@/utils/importExcel'
import { CHINA_REGIONS, formatRegionPath } from '@/utils/constants/chinaRegion'

/** 地域分配表单及 Excel 使用的人员选项。 */
export interface RegionAssignmentUser {
  id: number
  name: string
  username: string
  code: string
  status: number
}

/** 模板和导出共用列名，导出的文件可以直接用于导入。 */
export const REGION_ASSIGNMENT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'regions',
    label: '地域',
    required: true,
    type: 'text',
    width: 36,
    hint: '省或省/市，多个地域用顿号分隔，如 江苏省、广东省/广州市'
  },
  {
    prop: 'assignees',
    label: '对应人员',
    required: false,
    type: 'text',
    width: 36,
    hint: '填写工号时本列供核对。旧表可用姓名或姓名（账号），多个用顿号分隔'
  },
  {
    prop: 'employeeCodes',
    label: '工号',
    required: false,
    allowMissingHeader: true,
    type: 'text',
    width: 36,
    hint: '优先按工号匹配。按轮流分配顺序填写，多个用顿号分隔'
  }
]

/** 地域映射的导入规则。 */
export const REGION_ASSIGNMENT_NOTICE = [
  '每行配置一组地域和对应人员。地域组完全匹配时更新对应人员，新地域组追加。',
  '同一地域不得重复，省与下属市不得同时配置。停用人员不可导入。',
  '工号和对应人员至少填写一列。导入成功后立即保存地域人员配置。'
]

const itemSeparator = /[、，,]/
const userIdPattern = /^用户 ID (\d+)$/

const splitItems = (value: string) =>
  value
    .split(itemSeparator)
    .map((item) => item.trim())
    .filter(Boolean)

const withAccount = (user: RegionAssignmentUser) => `${user.name}（${user.username}）`

/** 同地域或省市上下级均视为冲突。 */
export function isRegionConflict(candidate: string[], occupied: string[][]): boolean {
  return occupied.some((used) => {
    const [short, long] = candidate.length <= used.length ? [candidate, used] : [used, candidate]
    return short.length > 0 && short.every((segment, index) => segment === long[index])
  })
}

function parseRegionPath(value: string): string[] {
  const path = value.split(/[/／]/).map((segment) => segment.trim())
  const [province, city] = path
  const parent = CHINA_REGIONS.find((node) => node.value === province)
  if (
    parent &&
    (path.length === 1 ||
      (path.length === 2 && parent.children?.some((node) => node.value === city)))
  ) {
    return path
  }
  throw new Error(`「地域」包含无效地域「${value}」，请填写省或省/市全称`)
}

function resolveUserId(value: string, users: RegionAssignmentUser[], byCode: boolean): number {
  const qualified = value.replace(/\(([^()]*)\)$/, '（$1）')
  const id = userIdPattern.exec(value)?.[1]
  const field = byCode ? '工号' : '对应人员'
  const matches = users.filter((user) => {
    if (id) return user.id === Number(id)
    if (byCode) return user.code.toUpperCase() === value.toUpperCase()
    return user.name === value || (user.username && withAccount(user) === qualified)
  })
  if (!matches.length) throw new Error(`「${field}」中找不到「${value}」`)
  if (matches.length > 1)
    throw new Error(`「${field}」中「${value}」存在同名或重复工号，请核对人员工号`)
  if (matches[0].status !== 1) throw new Error(`「${field}」中「${value}」对应的人员已停用`)
  return matches[0].id
}

/** 解析一行地域组，保留地域和人员的填写顺序。 */
export function resolveRegionAssignmentRow(
  regions: string,
  assignees: string,
  users: RegionAssignmentUser[],
  employeeCodes = ''
): ClueRegionAssignment {
  const regionPaths = splitItems(regions).map(parseRegionPath)
  const useCodes = !!employeeCodes.trim()
  const userIds = splitItems(useCodes ? employeeCodes : assignees).map((value) =>
    resolveUserId(value, users, useCodes)
  )
  if (!regionPaths.length) throw new Error('「地域」至少填写一项')
  if (!userIds.length) throw new Error('「工号」和「对应人员」至少填写一项')
  const conflict = regionPaths.find((path, index) =>
    isRegionConflict(path, regionPaths.slice(0, index))
  )
  if (conflict) throw new Error(`「地域」重复或重叠：「${formatRegionPath(conflict)}」`)
  if (new Set(userIds).size !== userIds.length) throw new Error('「对应人员」不可重复填写')
  return { regionPaths, userIds }
}

/** 完全匹配的地域组原位更新，其他组按现有地域冲突规则追加。 */
export function mergeRegionAssignment(
  rows: ClueRegionAssignment[],
  assignment: ClueRegionAssignment
): ClueRegionAssignment[] {
  const keys = new Set(assignment.regionPaths.map(formatRegionPath))
  const existingIndex = rows.findIndex(
    (row) =>
      row.regionPaths.length === keys.size &&
      new Set(row.regionPaths.map(formatRegionPath)).size === keys.size &&
      row.regionPaths.every((path) => keys.has(formatRegionPath(path)))
  )
  const occupied = rows
    .filter((_, index) => index !== existingIndex)
    .flatMap((row) => row.regionPaths)
  const conflict = assignment.regionPaths.find((path) => isRegionConflict(path, occupied))
  if (conflict) throw new Error(`「地域」与已有配置重复或重叠：「${formatRegionPath(conflict)}」`)
  return existingIndex < 0
    ? [...rows, assignment]
    : rows.map((row, index) => (index === existingIndex ? assignment : row))
}

/** 按配置顺序输出地域和人员；同名人员附上账号以便回导。 */
export function buildRegionAssignmentExportRows(
  rows: ClueRegionAssignment[],
  users: RegionAssignmentUser[]
) {
  const usersById = new Map(users.map((user) => [user.id, user]))
  const nameCounts = new Map<string, number>()
  for (const user of users) nameCounts.set(user.name, (nameCounts.get(user.name) ?? 0) + 1)
  return rows.map((row) => ({
    regions: row.regionPaths.map(formatRegionPath).join('、'),
    employeeCodes: row.userIds.map((id) => usersById.get(id)?.code || `用户 ID ${id}`).join('、'),
    assignees: row.userIds
      .map((id) => {
        const user = usersById.get(id)
        if (!user) return `用户 ID ${id}`
        const duplicateName = (nameCounts.get(user.name) ?? 0) > 1
        const label = duplicateName ? withAccount(user) : user.name
        if (
          !label ||
          label !== label.trim() ||
          itemSeparator.test(label) ||
          userIdPattern.test(label) ||
          (duplicateName && (!user.username || nameCounts.has(label)))
        ) {
          return `用户 ID ${id}`
        }
        return label
      })
      .join('、')
  }))
}
