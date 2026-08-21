// 招投标未中标线索生成规则：单例全局配置的 Mock 存取
// 独立成模块（不依赖 bidding.ts），供 bidding.ts 反向引用其规则做生成门槛判定，避免循环依赖

/** 招投标未中标线索生成规则（单例） */
export interface BiddingLossClueRule {
  /** 是否启用自动生成，关闭则未中标不再自动生成跟进线索 */
  enabled: boolean
  /** 项目结束前天数：项目结束时间前 N 天内（含已结束）才生成跟进线索（1-365） */
  endDays: number
  /** 备注（可选） */
  remark: string
}

// 模块级单例，进程内持久化
const mockBiddingLossClueRule: BiddingLossClueRule = {
  enabled: true,
  endDays: 90,
  remark: '默认项目结束前 90 天内为未中标项目自动生成跟进线索'
}

/** 获取招投标未中标线索生成规则 */
export function getBiddingLossClueRuleMock(): BiddingLossClueRule {
  return { ...mockBiddingLossClueRule }
}

/** 保存招投标未中标线索生成规则（部分字段更新，缺省沿用原值） */
export function saveBiddingLossClueRuleMock(data: Partial<BiddingLossClueRule>): boolean {
  mockBiddingLossClueRule.enabled = data.enabled ?? mockBiddingLossClueRule.enabled
  mockBiddingLossClueRule.endDays = data.endDays ?? mockBiddingLossClueRule.endDays
  mockBiddingLossClueRule.remark = data.remark ?? mockBiddingLossClueRule.remark
  return true
}
