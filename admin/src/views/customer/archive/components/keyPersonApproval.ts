import type { ApprovalFlowInstance } from '@/api/approvalFlow'

/** 按类别 + 标的编号筛出某条子记录的审批单（客户名下审批流的 entityId 是客户，标的编号在 targetId） */
function filterByTarget(
  flows: ApprovalFlowInstance[],
  categories: string[],
  targetId: number | string | null | undefined
): ApprovalFlowInstance[] {
  if (targetId == null || targetId === '') return []
  return flows.filter(
    (flow) =>
      categories.includes(flow.category) &&
      flow.targetId != null &&
      String(flow.targetId) === String(targetId)
  )
}

/**
 * 客户审批流按标的编号对应到具体关键人：不按姓名匹配，
 * 重名关键人的审批单互不串，改名前提交的审批单仍归属本人（存量单的编号由服务端回填）
 * @param flows 客户名下全部审批流
 * @param keyPersonId 关键人 ID
 */
export function getKeyPersonApprovalFlows(
  flows: ApprovalFlowInstance[],
  keyPersonId: number | string | null | undefined
): ApprovalFlowInstance[] {
  return filterByTarget(flows, ['关键人新增', '关键人变更'], keyPersonId)
}

/**
 * 客户审批流按标的编号对应到具体经营单元（经营单元审批单挂在所属客户名下）
 * @param flows 客户名下全部审批流
 * @param unitId 经营单元 ID
 */
export function getBusinessUnitApprovalFlows(
  flows: ApprovalFlowInstance[],
  unitId: number | string | null | undefined
): ApprovalFlowInstance[] {
  return filterByTarget(flows, ['经营单元新增', '经营单元变更'], unitId)
}
