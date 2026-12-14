/**
 * 日期工具：与后台口径一致，日期存 YYYY-MM-DD，日期时间存 YYYY-MM-DD HH:mm:ss
 */
import dayjs from 'dayjs'

export const DATE_FMT = 'YYYY-MM-DD'
export const DATETIME_FMT = 'YYYY-MM-DD HH:mm:ss'

/** 字符串转 Date，空值或非法返回 null */
export function toDate(v) {
  if (!v) return null
  const d = dayjs(v)
  return d.isValid() ? d.toDate() : null
}

/** Date 转日期字符串 */
export const toDateStr = (d) => (d ? dayjs(d).format(DATE_FMT) : '')

/** Date 转日期时间字符串 */
export const toDateTimeStr = (d) => (d ? dayjs(d).format(DATETIME_FMT) : '')

/** 下次跟进快捷选项：明天 / 3 天后 / 1 周后，时间统一为当天 09:00 */
export const NEXT_FOLLOW_SHORTCUTS = [
  { label: '明天', days: 1 },
  { label: '3天后', days: 3 },
  { label: '1周后', days: 7 }
]

/** 按天数生成下次跟进时间字符串 */
export const nextFollowAfter = (days) => dayjs().add(days, 'day').hour(9).minute(0).second(0).format(DATETIME_FMT)

/** 日期时间是否已逾期 */
export const isOverdue = (v) => !!v && dayjs(v).isBefore(dayjs())
