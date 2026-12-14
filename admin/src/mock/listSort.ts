// 列表排序公共工具：线索列表、商机列表组内「按创建时间倒序」共用同一口径

/**
 * 把时间文本归一成可按字符串比较的「YYYY-MM-DD HH:mm:ss」
 * 存量数据混有「2026/1/5 09:03:05」「2026-10-3」等格式，直接按字符串比会错位；
 * 只有日期时补 00:00:00，无法解析返回空串（倒序时排在最后）
 * @param v 时间文本
 * @returns 归一后的时间串
 */
export function toSortableTime(v: unknown): string {
  const m = String(v ?? '').match(
    /(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/
  )
  if (!m) return ''
  const pad = (s?: string) => (s ?? '0').padStart(2, '0')
  return `${m[1]}-${pad(m[2])}-${pad(m[3])} ${pad(m[4])}:${pad(m[5])}:${pad(m[6])}`
}

/** 参与组内排序的最小记录结构 */
interface CreateTimeSortable {
  id: number
  createTime?: string | null
}

/**
 * 比较器：按创建时间倒序，新建的在前；创建时间相同时按 id 倒序兜底，保证顺序稳定、翻页不重复不漏条
 * @param a 记录 a
 * @param b 记录 b
 * @returns 排序差值
 */
export function compareCreateTimeDesc(a: CreateTimeSortable, b: CreateTimeSortable): number {
  const ta = toSortableTime(a.createTime)
  const tb = toSortableTime(b.createTime)
  if (ta !== tb) return ta < tb ? 1 : -1
  return b.id - a.id
}
