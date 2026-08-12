// 合同到期线索生成规则：单例全局配置的 Mock 存取
// 独立成模块（不依赖 contract.ts），供 contract.ts 反向引用其规则做自动扫描，避免循环依赖

/** 合同到期线索生成规则（单例） */
export interface ExpiryClueRule {
  /** 是否启用自动生成，关闭则系统不再自动生成到期跟进线索 */
  enabled: boolean
  /** 到期前提前天数：合同结束时间前 N 天开始自动生成跟进线索（1-365） */
  advanceDays: number
  /** 备注（可选） */
  remark: string
}

// 模块级单例，进程内持久化
const mockExpiryClueRule: ExpiryClueRule = {
  enabled: true,
  advanceDays: 30,
  remark: '默认合同到期前 30 天自动生成跟进线索'
}

/** 获取合同到期线索生成规则 */
export function getExpiryClueRuleMock(): ExpiryClueRule {
  return { ...mockExpiryClueRule }
}

/**
 * 保存合同到期线索生成规则（部分字段更新，缺省沿用原值）
 * 服务端最终防线：启用时校验 advanceDays 为 1-365 的整数，防止绕过前端表单写入非法值
 * 扭曲扫描触发窗口（0/负数使规则失效、超大值使几乎所有合同一次性命中）。
 */
export function saveExpiryClueRuleMock(data: Partial<ExpiryClueRule>): boolean {
  const nextEnabled = data.enabled ?? mockExpiryClueRule.enabled
  const nextDays = data.advanceDays ?? mockExpiryClueRule.advanceDays
  if (nextEnabled && (!Number.isInteger(nextDays) || nextDays < 1 || nextDays > 365)) {
    throw new Error('到期前提前天数需为 1-365 之间的整数')
  }
  mockExpiryClueRule.enabled = nextEnabled
  mockExpiryClueRule.advanceDays = nextDays
  mockExpiryClueRule.remark = data.remark ?? mockExpiryClueRule.remark
  return true
}
