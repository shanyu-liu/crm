/**
 * 操作日志合流排序 —— 实体组抽屉把多条日志流合并展示时的排序逻辑
 *
 * 抽成独立模块是为了可测：跨格式时间串的比较有已知陷阱（见 parseLogTime），
 * 而 .vue 内的函数没法单测。
 */

import type { AuditLog } from '@/api/auditLog'

/**
 * 解析日志时间字符串为毫秒。
 *
 * mock 里两种格式都存在：种子写 "2026-08-01 08:00:00"，运行时写
 * toLocaleString('zh-CN') 的 "2026/8/1 08:00:00"。
 *
 * 关键是必须转成时间戳再比，不能直接比字符串——按字符串比会把 "2026/8/1" 排到
 * "2026-12-01" 之后（"/" 的码位大于 "-"），得到与事实相反的先后。
 * 统一分隔符走 ISO 形式只是让解析不依赖引擎的非标准格式兼容（V8 两种都吃，
 * 但那是实现细节），解析失败再回退原串。
 * @param s 时间字符串
 * @returns 毫秒时间戳；解析不出返回 NaN
 */
export function parseLogTime(s: string): number {
  if (!s) return NaN
  const t = Date.parse(String(s).replace(/\//g, '-').replace(' ', 'T'))
  return Number.isNaN(t) ? Date.parse(String(s)) : t
}

/**
 * 合流排序：按时间倒序（最新在前）。
 *
 * 不能沿用单实体的按 id 倒序——各实体的 id 是独立序列（基线 id 还是负数），
 * 跨实体比 id 得到的先后没有意义。时间相同或解析失败时回退比 id，
 * 保住同一实体内既有的相对顺序（基线负 id 落在末尾＝创建最早）。
 * @param list 各实体日志拼接后的原始列表
 * @returns 新数组，不改动入参
 */
export function mergeSortLogs(list: AuditLog[]): AuditLog[] {
  return [...list].sort((a, b) => {
    const ta = parseLogTime(a.createTime)
    const tb = parseLogTime(b.createTime)
    if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) return tb - ta
    return b.id - a.id
  })
}
