import type { ApprovalResult, ApprovalStatus } from '@/api/approvalFlow'

/**
 * 审批流程状态 → 全系统统一叫法（与工作台审批中心一致）
 * 只改显示，不改审批流数据本身：各业务的存储值与判定逻辑不受影响
 */
const FLOW_STATUS_LABEL: Record<ApprovalStatus, string> = {
  未发起: '未发起',
  审批中: '待审批',
  审批通过: '已通过',
  已退回: '已驳回',
  已撤回: '已撤回'
}

/**
 * 审批节点结论 → 统一叫法（与工作台审批记录一致）
 * 「待审批」是尚未轮到的节点，「审批中」是当前待处理的节点
 */
const NODE_RESULT_LABEL: Record<ApprovalResult | '撤回', string> = {
  待审批: '未开始',
  审批中: '待处理',
  通过: '通过',
  退回: '驳回',
  撤回: '撤回'
}

/**
 * 审批流程状态的统一显示文字
 * @param status 审批流实例状态
 */
export function flowStatusLabel(status?: string | null) {
  if (!status) return ''
  return FLOW_STATUS_LABEL[status as ApprovalStatus] ?? status
}

/**
 * 审批节点结论的统一显示文字
 * @param result 节点结论
 */
export function nodeResultLabel(result?: string | null) {
  if (!result) return ''
  return NODE_RESULT_LABEL[result as ApprovalResult] ?? result
}
