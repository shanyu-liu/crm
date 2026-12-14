// @ts-nocheck
/**
 * 客户全景经营数据概览 Mock
 * 按客户汇总商机、合同、回款、拜访的真实数据，统计口径与各模块一致：
 * - 商机：不含作废（stage=8）；跟进商机取待跟进/跟进中/谈判中（stage 1-3）
 * - 合同：不含未提交/已驳回/流程作废/合同作废（与经营单元、合同全景同一份排除口径）；
 *   履约合同取已生效状态（审批通过/扫描件已归档）
 * - 回款：按客户名下计入的合同汇总收款计划，与经营单元同一个汇总函数
 * - 拜访：客户名下当前用户可见的拜访记录
 * 只读调用各模块已有导出，全部在函数体内调用，不在模块顶层求值。
 */
import { getOpportunitiesByCustomerMock } from './opportunity'
import { getContractsByCustomerMock } from './contract'
import { getVisitsByCustomerMock } from './visit'
import { aggregateAmounts, isCountedContract } from './customerBusinessUnit'
import { EFFECTIVE_STATUSES } from '@/config/contractRules'

/** 不计入合同数的状态：草稿与作废 */
const UNCOUNTED_CONTRACT_STATUS = ['未提交', '已驳回', '流程作废', '合同作废']

/** 商机作废阶段 */
const VOID_STAGE = 8
/** 跟进中的商机阶段：待跟进 / 跟进中 / 谈判中 */
const ACTIVE_STAGES = [1, 2, 3]

/**
 * GET /admin/crm/customer/panorama/stats/:id
 * 客户经营数据概览：金额单位为元
 * @param customerId 客户 ID
 */
export function getCustomerPanoramaStatsMock(customerId) {
  const id = Number(customerId)
  const opportunities = getOpportunitiesByCustomerMock(id).filter((o) => o.stage !== VOID_STAGE)
  // 合同数排除草稿与作废；签约总额只算已生效合同（与合同全景、经营单元同口径）
  const contracts = getContractsByCustomerMock(id).filter(
    (c) => !UNCOUNTED_CONTRACT_STATUS.includes(c.status)
  )
  const amounts = aggregateAmounts(contracts.map((c) => c.id))
  return {
    opportunityCount: opportunities.length,
    activeOpportunities: opportunities.filter((o) => ACTIVE_STAGES.includes(o.stage)).length,
    contractCount: contracts.length,
    totalAmount: contracts
      .filter(isCountedContract)
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0),
    activeContracts: contracts.filter((c) => EFFECTIVE_STATUSES.includes(c.status)).length,
    receivedAmount: amounts.receivedAmount,
    visitCount: getVisitsByCustomerMock(id).length
  }
}
