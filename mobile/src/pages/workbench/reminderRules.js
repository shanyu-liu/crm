/**
 * 工作台提醒分组规则：按截止时间分「已逾期 / 今天 / 本周内」三个互斥分组
 * 截止时间在本周之后或无法识别的提醒不归入任何分组，「我的提醒」不展示（工作台首页仍全部展示）
 */
import dayjs from 'dayjs'

/** 「我的提醒」页的互斥分组（原型 pgReminders），顺序即展示顺序 */
export const GROUPS = [
  { key: 'overdue', label: '已逾期' },
  { key: 'today', label: '今天' },
  { key: 'week', label: '本周内' }
]

/** 「我的提醒」筛选的地址参数合法值：src 来源类型（仅跟进提醒）、range 时间（与 GROUPS 的互斥分组一致） */
export const SRC_KEYS = ['clue', 'opportunity']
export const RANGE_KEYS = ['overdue', 'today', 'week']

/**
 * 判断提醒是否落在分组内（分组可重叠，互斥归组用 groupOf）
 * @param {string} deadline 截止时间
 * @param {'overdue'|'today'|'week'} key 分组
 * @param {dayjs.Dayjs} now
 */
function inRange(deadline, key, now) {
  if (!deadline) return false
  const d = dayjs(deadline)
  if (!d.isValid()) return false
  if (key === 'overdue') return d.isBefore(now)
  if (key === 'today') return !d.isBefore(now) && d.isSame(now, 'day')
  // 本周内：自然周，从现在起到本周日 23:59；单独判定时含今天未到的提醒，
  // 但互斥归组（groupOf）先判今天，所以「本周内」分组和筛选都不含今天
  return !d.isBefore(now) && !d.isAfter(weekEnd(now))
}

/**
 * 本周日 23:59:59.999：一周按周一起算；dayjs 的 day() 周日为 0，不引 isoWeek 插件
 * @param {dayjs.Dayjs} now
 */
function weekEnd(now) {
  return now.add((7 - now.day()) % 7, 'day').endOf('day')
}

/**
 * 提醒归入哪个互斥分组：先判逾期，再判今天，再判本周内（此时已不含今天）；其余（本周之后、时间无效）不归组
 * @param {string} deadline 截止时间
 * @param {dayjs.Dayjs} [now]
 * @returns {'overdue'|'today'|'week'|null}
 */
export function groupOf(deadline, now = dayjs()) {
  if (inRange(deadline, 'overdue', now)) return 'overdue'
  if (inRange(deadline, 'today', now)) return 'today'
  if (inRange(deadline, 'week', now)) return 'week'
  return null
}

/** 截止时间转时间戳；为空或无效时排到最后（dayjs(undefined) 是当前时间，需先判空） */
const ts = (s) => {
  const d = s ? dayjs(s) : null
  return d && d.isValid() ? d.valueOf() : Infinity
}

/** 按截止时间升序（逾期的越早越靠前，无截止时间的排最后） */
export const byDeadline = (a, b) => {
  const x = ts(a.deadline)
  const y = ts(b.deadline)
  if (x === y) return 0
  return x < y ? -1 : 1
}
