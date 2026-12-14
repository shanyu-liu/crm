/** Pure opportunity lifecycle helpers shared by the mock and focused tests. */
// 审批在途判定与前端共用，utils/convertApproval 无依赖，不破坏本文件「纯函数」性质
import { isOpportunityConvertLocked } from '@/utils/convertApproval'

export function getLatestOpportunityFollow(
  opportunityId: number,
  follows: Array<{
    id?: number
    opportunityId: number
    followType?: string
    createTime?: string
    nextFollowTime?: string | null
  }>
) {
  return follows
    .filter(
      (follow) =>
        Number(follow.opportunityId) === Number(opportunityId) && follow.followType !== '状态调整'
    )
    .sort((a, b) => {
      const timeOrder = String(b.createTime || '').localeCompare(String(a.createTime || ''))
      return timeOrder || Number(b.id || 0) - Number(a.id || 0)
    })[0]
}

export function hasOpportunityFollowPlan(
  opportunityId: number,
  nextFollowTime: string,
  follows: Array<{
    id?: number
    opportunityId: number
    followType?: string
    createTime?: string
    nextFollowTime?: string | null
  }>
) {
  return getLatestOpportunityFollow(opportunityId, follows)?.nextFollowTime === nextFollowTime
}

/**
 * 商机分配状态口径：没有负责人一律「待分配」(1)，有负责人为「已分配」(2)。
 * 新增（含创建人无人员档案）与超时释放进公海共用，保证公海池里分配状态只有一种值
 * @param ownerId 负责人人员档案编号
 */
export function opportunityAssignStatusOf(ownerId: number | string | null | undefined) {
  return ownerId == null || ownerId === '' ? 1 : 2
}

/**
 * 手工新增商机的负责人：固定为创建人。创建人没有人员档案（creatorId 为空）时商机无负责人，
 * 分配状态按 opportunityAssignStatusOf 记为待分配
 */
export function resolveOpportunityOwnerOnCreate(
  _data: Record<string, unknown>,
  creatorId: number | null,
  creatorName: string
) {
  const ownerId = creatorId ?? null
  return {
    ownerId,
    ownerName: ownerId == null ? '' : creatorName,
    assignStatus: opportunityAssignStatusOf(ownerId)
  }
}

/** 判重联系人口径：仅去除首尾空白，保留姓名内部字符。 */
export function normalizeOpportunityDuplicateContact(value: unknown) {
  return String(value ?? '').trim()
}

/** 判重只针对仍在跟进中的商机；赢单、输单、终止、作废均不再占用客户联系人。 */
export const OPPORTUNITY_DUPLICATE_EXCLUDED_STAGES = new Set([5, 6, 7, 8])

/** 按客户单位 + 联系人姓名匹配有效商机；已结束商机与空联系人不参与判重。 */
export function isOpportunityDuplicateMatch(
  existing: { customerId?: number | null; contactName?: string | null; stage?: number },
  candidate: { customerId?: number | null; contactName?: string | null }
) {
  const contactName = normalizeOpportunityDuplicateContact(candidate.contactName)
  return (
    !OPPORTUNITY_DUPLICATE_EXCLUDED_STAGES.has(Number(existing.stage)) &&
    existing.customerId != null &&
    Number(existing.customerId) === Number(candidate.customerId) &&
    contactName.length > 0 &&
    normalizeOpportunityDuplicateContact(existing.contactName) === contactName
  )
}

export type OpportunityConvertState = 'none' | 'pending' | 'rejected' | 'withdrawn' | 'converted'

export function assertOpportunityConvertUnlocked(
  opportunity: { convertApprovalStatus?: string | null },
  action: '编辑' | '调整状态' | '分配' | '认领' | '写跟进'
) {
  // 共用判定对空值返回 false，这里显式拦截空商机，保持抽取前遇空即报错的行为，避免空值被当作「未锁定」放行
  if (!opportunity) throw new Error(`商机不存在，不可${action}`)
  if (isOpportunityConvertLocked(opportunity)) {
    throw new Error(`该商机转招投标审批中，不可${action}`)
  }
}

export function opportunityConvertStateOf(opportunity: {
  stage?: number
  convertApprovalStatus?: string | null
}): OpportunityConvertState {
  if (opportunity.stage === 4) return 'converted'
  if (isOpportunityConvertLocked(opportunity)) return 'pending'
  if (opportunity.convertApprovalStatus === '已驳回') return 'rejected'
  // 申请人撤回后单独记为已撤回，不再混同未发起（3.5.4.1-8）
  if (opportunity.convertApprovalStatus === '已撤回') return 'withdrawn'
  return 'none'
}

/**
 * 是否进入招投标立项分配列表：转招投标(stage=4)且处于待分配/已分配/已立项三态；
 * 关联项目中标后商机变为已赢单(stage=5)，已立项的仍保留供查看
 */
export function isBiddingAssignEligible(opportunity: {
  stage?: number
  biddingAssignStatus?: string | null
}) {
  const status = String(opportunity.biddingAssignStatus || '')
  if (opportunity.stage === 5) return status === '已立项'
  return opportunity.stage === 4 && ['待分配', '已分配', '已立项'].includes(status)
}
