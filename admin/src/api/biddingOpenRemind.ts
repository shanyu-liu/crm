// 开标提醒规则接口层：单例全局配置的读取与保存
import request from '@/utils/http'

/** 开标提醒规则（单例） */
export interface BiddingOpenRemindRule {
  /** 是否启用提醒，关闭后不再派发开标待办，已派未处理的自动关闭 */
  enabled: boolean
  /** 开标前提前天数：开标时间前 N 天内给投标负责人派待办（1-365） */
  advanceDays: number
  /** 备注 */
  remark: string
}

/**
 * 获取开标提醒规则
 * GET /admin/crm/bidding/open-remind-rule
 */
export function getBiddingOpenRemindRule() {
  return request.get<BiddingOpenRemindRule>({ url: '/admin/crm/bidding/open-remind-rule' })
}

/**
 * 保存开标提醒规则
 * PUT /admin/crm/bidding/open-remind-rule
 * @param data 规则配置
 */
export function saveBiddingOpenRemindRule(data: BiddingOpenRemindRule) {
  return request.put({ url: '/admin/crm/bidding/open-remind-rule', data })
}
