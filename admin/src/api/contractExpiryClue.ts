// 合同到期线索生成规则接口层：单例全局配置的读取与保存
import request from '@/utils/http'

/** 合同到期线索生成规则（单例） */
export interface ExpiryClueRule {
  /** 是否启用自动生成 */
  enabled: boolean
  /** 到期前提前天数：合同结束时间前 N 天自动生成跟进线索（1-365） */
  advanceDays: number
  /** 是否按合同市场负责人分配生成的线索；关闭时按线索分配规则处理 */
  assignByMarketOwner: boolean
  /** 备注 */
  remark: string
}

/**
 * 获取合同到期线索生成规则
 * GET /admin/crm/contract/expiry-clue-rule
 */
export function getExpiryClueRule() {
  return request.get<ExpiryClueRule>({ url: '/admin/crm/contract/expiry-clue-rule' })
}

/**
 * 保存合同到期线索生成规则
 * PUT /admin/crm/contract/expiry-clue-rule
 * @param data 规则配置
 */
export function saveExpiryClueRule(data: ExpiryClueRule) {
  return request.put({ url: '/admin/crm/contract/expiry-clue-rule', data })
}
