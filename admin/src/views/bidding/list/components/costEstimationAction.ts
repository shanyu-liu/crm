export const COST_ESTIMATION_PENDING_TOOLTIP = '成本测算审批还没结束，审批完成后再重新测算成本'

export function getCostEstimationAction(input: {
  readonly: boolean
  hasPendingApproval: boolean
  fileCount: number
}) {
  return {
    visible: !input.readonly,
    disabled: input.hasPendingApproval,
    label: input.fileCount ? '重新测算' : '发起测算',
    tooltip: !input.readonly && input.hasPendingApproval ? COST_ESTIMATION_PENDING_TOOLTIP : ''
  }
}
