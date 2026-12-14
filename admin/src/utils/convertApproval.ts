/**
 * 转化审批在途判定：线索转商机、商机转招投标各一个入口。
 * 前端按钮显隐/置灰与 mock 服务端拦截共用，保证两边口径一致（只看 convertApprovalStatus）。
 * 本文件不依赖任何模块，mock 引用它不会引入循环依赖。
 */

/** 转化审批在途状态值 */
const CONVERT_APPROVAL_PENDING = '审批中'

/** 带转化审批状态的记录（线索或商机） */
interface ConvertApprovalCarrier {
  convertApprovalStatus?: string | null
}

/**
 * 线索是否处于转商机审批在途（锁定编辑、作废、分配、认领、写跟进、重复提交）
 * @param clue 线索记录，可为空
 */
export function isClueConvertLocked(clue?: ConvertApprovalCarrier | null): boolean {
  return clue?.convertApprovalStatus === CONVERT_APPROVAL_PENDING
}

/**
 * 商机是否处于转招投标审批在途（锁定编辑、调整状态、分配、认领、写跟进、重复提交）
 * @param opportunity 商机记录，可为空
 */
export function isOpportunityConvertLocked(opportunity?: ConvertApprovalCarrier | null): boolean {
  return opportunity?.convertApprovalStatus === CONVERT_APPROVAL_PENDING
}
