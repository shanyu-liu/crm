/**
 * 商机 → 招投标立项的预填推导：两个入口（招投标列表转化立项、待立项工作台建项目）共用
 *
 * 抽出来是因为「续标预填」这条推导规则有明确业务口径，两处各写一份必然漂移
 */
import { BID_TYPE_RENEWAL } from '@/views/bidding/list/constants'
import type { Opportunity } from '@/api/opportunity'

/** 溯源实体类型：合同到期（关联合同）。与 api/opportunity.ts 的 sourceRefType 口径一致 */
const SOURCE_REF_TYPE_CONTRACT_EXPIRY = 3

/** 预填载荷：与三处 BiddingPrefill 接口字段一致 */
export interface BiddingPrefillPayload {
  opportunityId: number
  name?: string
  budget?: number | null
  customerId?: number | null
  customerName?: string
  opportunityName?: string
  bidType?: string
  originalContractId?: number | null
  /** 投标负责人：写死为立项分配指定的人，表单内锁定不可改 */
  ownerId?: number | null
  ownerName?: string
}

/**
 * 按来源商机推导招投标立项预填
 *
 * 续标预填的唯一依据是溯源链：商机由「合同到期」线索转化而来（sourceRefType=3），
 * 此时 sourceRefId 就是那份到期合同的主键，正好是续标要挂的凭据。
 * 其余来源（含投标未中标 sourceRefType=4）一律不预填——按口径「此前投过但未中标算新标」，
 * 预填留空由引擎的 bidType 默认值兜到「新标」。
 *
 * @param opp 来源商机（列表行或详情，两者都带溯源字段）
 */
export function buildBiddingPrefill(opp: Opportunity): BiddingPrefillPayload {
  const payload: BiddingPrefillPayload = {
    opportunityId: opp.id,
    name: opp.name,
    budget: opp.budget,
    // 所属客户从来源商机带出（行业线随客户派生），招投标表单可再改选
    customerId: opp.customerId ?? null,
    // 仅供预填客户不可选时提示用，表单不据此显示（显示名取客户档案候选）
    customerName: opp.customerName || '',
    // 来源商机名称：表单内「来源商机」只读区块展示，来源锁定不可改
    opportunityName: opp.name,
    // 投标负责人取立项分配指定的人，要换人只能在立项分配改派
    ownerId: opp.biddingAssigneeId ?? null,
    ownerName: opp.biddingAssigneeName || ''
  }
  if (opp.sourceRefType === SOURCE_REF_TYPE_CONTRACT_EXPIRY && opp.sourceRefId != null) {
    payload.bidType = BID_TYPE_RENEWAL
    payload.originalContractId = opp.sourceRefId
  }
  return payload
}
