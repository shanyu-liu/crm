/**
 * 列表查询参数组装：空值去掉；日期区间 [start, end] 拆成两个参数
 */

/**
 * @param {object} values 筛选值
 * @param {Record<string, [string, string]>} [ranges] 区间字段 → [起始参数名, 结束参数名]
 * @returns {object}
 */
export function buildQuery(values, ranges = {}) {
  const out = {}
  for (const [k, v] of Object.entries(values || {})) {
    if (ranges[k]) {
      const [s, e] = Array.isArray(v) ? v : []
      if (s) out[ranges[k][0]] = s
      if (e) out[ranges[k][1]] = e
      continue
    }
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue
    out[k] = typeof v === 'string' ? v.trim() : v
  }
  return out
}
