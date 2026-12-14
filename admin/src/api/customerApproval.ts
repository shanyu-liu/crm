/**
 * 客户审批（客户 / 客户关键人 / 甲方经营单元 的新增与编辑审批）共用类型
 * 审批记录本身经通用审批流读取层（approvalFlow.ts）在客户详情「审批流程」Tab 展示与处理
 */

/** 记录审批状态：新增后为审批中，通过后才可被下游引用；存量数据视为审批通过 */
export type RecordApprovalStatus = '审批中' | '审批通过' | '已驳回'

/** 记录上读取时派生的审批字段（列表/详情接口附带，不由表单提交） */
export interface ApprovalMeta {
  /** 新增审批状态 */
  approvalStatus?: RecordApprovalStatus
  /** 是否有审批中的变更申请（此时原数据照常生效，但不能再次编辑） */
  pendingChange?: boolean
}

export const CUSTOMER_APPROVAL_LABELS = ['审批中', '变更审批中', '审批通过', '已驳回'] as const

export function customerApprovalLabel(record: ApprovalMeta) {
  return record.pendingChange ? '变更审批中' : record.approvalStatus || '审批通过'
}

/** 编辑提交结果：pending=true 表示已转审批、尚未生效；applied=true 表示仅切换状态已直接生效 */
export interface ApprovalSubmitResult {
  pending: boolean
  applied?: boolean
}

/**
 * 记录是否处于审批锁定中（新增审批中，或有在途变更）：锁定期间不可编辑/删除
 * @param r 带审批派生字段的记录
 */
export function isApprovalLocked(r: ApprovalMeta | null | undefined): boolean {
  return !!r && (r.approvalStatus === '审批中' || !!r.pendingChange)
}
