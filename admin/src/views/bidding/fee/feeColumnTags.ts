/**
 * 投标费用列表列的展示映射：费用列表页与招投标详情「投标费用」页签共用同一编排位置，
 * 标签色与列头说明也只保留这一份，避免两处口径漂移
 */

type TagType = 'info' | 'warning' | 'success' | 'primary' | 'danger'

/** 费用申请状态标签色 */
export const APPLY_STATUS_TAG: Record<string, TagType> = {
  未提交: 'warning',
  已提交: 'primary',
  审批中: 'primary',
  审批通过: 'success',
  已驳回: 'danger'
}

/** 出款状态标签色 */
export const PAYOUT_STATUS_TAG: Record<string, TagType> = {
  业务单填写中: 'info',
  业务单审核中: 'primary',
  财务出款中: 'warning',
  出款成功: 'success',
  无需出款: 'info',
  已终止: 'danger'
}

/** 拆分类型标签色 */
export const SPLIT_TYPE_TAG: Record<string, TagType> = {
  未拆分: 'info',
  已拆分: 'warning',
  拆分生成: 'primary'
}

/** 列头问号说明（口径待业务确认） */
export const FEE_HEADER_TIPS: Record<string, string> = {
  confirmingAmount: '已提交、尚未审批通过的费用申请金额，以及审批中的还款 / 结转 / 转化 / 报销金额'
}
