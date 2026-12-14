// 招投标未中标线索规则：单例全局配置的 Mock 存取
// 独立成模块（不依赖 bidding.ts），供 bidding.ts 反向引用其规则做生成门槛判定，避免循环依赖

import { recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'

/** 招投标未中标线索规则（单例） */
export interface BiddingLossClueRule {
  /** 是否启用自动生成，关闭则未中标不再自动生成跟进线索 */
  enabled: boolean
  /** 项目结束前天数：项目结束时间前 N 天内（含已结束）才生成跟进线索（1-365） */
  endDays: number
  /**
   * 是否按招投标市场负责人分配生成的线索。
   * 认人只按人员档案编号：招投标记录按填写顺序保存市场负责人编号，取第一位能认人的人员，
   * 再按编号判在职 / 离职转上级；没有编号的历史项仅姓名唯一时认人（uniqueUserIdByName），
   * 重名或查无此人跳过，都认不出时按线索分配规则处理
   */
  assignByMarketOwner: boolean
  /** 备注（可选） */
  remark: string
}

// 模块级单例，进程内持久化
const mockBiddingLossClueRule: BiddingLossClueRule = {
  enabled: true,
  endDays: 90,
  assignByMarketOwner: false,
  remark: '默认项目结束前 90 天内为未中标项目自动生成跟进线索'
}

/** 单例配置固定 entityId：全系统仅一份规则，无业务主键 */
const RULE_ENTITY_ID = 1

/** 基线时间用模块常量：单例无 createTime，取系统投产时间表达「初始配置」 */
const RULE_INIT_TIME = '2026-01-01 00:00:00'

// 注册审计字段中文名：未注册的字段 diffFields 会静默跳过，等于改了不记
registerEntityFields(
  'biddingLossClueRule',
  {
    enabled: '启用自动生成',
    endDays: '项目结束前天数',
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

/** 获取招投标未中标线索规则 */
export function getBiddingLossClueRuleMock(): BiddingLossClueRule {
  return { ...mockBiddingLossClueRule }
}

/** 保存招投标未中标线索规则（部分字段更新，缺省沿用原值） */
export function saveBiddingLossClueRuleMock(data: Partial<BiddingLossClueRule>): boolean {
  // 改动前快照必须在赋值之前取：单例是同一对象引用，赋值后再取就拿不到旧值了
  const before = { ...mockBiddingLossClueRule }
  // 服务端同口径校验（页面：1-365 整数天、规则说明≤200 字），不通过不改数据
  if (data.endDays !== undefined && data.endDays !== null) {
    const days = Number(data.endDays)
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      throw new Error('项目结束前天数需为 1-365 之间的整数')
    }
  }
  if (data.remark != null && String(data.remark).length > 200) {
    throw new Error('规则说明不能超过 200 字')
  }
  mockBiddingLossClueRule.enabled = data.enabled ?? mockBiddingLossClueRule.enabled
  mockBiddingLossClueRule.endDays =
    data.endDays != null ? Number(data.endDays) : mockBiddingLossClueRule.endDays
  mockBiddingLossClueRule.assignByMarketOwner =
    data.assignByMarketOwner ?? mockBiddingLossClueRule.assignByMarketOwner
  mockBiddingLossClueRule.remark = data.remark ?? mockBiddingLossClueRule.remark
  // 记录字段级前后对比；用户点了保存就留痕，无实际变化时记「保存（内容无变化）」
  recordUpdate('biddingLossClueRule', RULE_ENTITY_ID, '招投标未中标线索规则', before, {
    ...mockBiddingLossClueRule
  })
  return true
}

// 登记基线：单例只有一条「初始配置」记录，无后续动作链可反推（改动都有真实日志）
registerAuditBaseline('biddingLossClueRule', {
  records: () => [mockBiddingLossClueRule],
  id: () => RULE_ENTITY_ID,
  name: () => '招投标未中标线索规则',
  time: () => RULE_INIT_TIME,
  fallbackOperator: '系统',
  summary: () => '初始配置招投标未中标线索规则',
  createMethod: () => '系统初始化'
})
