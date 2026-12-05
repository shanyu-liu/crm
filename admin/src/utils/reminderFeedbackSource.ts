/**
 * 待办来源中「由业务反馈/业务提交自动关闭」的类型：
 * 这类待办不提供手动完成/忽略入口，处理人只能通过提交对应反馈让系统联动关闭。
 * 页面（工作台待办页签）与 mock 服务端守卫共用这份清单，避免两边口径不一致。
 */
export const FEEDBACK_COMPLETED_SOURCE_TYPES: readonly string[] = [
  // 拜访待办：提交拜访反馈后关闭
  'visit',
  // 招投标：质疑回复、改进措施登记完成情况、保证金回款/超期反馈
  'biddingChallenge',
  'biddingReviewImprovement',
  'biddingFeeRefund',
  'biddingFeeOverdue',
  // 二次分配：指定投标负责人后关闭
  'opportunity',
  // 计划时间类待办：提交跟进/反馈后按新计划时间兑现
  'opportunityFollow',
  'clueFollow',
  // 标书制作/审核、借阅到期、证照到期、开标提醒：由业务数据变化对账关闭
  'bidDocMaking',
  'bidDocReview',
  'licenseBorrow',
  'creditLicense',
  'biddingOpen'
]

/**
 * 该来源的待办是否只能靠业务反馈关闭
 * @param sourceType 待办来源类型
 */
export function isFeedbackCompletedSource(sourceType?: string | null) {
  return !!sourceType && FEEDBACK_COMPLETED_SOURCE_TYPES.includes(sourceType)
}