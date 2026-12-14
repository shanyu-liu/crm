// @ts-nocheck
/**
 * 计划时间类待办：业务记录上填了「下次跟进时间 / 计划完成时间 / 使用截止日期」等，
 * 就给负责人派一条待办，截止时间即该计划时间（过了就在工作台显示逾期）
 * - 各业务模块在自身顶层调用 bindPlanReminder 注册一个来源，本模块不 import 任何业务模块，避免循环依赖
 * - 读取待办列表前统一对账（registerReminderScanner）：该有且未派过的补派；
 *   计划时间/负责人变了、记录已完成/作废的，旧待办自动关闭
 * - 同一记录同一计划时间同一负责人只派一次（去重键），处理过的也算派过，不会重复派
 */
import { uniqueUserIdByName, getUserNameByIdMock } from './organization'
import {
  addReminderMock,
  hasReminderBySourceKeyMock,
  registerReminderScanner,
  resolveRemindersMock
} from './reminder'

/**
 * 'YYYY-MM-DD[ HH:mm[:ss]]' → 待办截止时间 'YYYY-MM-DD HH:mm'；只有日期的补 fallbackTime
 * 格式不对返回空串（调用方据此判定不派）
 * @param value 计划时间
 * @param fallbackTime 只有日期时补的时刻
 */
export function toReminderDeadline(value, fallbackTime = '18:00') {
  const m = String(value || '').match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/)
  if (!m) return ''
  return `${m[1]} ${m[2] || fallbackTime}`
}

/** 已登记的来源配置 */
const planSources = []

/**
 * 注册一个计划时间类待办来源
 * @param config.sourceType 待办来源类型（工作台按它细分小类、定位详情）
 * @param config.records 返回该来源全部原始记录的函数（只在扫描时调用，不碰 TDZ）
 * @param config.spec 记录 → 待办要素 { deadline, assigneeId?, assigneeName, content, project, path,
 *   targetId?, priority? }；当前不该有待办（已完成/作废/无计划时间/无负责人）返回 null
 * @param config.type 待办类型，缺省「到期预警」
 */
export function bindPlanReminder(config) {
  if (!config?.sourceType || typeof config.records !== 'function') return
  planSources.push({ type: '到期预警', ...config })
}

/** 去重键：来源 + 记录 + 截止时间 + 负责人，任一变化即视为新的一次提醒 */
function planKey(sourceType, recordId, deadline, assigneeKey) {
  return `${sourceType}:${recordId}:${deadline}:${assigneeKey}`
}

/**
 * 关闭某记录未处理的计划待办
 * 自动关闭时作废去重键：否则计划时间改走再改回原值，扫描会把这条系统关闭的记录当成「已派过」
 * @param keepKey 仍应保留的去重键；不传则全部关闭
 */
function closePlanReminders(sourceType, recordId, keepKey = '') {
  return resolveRemindersMock(
    (r) => r.sourceType === sourceType && r.sourceTodoId === recordId && r.sourceKey !== keepKey,
    (r) => {
      r.sourceKey = `${r.sourceKey}:closed`
    }
  )
}

/** 对账单个来源：派新的、关旧的 */
function reconcileSource(source) {
  const records = source.records() || []
  records.forEach((record) => {
    const spec = record ? source.spec(record) : null
    const deadline = spec ? toReminderDeadline(spec.deadline) : ''
    // 认人只按编号：只给了姓名的按唯一姓名回填，重名留空不猜人
    const assigneeId = spec ? (spec.assigneeId ?? uniqueUserIdByName(spec.assigneeName)) : null
    const assigneeKey = assigneeId ?? spec?.assigneeName ?? ''
    const valid = !!deadline && assigneeKey !== ''
    const key = valid ? planKey(source.sourceType, record.id, deadline, assigneeKey) : ''
    closePlanReminders(source.sourceType, record.id, key)
    if (!valid || hasReminderBySourceKeyMock(key)) return
    addReminderMock({
      type: source.type,
      content: spec.content,
      project: spec.project || '',
      deadline,
      assigner: '系统提醒',
      assigneeId,
      // 部分种子只有负责人编号、姓名留空，按编号补姓名，待办详情才显示得出处理人
      assigneeName:
        spec.assigneeName || (assigneeId != null ? getUserNameByIdMock(assigneeId) : ''),
      priority: spec.priority || 'medium',
      path: spec.path || '',
      sourceType: source.sourceType,
      // sourceId 供工作台弹详情抽屉（可能是所属上级，如标书弹招投标项目）；sourceTodoId 是记录本身
      sourceId: spec.targetId ?? record.id,
      sourceTodoId: record.id,
      sourceKey: key
    })
  })
}

/** 对账全部计划时间类来源 */
export function scanPlanRemindersMock() {
  planSources.forEach(reconcileSource)
}

/**
 * 业务动作已兑现本次计划（如录入了新的跟进）：关闭该记录当前未处理的计划待办。
 * 新计划时间与被关待办相同（含跟进未填新时间、沿用旧值）时保留去重键，扫描不会把它派回来；
 * 不同则作废去重键，否则之后计划时间改回这个值，扫描会把这次已兑现的旧计划当成「已派过」而漏派
 * @param sourceType 来源类型
 * @param recordId 记录 id
 * @param nextPlanTime 兑现后的新计划时间（空表示沿用原计划时间）
 */
export function fulfillPlanReminderMock(sourceType, recordId, nextPlanTime = '') {
  const nextDeadline = toReminderDeadline(nextPlanTime)
  return resolveRemindersMock(
    (r) => r.sourceType === sourceType && r.sourceTodoId === recordId,
    (r) => {
      if (nextDeadline && r.deadline !== nextDeadline) r.sourceKey = `${r.sourceKey}:fulfilled`
    }
  )
}

registerReminderScanner(scanPlanRemindersMock)
