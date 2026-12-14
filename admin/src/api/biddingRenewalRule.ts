// 续标认定规则接口层：单例全局配置的读取与保存
import request from '@/utils/http'

/** 续标认定规则（单例） */
export interface RenewalWindowRule {
  /**
   * 续标认定窗口（月）：原合同到期日与本次立项日之间允许的最长间隔（1-60）
   *
   * 超窗只软提示不硬拦——业务上确实存在客户停招一两年后重启的情况，
   * 硬拦会逼着经办人改为关联一份不相关的合同，反而把数据搞脏
   */
  windowMonths: number
  /** 备注 */
  remark: string
}

/**
 * 获取续标认定规则
 * GET /admin/crm/bidding/renewal-window-rule
 */
export function getRenewalWindowRule() {
  return request.get<RenewalWindowRule>({ url: '/admin/crm/bidding/renewal-window-rule' })
}

/**
 * 保存续标认定规则
 * PUT /admin/crm/bidding/renewal-window-rule
 * @param data 规则配置
 */
export function saveRenewalWindowRule(data: RenewalWindowRule) {
  return request.put({ url: '/admin/crm/bidding/renewal-window-rule', data })
}
