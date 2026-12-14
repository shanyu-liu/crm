/**
 * 列表筛选条件的通用判断：是否为空、与默认值是否相同、已生效条件数
 */

/**
 * 条件值是否为空：数组（多选 / 日期区间）里没有有效项，或标量为 null / undefined / 空串
 * @param {any} v
 * @returns {boolean}
 */
export function isEmptyValue(v) {
  return Array.isArray(v) ? !v.some((x) => x != null && x !== '') : v == null || v === ''
}

/**
 * 归一化后比较：编码可能是数字也可能是字符串，统一转字符串；空值一律视为相同
 * 多选与勾选顺序无关，先排序；日期区间 [开始, 结束] 的顺序有意义，保持原样
 */
function normalize(v, type) {
  if (isEmptyValue(v)) return null
  if (!Array.isArray(v)) return String(v)
  const arr = v.map((x) => (x == null ? '' : String(x)))
  return type === 'multi' ? arr.sort() : arr
}

/**
 * 两个条件值是否相同
 * @param {any} a
 * @param {any} b
 * @param {string} [type] 条件类型，'multi' 时忽略顺序
 * @returns {boolean}
 */
export function sameValue(a, b, type) {
  return JSON.stringify(normalize(a, type)) === JSON.stringify(normalize(b, type))
}

/**
 * 已生效的筛选条件数：只统计与默认值不同的项（如待分配默认「待分配」不计入）
 * @param {{key:string, type?:string}[]} filters
 * @param {object} values
 * @param {object} [defaults]
 * @returns {number}
 */
export function countActive(filters, values = {}, defaults = {}) {
  return filters.filter((f) => !sameValue(values[f.key], defaults[f.key], f.type)).length
}
