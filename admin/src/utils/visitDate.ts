/** 拜访日期最早可选：今天往前 14 天（PC 表单、批量导入、服务端新增/编辑同一口径） */
export const VISIT_DATE_LOOKBACK_DAYS = 14

/** 拜访日期早于下限时的提示（表单、导入失败明细、服务端拒绝共用同一文案） */
export const VISIT_DATE_TOO_EARLY_MESSAGE = `拜访日期不能早于今天往前 ${VISIT_DATE_LOOKBACK_DAYS} 天`

/**
 * 拜访日期下限：按本地日历日取今天 0 点再往前 14 天；每次调用重算，覆盖跨午夜提交
 * @param now 当前时间，缺省取系统时间
 */
export function visitDateEarliest(now: Date = new Date()): Date {
  const earliest = new Date(now.getTime())
  earliest.setHours(0, 0, 0, 0)
  earliest.setDate(earliest.getDate() - VISIT_DATE_LOOKBACK_DAYS)
  return earliest
}

/**
 * 日期对象是否早于下限（日期选择器禁用判定用）；非法日期一律视为不可选
 * @param date 待判定日期
 * @param now 当前时间，缺省取系统时间
 */
export function isVisitDateBeforeEarliest(date: Date, now: Date = new Date()): boolean {
  return !Number.isFinite(date.getTime()) || date.getTime() < visitDateEarliest(now).getTime()
}

/**
 * 日期文本是否早于下限（导入行与服务端入参用）：接受 YYYY-MM-DD 与 YYYY/M/D；空值或无法解析的文本不在此判定
 * @param value 拜访日期文本
 * @param now 当前时间，缺省取系统时间
 */
export function isVisitDateTooEarly(value: unknown, now: Date = new Date()): boolean {
  const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(String(value ?? '').trim())
  if (!m) return false
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return isVisitDateBeforeEarliest(date, now)
}
