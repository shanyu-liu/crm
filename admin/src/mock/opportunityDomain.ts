/** Pure opportunity lifecycle helpers shared by the mock and focused tests. */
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

export function resolveOpportunityOwnerOnCreate(
  _data: Record<string, unknown>,
  creatorId: number | null,
  creatorName: string
) {
  return { ownerId: creatorId, ownerName: creatorName, assignStatus: 2 }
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

export type OpportunityConvertState = 'none' | 'pending' | 'rejected' | 'converted'

export function assertOpportunityConvertUnlocked(
  opportunity: { convertApprovalStatus?: string | null },
  action: '编辑' | '调整状态' | '分配'
) {
  if (opportunity.convertApprovalStatus === '审批中') {
    throw new Error(`该商机转招投标审批中，不可${action}`)
  }
}

export function opportunityConvertStateOf(opportunity: {
  stage?: number
  convertApprovalStatus?: string | null
}): OpportunityConvertState {
  if (opportunity.stage === 4) return 'converted'
  if (opportunity.convertApprovalStatus === '审批中') return 'pending'
  if (opportunity.convertApprovalStatus === '已驳回') return 'rejected'
  return 'none'
}

export function isBiddingAssignEligible(opportunity: {
  stage?: number
  biddingAssignStatus?: string | null
}) {
  return (
    opportunity.stage === 4 &&
    ['待分配', '已分配', '已立项'].includes(String(opportunity.biddingAssignStatus || ''))
  )
}
