/**
 * 商机详情的操作权限：编辑、添加跟进、作废的显示口径集中在这里，
 * 与 mock 服务端 updateOpportunityMock / addFollowMock / adjustOpportunityStageMock 的拦截保持同一口径
 */
import { computed, type Ref } from 'vue'
import type { Opportunity } from '@/api/opportunity'
import { useUserStore } from '@/store/modules/user'
import { useAuth } from '@/composables/useAuth'
import { isOpportunityConvertLocked } from '@/utils/convertApproval'
import { isOpportunitySeaPoolStage } from '@/utils/opportunitySeaPool'
import { canVoidOpportunity } from './opportunityVoid'

/** 超级管理员人员档案编号，与服务端 isSuperAdmin 同值 */
const SUPER_ADMIN_ID = 1

/**
 * 公海口径（D59）：审核有效（非待审核 1、非审核无效 3）、无负责人、状态为待跟进/跟进中/谈判中(1/2/3)、
 * 不在转招投标审批中，与 mock 服务端 isInSeaPool、超时释放共用同一组状态常量
 * @param o 商机，空值视为不在公海
 * @returns 是否在公海池
 */
export function isOpportunityInSeaPool(
  o:
    | Pick<Opportunity, 'auditStatus' | 'ownerId' | 'stage' | 'convertApprovalStatus'>
    | null
    | undefined
): boolean {
  return (
    !!o &&
    o.auditStatus !== 1 &&
    o.auditStatus !== 3 &&
    !o.ownerId &&
    isOpportunitySeaPoolStage(o.stage) &&
    !isOpportunityConvertLocked(o)
  )
}

/** 详情调用方传入的只读开关（取值函数，保持对 props 的响应） */
interface DetailPermissionOptions {
  readonly: () => boolean
  superAdminEditable: () => boolean
}

/**
 * 商机详情操作权限
 * @param detail 当前查看的商机
 * @param options 调用方只读开关
 * @returns viewOnly 只读；canEdit 显示编辑；canWriteFollow 可添加跟进；canVoid 可作废；
 *   canRestore 可恢复；canLog 显示操作日志。各入口打开的详情统一按 opportunity:list:* 按钮权限判定
 */
export function useOpportunityDetailPermission(
  detail: Ref<Opportunity | null>,
  options: DetailPermissionOptions
) {
  const userStore = useUserStore()
  // 按钮权限：超管恒有全部权限；业务口径之外再叠加按钮授权
  const { hasAuth } = useAuth()
  const isSuperAdmin = computed(() => userStore.info.id === SUPER_ADMIN_ID)
  // 只读：调用方要求只读，或服务端标记当前人仅凭投标负责人或分配查看人身份可看（D75）
  const viewOnly = computed(() => options.readonly() || !!detail.value?.readOnlyAccess)
  // 超管在只读入口（公海池）仍可编辑基本信息；跟进、作废等其他操作仍按只读处理
  const superAdminEdit = computed(
    () => options.superAdminEditable() && isSuperAdmin.value && !detail.value?.readOnlyAccess
  )
  // 公海商机非超管不分入口一律不可编辑、添加跟进、作废，认领后才能操作
  const seaLocked = computed(() => isOpportunityInSeaPool(detail.value) && !isSuperAdmin.value)
  // 已转招投标(4)/已作废(8)/转招投标审批中不可编辑
  const canEdit = computed(() => {
    const d = detail.value
    return (
      !!d &&
      hasAuth('opportunity:list:edit') &&
      (!viewOnly.value || superAdminEdit.value) &&
      !seaLocked.value &&
      ![4, 8].includes(Number(d.stage)) &&
      !isOpportunityConvertLocked(d)
    )
  })
  // 添加跟进：仅待跟进/跟进中/谈判中(1/2/3)、不在转招投标审批中、且不是未认领的公海商机
  const canWriteFollow = computed(() => {
    const d = detail.value
    return (
      !!d &&
      hasAuth('opportunity:list:follow') &&
      [1, 2, 3].includes(Number(d.stage)) &&
      !isOpportunityConvertLocked(d) &&
      !seaLocked.value
    )
  })
  // 作废：沿用共用口径，另外未认领的公海商机非超管不可作废
  const canVoid = computed(
    () => hasAuth('opportunity:list:void') && canVoidOpportunity(detail.value) && !seaLocked.value
  )
  // 恢复：仅已作废(8)商机
  const canRestore = computed(
    () => hasAuth('opportunity:list:restore') && detail.value?.stage === 8
  )
  const canLog = computed(() => hasAuth('opportunity:list:audit-log'))

  return { viewOnly, canEdit, canWriteFollow, canVoid, canRestore, canLog }
}
