// 合同到期线索规则：单例全局配置的 Mock 存取
// 独立成模块（不依赖 contract.ts），供 contract.ts 反向引用其规则做自动扫描，避免循环依赖

import { recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'

/** 合同到期线索规则（单例） */
export interface ExpiryClueRule {
  /** 是否启用自动生成，关闭则系统不再自动生成到期跟进线索 */
  enabled: boolean
  /** 到期前提前天数：合同结束时间前 N 天开始自动生成跟进线索（1-365） */
  advanceDays: number
  /** 是否按合同市场人员分配生成的线索 */
  assignByMarketOwner: boolean
  /** 备注（可选） */
  remark: string
}

// 模块级单例，进程内持久化
const mockExpiryClueRule: ExpiryClueRule = {
  enabled: true,
  advanceDays: 90,
  assignByMarketOwner: false,
  remark: '默认合同到期前 90 天自动生成跟进线索'
}

/** 单例配置固定 entityId：全系统仅一份规则，无业务主键 */
const RULE_ENTITY_ID = 1

/**
 * 基线时间用模块常量而非当前时间：单例配置没有 createTime 字段，
 * 而基线要求有时间才派生。取系统投产时间，语义是「初始配置」，
 * 不用 new Date() 是因为那会让同一条基线日志每次查询都显示不同时间。
 */
const RULE_INIT_TIME = '2026-01-01 00:00:00'

// 注册审计字段中文名：未注册的字段 diffFields 会静默跳过，等于改了不记
registerEntityFields(
  'expiryClueRule',
  {
    enabled: '启用自动生成',
    advanceDays: '到期前提前天数',
    // 日志字段名与页面字段名一致（3.5.8.7-8）
    assignByMarketOwner: '按市场人员分配',
    remark: '规则说明'
  },
  // 布尔字段必须给映射，否则日志里记成 true → false（与 dictLinkageRule 口径一致）
  {
    enumMaps: {
      enabled: { true: '启用', false: '停用' },
      assignByMarketOwner: { true: '按市场人员分配', false: '按线索分配规则分配' }
    }
  }
)

/**
 * 合同到期状态文案：未到期写「将于 X 到期（剩 N 天）」，已到期写「已于 X 到期」
 * @param dueDate 有效到期日 YYYY-MM-DD（顺延日期优先）
 * @param today 今天 YYYY-MM-DD
 */
export function expiryStatusText(dueDate: string, today: string): string {
  if (!dueDate) return '已到期'
  const days = Math.round(
    (new Date(`${dueDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000
  )
  if (Number.isNaN(days)) return '已到期'
  return days > 0 ? `将于 ${dueDate} 到期（剩 ${days} 天）` : `已于 ${dueDate} 到期`
}

/** 获取合同到期线索规则 */
export function getExpiryClueRuleMock(): ExpiryClueRule {
  return { ...mockExpiryClueRule }
}

/**
 * 保存合同到期线索规则（部分字段更新，缺省沿用原值）
 * 服务端最终防线：启用时校验 advanceDays 为 1-365 的整数，防止绕过前端表单写入非法值
 * 扭曲扫描触发窗口（0/负数使规则失效、超大值使几乎所有合同一次性命中）。
 */
export function saveExpiryClueRuleMock(data: Partial<ExpiryClueRule>): boolean {
  const nextEnabled = data.enabled ?? mockExpiryClueRule.enabled
  const nextDays = data.advanceDays ?? mockExpiryClueRule.advanceDays
  if (nextEnabled && (!Number.isInteger(nextDays) || nextDays < 1 || nextDays > 365)) {
    throw new Error('到期前提前天数需为 1-365 之间的整数')
  }
  // 规则说明与页面同口径限 200 字（与未中标线索、开标提醒规则一致）
  if (data.remark != null && String(data.remark).length > 200) {
    throw new Error('规则说明不能超过 200 字')
  }
  // 改动前快照必须在赋值之前取：单例是同一对象引用，赋值后再取就拿不到旧值了
  const before = { ...mockExpiryClueRule }
  mockExpiryClueRule.enabled = nextEnabled
  mockExpiryClueRule.advanceDays = nextDays
  mockExpiryClueRule.assignByMarketOwner =
    data.assignByMarketOwner ?? mockExpiryClueRule.assignByMarketOwner
  mockExpiryClueRule.remark = data.remark ?? mockExpiryClueRule.remark
  // 记录字段级前后对比；用户点了保存就留痕，无实际变化时记「保存（内容无变化）」
  recordUpdate('expiryClueRule', RULE_ENTITY_ID, '合同到期线索规则', before, {
    ...mockExpiryClueRule
  })
  return true
}

// 登记基线：单例只有一条「初始配置」记录，无后续动作链可反推（改动都有真实日志）
registerAuditBaseline('expiryClueRule', {
  records: () => [mockExpiryClueRule],
  id: () => RULE_ENTITY_ID,
  name: () => '合同到期线索规则',
  time: () => RULE_INIT_TIME,
  fallbackOperator: '系统',
  summary: () => '初始配置合同到期线索规则',
  createMethod: () => '系统初始化'
})
