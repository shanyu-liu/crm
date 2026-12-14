/**
 * 招投标详情的写入口权限：各入口打开的招投标详情统一按 bidding:list:* 按钮权限判定，
 * 在原有业务只读口径（作废 / 立项审批在途 / 工作台只读）之上叠加；子页签按页签整体授权
 */
import { computed, type Ref } from 'vue'
import { useAuth } from '@/composables/useAuth'

/** 招投标列表按钮权限前缀 */
const PERM_PREFIX = 'bidding:list:'

/**
 * 招投标详情操作权限
 * @param subReadonly 原有子区块只读口径（作废、立项审批在途或工作台只读）
 * @returns canEdit / canSubmit / canVoidProject / canLog / canResult 为按钮授权；
 *   xxxReadonly 为各子页签只读（原口径只读或缺少该页签授权）
 */
export function useBiddingDetailPermission(subReadonly: Ref<boolean>) {
  // 超管恒有全部按钮权限（useAuth 内部放行）
  const { hasAuth } = useAuth()
  const can = (action: string) => computed(() => hasAuth(`${PERM_PREFIX}${action}`))
  const tabReadonly = (action: string) =>
    computed(() => subReadonly.value || !hasAuth(`${PERM_PREFIX}${action}`))

  return {
    canEdit: can('edit'),
    canSubmit: can('submit'),
    canVoidProject: can('void'),
    canLog: can('audit-log'),
    // 开标结果的编辑 / 作废入口原本不走 subReadonly，单独给授权判定，不改原业务口径
    canResult: can('result'),
    costReadonly: tabReadonly('cost-estimate'),
    documentReadonly: tabReadonly('document'),
    bidDocReadonly: tabReadonly('bid-doc'),
    competitorReadonly: tabReadonly('competitor'),
    reviewReadonly: tabReadonly('review'),
    feeReadonly: tabReadonly('fee')
  }
}
