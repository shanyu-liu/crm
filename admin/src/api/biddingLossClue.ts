// 招投标未中标线索生成规则接口层：单例全局配置的读取与保存
import request from '@/utils/http'

/** 招投标未中标线索生成规则（单例） */
export interface BiddingLossClueRule {
  /** 是否启用自动生成，关闭则未中标不再自动生成跟进线索 */
  enabled: boolean
  /** 项目结束前天数：项目结束时间前 N 天内（含已结束）才生成跟进线索（1-365） */
  endDays: number
  /** 是否按招投标市场负责人分配生成的线索；关闭时按线索分配规则处理 */
  assignByMarketOwner: boolean
  /** 备注 */
  remark: string
}

/**
 * 获取招投标未中标线索生成规则
 * GET /admin/crm/bidding/loss-clue-rule
 */
export function getBiddingLossClueRule() {
  return request.get<BiddingLossClueRule>({ url: '/admin/crm/bidding/loss-clue-rule' })
}

/**
 * 保存招投标未中标线索生成规则
 * PUT /admin/crm/bidding/loss-clue-rule
 * @param data 规则配置
 */
export function saveBiddingLossClueRule(data: BiddingLossClueRule) {
  return request.put({ url: '/admin/crm/bidding/loss-clue-rule', data })
}
