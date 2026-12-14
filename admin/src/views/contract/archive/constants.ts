/**
 * 归档审批状态 → 标签色：列表与详情抽屉共用，避免两处映射漂移
 * @param status 审批状态（审批中/已通过/已驳回/已撤回）
 */
export function archiveStatusTagType(status: string) {
  if (status === '已通过') return 'success'
  if (status === '已驳回') return 'danger'
  if (status === '已撤回') return 'info'
  return 'warning'
}
