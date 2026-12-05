// @ts-nocheck
/**
 * 招投标开标提醒规则 + 开标待办扫描
 * - 单例规则：启用开关 + 开标前提前天数，系统配置页维护
 * - 进入「开标前 N 天」窗口的项目，给投标负责人派一条「到期预警」待办
 * - 立项审批未通过、已作废、已有开标结果、开标时间已过的项目不提醒；开标时间/负责人变更或移出窗口时
 *   自动关闭旧待办，仍在窗口内的按新值重新派发
 * - 项目数据由 bidding.ts 顶层注入（bindBiddingOpenRemindSource），本模块不 import 它，避免循环依赖
 */
import { recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import {
  addReminderMock,
  hasReminderBySourceKeyMock,
  registerReminderScanner,
  resolveRemindersMock
} from './reminder'
// biddingInitApproval 不 import bidding，引入无循环
import { isInitApproved } from './biddingInitApproval'

/** 单例配置固定 entityId：全系统仅一份规则，无业务主键 */
const RULE_ENTITY_ID = 1
const RULE_ENTITY_NAME = '开标提醒规则'
/** 基线时间取模块常量，同 contractExpiryClue：不用当前时间，否则每次查询基线时间都不同 */
const RULE_INIT_TIME = '2026-01-01 00:00:00'

// 模块级单例，进程内持久化（默认天数为拟定值，可在规则页调整）
const mockOpenRemindRule = {
  enabled: true,
  advanceDays: 3,
  remark: '默认开标前 3 天提醒投标负责人'
}

// 注册审计字段中文名：未注册的字段 diffFields 会静默跳过，等于改了不记
registerEntityFields(
  'biddingOpenRemindRule',
  {
    enabled: '启用提醒',
    advanceDays: '开标前提前天数',
    remark: '规则说明'
  },
  // 布尔字段必须给映射，否则日志里记成 true → false
  { enumMaps: { enabled: { true: '启用', false: '停用' } } }
)

/** 获取开标提醒规则 */
export function getBiddingOpenRemindRuleMock() {
  return { ...mockOpenRemindRule }
}

/**
 * 保存开标提醒规则（部分字段更新，缺省沿用原值）
 * 服务端最终防线：启用时提前天数须为 1-365 的整数，规则说明不超过 200 字
 */
export function saveBiddingOpenRemindRuleMock(data = {}) {
  const nextEnabled = data.enabled ?? mockOpenRemindRule.enabled
  const nextDays =
    data.advanceDays != null ? Number(data.advanceDays) : mockOpenRemindRule.advanceDays
  if (nextEnabled && (!Number.isInteger(nextDays) || nextDays < 1 || nextDays > 365)) {
    throw new Error('开标前提前天数需为 1-365 之间的整数')
  }
  if (data.remark != null && String(data.remark).length > 200) {
    throw new Error('规则说明不能超过 200 字')
  }
  // 改动前快照必须在赋值之前取：单例是同一对象引用，赋值后再取就拿不到旧值了
  const before = { ...mockOpenRemindRule }
  mockOpenRemindRule.enabled = nextEnabled
  mockOpenRemindRule.advanceDays = nextDays
  mockOpenRemindRule.remark = data.remark ?? mockOpenRemindRule.remark
  recordUpdate('biddingOpenRemindRule', RULE_ENTITY_ID, RULE_ENTITY_NAME, before, {
    ...mockOpenRemindRule
  })
  // 规则变了窗口跟着变：立即对账，不必等下次打开工作台
  scanBiddingOpenRemindMock()
  return true
}

// 登记基线：单例只有一条「初始配置」记录（改动都有真实日志）
registerAuditBaseline('biddingOpenRemindRule', {
  records: () => [mockOpenRemindRule],
  id: () => RULE_ENTITY_ID,
  name: () => RULE_ENTITY_NAME,
  time: () => RULE_INIT_TIME,
  fallbackOperator: '系统',
  summary: () => '初始配置开标提醒规则',
  createMethod: () => '系统初始化'
})

// ==================== 开标待办扫描 ====================

/** 待办来源类型：工作台按此弹招投标详情抽屉 */
const SOURCE_TYPE = 'biddingOpen'
/** 「去处理」跳转页面 */
const BIDDING_PAGE_PATH = '/bidding/list'
/** 已有开标结果的投标状态 */
const RESULT_STATUSES = ['已中标', '未中标', '已流标', '已废标']

/** 项目数据源：由 bidding.ts 顶层注入，扫描只在函数体内读取 */
let getBiddings = () => []

/**
 * 注入招投标项目数据源并注册待办扫描器（bidding.ts 顶层调用一次）
 * @param getter 返回招投标项目原始记录数组
 */
export function bindBiddingOpenRemindSource(getter) {
  if (typeof getter === 'function') getBiddings = getter
  registerReminderScanner(scanBiddingOpenRemindMock)
}

/** 'YYYY-MM-DD…' → 本地零点时间戳，格式不对返回 NaN */
function dateOnly(str) {
  const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : NaN
}

/**
 * 去重键：同一项目、同一开标时间、同一投标负责人只派一次。
 * 开标时间或负责人一改键就变，旧待办被关闭、按新值重新派发
 */
function openRemindKey(b) {
  return `${SOURCE_TYPE}:${b.id}:${b.openTime}:${b.ownerId}`
}

/**
 * 项目当前是否该有开标提醒：规则启用、有开标时间与投标负责人、立项审批已通过、未作废、无开标结果，
 * 且开标日在「今天 ~ 今天 + N 天」内（开标日已过的不再提醒）
 * @returns 距开标天数；不该提醒返回 null
 */
function remainingDaysIfDue(b, today) {
  if (!mockOpenRemindRule.enabled || !b?.openTime || !b.ownerId) return null
  if (b.status === '项目作废' || RESULT_STATUSES.includes(b.status) || b.openResult) return null
  // 立项审批未通过（待提交/已提交/审批中/已驳回）不提醒，通过后才开始
  if (!isInitApproved(b)) return null
  const open = dateOnly(b.openTime)
  if (Number.isNaN(open)) return null
  // 四舍五入抵消夏令时造成的非整天差
  const remaining = Math.round((open - today) / 86400000)
  return remaining >= 0 && remaining <= mockOpenRemindRule.advanceDays ? remaining : null
}

/**
 * 关闭某项目未处理的开标待办
 * 自动关闭时作废去重键：否则开标时间改走再改回原值，扫描会把这条系统关闭的记录当成「已派过」
 * @param biddingId 项目 id
 * @param keepKey 仍应保留的去重键；不传则全部关闭
 */
function closeOpenReminders(biddingId, keepKey = '') {
  return resolveRemindersMock(
    (r) => r.sourceType === SOURCE_TYPE && r.sourceId === biddingId && r.sourceKey !== keepKey,
    (r) => {
      r.sourceKey = `${r.sourceKey}:closed`
    }
  )
}

/**
 * 对账全部项目的开标待办：该提醒且未派过的派给投标负责人；
 * 不再该提醒（作废/出结果/开标已过/规则停用）或开标时间、负责人变了的旧待办自动关闭
 */
export function scanBiddingOpenRemindMock() {
  const d = new Date()
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  getBiddings().forEach((b) => {
    const remaining = remainingDaysIfDue(b, today)
    const key = remaining == null ? '' : openRemindKey(b)
    closeOpenReminders(b.id, key)
    if (remaining == null || hasReminderBySourceKeyMock(key)) return
    const openDate = String(b.openTime).slice(0, 10)
    const when =
      remaining === 0 ? `今天（${openDate}）开标` : `将于 ${openDate} 开标（剩 ${remaining} 天）`
    addReminderMock({
      type: '到期预警',
      content: `招投标项目「${b.name}」${when}，请做好开标准备`,
      project: b.name || '',
      deadline: String(b.openTime).slice(0, 16),
      assigner: '系统提醒',
      assigneeId: b.ownerId,
      assigneeName: b.ownerName || '',
      priority: remaining <= 1 ? 'high' : 'medium',
      path: BIDDING_PAGE_PATH,
      sourceType: SOURCE_TYPE,
      sourceId: b.id,
      sourceKey: key
    })
  })
}
