/**
 * 线索分配规则的单项即时保存：每次改动都先读最新已保存配置，再合并本次改动后提交。
 * 与批量导入逐行提交同口径，不覆盖他人刚保存的改动。
 */
import { ref } from 'vue'
import type { ClueAssignConfig, ClueRegionAssignment } from '@/api/clue'
import {
  copyAssignment,
  validateAssignment,
  validateAssignmentRowsUsers
} from './regionAssignmentDraft'
import type { RegionAssignmentUser } from './regionAssignmentExcel'

/** 即时保存所需的接口与人员数据 */
export interface RegionRuleSaveOptions {
  /** 读取最新已保存配置 */
  loadApi: () => Promise<{ data: ClueAssignConfig }>
  /** 提交整份配置 */
  saveApi: (data: ClueAssignConfig) => Promise<unknown>
  /** 当前人员选项，用于校验停用、已删除人员 */
  users: () => RegionAssignmentUser[]
  /** 人员选项是否已加载 */
  usersReady: () => boolean
}

/** 单次保存的校验范围 */
export interface SaveChangeOptions {
  /** 是否校验地域重复、上下级覆盖与「启用时至少一组」；批量导入由合并逻辑处理地域、停用与改说明不动地域组，均传 false */
  checkRegions?: boolean
}

/** 拷贝一份配置并补齐默认值，避免页面状态与接口返回共享引用 */
export function cloneRuleConfig(data?: Partial<ClueAssignConfig>): ClueAssignConfig {
  return {
    enabled: data?.enabled ?? true,
    remark: data?.remark ?? '',
    regionAssignments: (data?.regionAssignments ?? []).map(copyAssignment)
  }
}

/** 把配置逐项拷贝进页面响应式对象：保持 target 对象引用不变，地域组数组与行对象整体替换为拷贝 */
export function copyRuleConfigInto(target: ClueAssignConfig, source: ClueAssignConfig): void {
  target.enabled = source.enabled
  target.remark = source.remark
  target.regionAssignments = source.regionAssignments.map(copyAssignment)
}

function assignmentKey(row: ClueRegionAssignment): string {
  return JSON.stringify([row.regionPaths, row.userIds])
}

// 按内容在最新配置里定位地域组：页面看到的这一组已被别人改掉或删掉时直接报错，不误改其他组
function locateAssignment(rows: ClueRegionAssignment[], target: ClueRegionAssignment): number {
  const key = assignmentKey(target)
  const index = rows.findIndex((row) => assignmentKey(row) === key)
  if (index < 0) throw new Error('该地域组已被他人修改或删除，请刷新页面后重试')
  return index
}

/**
 * 新增或替换一组，返回新数组
 * @param rows 最新已保存的地域组
 * @param original 页面上被编辑的原地域组；为空表示新增
 * @param next 本次提交的地域组
 */
export function upsertAssignment(
  rows: ClueRegionAssignment[],
  original: ClueRegionAssignment | undefined,
  next: ClueRegionAssignment
): ClueRegionAssignment[] {
  const copy = rows.map(copyAssignment)
  if (!original) return [...copy, copyAssignment(next)]
  copy.splice(locateAssignment(copy, original), 1, copyAssignment(next))
  return copy
}

/**
 * 去掉一组，返回新数组
 * @param rows 最新已保存的地域组
 * @param target 页面上要删除的地域组
 */
export function withoutAssignment(
  rows: ClueRegionAssignment[],
  target: ClueRegionAssignment
): ClueRegionAssignment[] {
  const copy = rows.map(copyAssignment)
  copy.splice(locateAssignment(copy, target), 1)
  return copy
}

/**
 * 校验待提交的整份配置；人员状态按最新已保存配置放行原有停用人员，与后端同口径
 * @returns 错误提示，通过返回 null
 */
export function validateRuleConfig(
  next: ClueAssignConfig,
  users: RegionAssignmentUser[],
  usersReady: boolean,
  savedRows: ClueRegionAssignment[],
  checkRegions = true
): string | null {
  const ids = next.regionAssignments.flatMap((row) => row.userIds)
  if (ids.length && !usersReady) return '人员列表尚未加载，无法校验分配人员'
  const userError = validateAssignmentRowsUsers(next.regionAssignments, users, savedRows)
  if (userError) return userError
  if (!checkRegions) return null
  // 停用时允许没有地域组，但已有地域组的完整性与重叠校验照常执行
  if (next.enabled && !next.regionAssignments.length) return '启用自动分配时至少保留一个地域组'
  const occupied: string[][] = []
  for (const row of next.regionAssignments) {
    const error = validateAssignment(row, occupied)
    if (error) return error
    occupied.push(...row.regionPaths)
  }
  return null
}

/** 把异常转成可展示的提示；请求层抛出的对象也可能带 message */
export function errorText(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error && 'message' in error) {
    const { message } = error as { message?: unknown }
    if (typeof message === 'string' && message) return message
  }
  return fallback
}

/** 单项即时保存：同一时刻只允许一次提交 */
export function useRegionRuleSave(options: RegionRuleSaveOptions) {
  const saving = ref(false)

  /**
   * 读最新已保存配置 → 套用本次改动 → 校验 → 提交
   * @param apply 基于最新配置生成待提交配置（可抛出带提示的 Error）
   * @returns 提交成功的配置；失败抛出 Error
   */
  async function saveChange(
    apply: (latest: ClueAssignConfig) => ClueAssignConfig,
    { checkRegions = true }: SaveChangeOptions = {}
  ): Promise<ClueAssignConfig> {
    if (saving.value) throw new Error('正在保存，请稍候')
    saving.value = true
    try {
      const { data } = await options.loadApi()
      const latest = cloneRuleConfig(data)
      const next = apply(latest)
      const error = validateRuleConfig(
        next,
        options.users(),
        options.usersReady(),
        latest.regionAssignments,
        checkRegions
      )
      if (error) throw new Error(error)
      await options.saveApi(next)
      return next
    } finally {
      saving.value = false
    }
  }

  return { saving, saveChange }
}
