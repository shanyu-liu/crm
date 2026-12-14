/**
 * 展示格式化工具
 */

/** 空值占位符 */
export const EMPTY = '-'

/** 是否为空值（null / undefined / 空串 / 空数组） */
export const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0)

/**
 * 金额千分位，保留两位小数
 * @param {number|string} v 金额
 */
export function formatAmount(v) {
  if (isEmpty(v) || Number.isNaN(Number(v))) return EMPTY
  return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * 地区路径转文本：['广东省','深圳市'] → 广东省/深圳市；多选为二维数组时用「、」连接
 * @param {string[]|string[][]|string} v 地区值
 */
export function formatRegion(v) {
  if (isEmpty(v)) return EMPTY
  if (typeof v === 'string') return v
  if (Array.isArray(v[0])) return v.map((p) => p.join('/')).join('、')
  return v.join('/')
}

/**
 * 附件名称列表文本
 * @param {Array<string|{name:string}>} list 附件
 */
export function formatFiles(list) {
  if (isEmpty(list)) return EMPTY
  return list.map((f) => (typeof f === 'string' ? f : f?.name)).filter(Boolean).join('、') || EMPTY
}

/** 拼接辅助信息：过滤空值与 false 后用「·」连接 */
export const join = (...parts) => parts.filter((p) => p != null && p !== false && p !== '' && p !== EMPTY).join(' · ')

/** 商机金额（单位万元）：620 → 620万元，0 → 0万元，空值或非数字 → - */
export function shortAmount(v) {
  if (v == null || String(v).trim() === '') return EMPTY
  const n = Number(v)
  if (!Number.isFinite(n)) return EMPTY
  return `${n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}万元`
}

/** 文件大小可读文本 */
export function formatSize(size) {
  const n = Number(size)
  if (!n) return ''
  if (n < 1024) return `${n}B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`
  return `${(n / 1024 / 1024).toFixed(1)}MB`
}
