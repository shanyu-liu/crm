// 续标认定规则：单例全局配置的 Mock 存取
// 独立成模块（不依赖 bidding.ts），供立项表单读取做断档软提示，避免循环依赖

import { recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'

/** 续标认定规则（单例） */
export interface RenewalWindowRule {
  /** 续标认定窗口（月）：原合同到期日与本次立项日之间允许的最长间隔（1-60） */
  windowMonths: number
  /** 备注（可选） */
  remark: string
}

// 模块级单例，进程内持久化
const mockRenewalWindowRule: RenewalWindowRule = {
  windowMonths: 12,
  remark: '原合同到期超过 12 个月才重新招标的，提示经办人确认是否确为同一标的的延续'
}

/** 单例配置固定 entityId：全系统仅一份规则，无业务主键 */
const RULE_ENTITY_ID = 1

/**
 * 基线时间用模块常量而非当前时间：单例配置没有 createTime 字段，
 * 而基线要求有时间才派生。取系统投产时间，语义是「初始配置」
 */
const RULE_INIT_TIME = '2026-01-01 00:00:00'

// 注册审计字段中文名：未注册的字段 diffFields 会静默跳过，等于改了不记
registerEntityFields('renewalWindowRule', {
  windowMonths: '续标认定窗口（月）',
  remark: '规则说明'
})

/** 获取续标认定规则 */
export function getRenewalWindowRuleMock(): RenewalWindowRule {
  return { ...mockRenewalWindowRule }
}

/**
 * 保存续标认定规则（部分字段更新，缺省沿用原值）
 *
 * 服务端最终防线：校验 windowMonths 为 1-60 的整数。上界取 5 年——
 * 再长就与「同一标的的延续」这个业务前提脱节了，等于把窗口校验形同虚设
 */
export function saveRenewalWindowRuleMock(data: Partial<RenewalWindowRule>): boolean {
  const nextMonths = data.windowMonths ?? mockRenewalWindowRule.windowMonths
  if (!Number.isInteger(nextMonths) || nextMonths < 1 || nextMonths > 60) {
    throw new Error('续标认定窗口需为 1-60 之间的整数（月）')
  }
  // 规则说明与页面同口径限 200 字（与未中标线索、开标提醒规则一致）
  if (data.remark != null && String(data.remark).length > 200) {
    throw new Error('规则说明不能超过 200 字')
  }
  // 改动前快照必须在赋值之前取：单例是同一对象引用，赋值后再取就拿不到旧值了
  const before = { ...mockRenewalWindowRule }
  mockRenewalWindowRule.windowMonths = nextMonths
  mockRenewalWindowRule.remark = data.remark ?? mockRenewalWindowRule.remark
  // 记录字段级前后对比；用户点了保存就留痕，无实际变化时记「保存（内容无变化）」
  recordUpdate('renewalWindowRule', RULE_ENTITY_ID, '续标认定规则', before, {
    ...mockRenewalWindowRule
  })
  return true
}

// 登记基线：单例只有一条「初始配置」记录，无后续动作链可反推（改动都有真实日志）
registerAuditBaseline('renewalWindowRule', {
  records: () => [mockRenewalWindowRule],
  id: () => RULE_ENTITY_ID,
  name: () => '续标认定规则',
  time: () => RULE_INIT_TIME,
  fallbackOperator: '系统',
  summary: () => '初始配置续标认定规则',
  createMethod: () => '系统初始化'
})
