// @ts-nocheck
/** 开标结果提交审批申请存储：只保存发起时的结果快照，由 bidding.ts 负责业务校验与落库。 */

export const RESULT_SUBMIT_APPROVER = '超级管理员'
export const mockBiddingResultSubmissions = []

let nextSubmissionId = 1

/** 分配开标结果提交申请编号。 */
export function allocBiddingResultSubmissionId() {
  nextSubmissionId = Math.max(
    nextSubmissionId,
    ...mockBiddingResultSubmissions.map((item) => Number(item.id) + 1)
  )
  return nextSubmissionId++
}
