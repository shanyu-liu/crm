export type ApprovalStatusTone =
  'pending' | 'submitted' | 'processing' | 'success' | 'danger' | 'muted' | 'neutral'

/** Normalize approval-workflow labels into the same visual status language. */
export function getApprovalStatusTone(status?: string | null): ApprovalStatusTone {
  const value = status?.trim() ?? ''
  if (!value) return 'neutral'

  if (value.includes('驳回') || value.includes('退回')) return 'danger'
  if (
    value.includes('已通过') ||
    value.includes('审批通过') ||
    value.includes('审核通过') ||
    value.includes('已转商机') ||
    value.includes('出款成功') ||
    value === '通过' ||
    value.includes('已借出')
  ) {
    return 'success'
  }
  if (
    value.includes('审批中') ||
    value.includes('审核中') ||
    value === '业务单审核' ||
    value === '出纳审核' ||
    value === '财务出款'
  ) {
    return 'processing'
  }
  if (value.includes('已提交')) return 'submitted'
  if (value.includes('待审批') || value.includes('待审核')) {
    return 'pending'
  }
  if (value.includes('撤回') || value.includes('作废') || value.includes('取消')) return 'muted'

  return 'neutral'
}
