import type { ApprovalFlowInstance } from '@/api/approvalFlow'

/** 客户审批流按标的标识对应到具体关键人，姓名匹配兼容历史流程数据。 */
export function getKeyPersonApprovalFlows(
  flows: ApprovalFlowInstance[],
  keyPersonName: string
): ApprovalFlowInstance[] {
  return flows.filter(
    (flow) =>
      (flow.category === '关键人新增' || flow.category === '关键人变更') &&
      flow.subject === keyPersonName
  )
}
