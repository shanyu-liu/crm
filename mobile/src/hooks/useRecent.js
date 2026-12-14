/**
 * useRecent - 最近使用记录（本机保存，按用户隔离），用于「最近选过的排前面」和「默认上次用的」
 */
import { useCallback, useState } from 'react'

const PREFIX = 'crm_mobile_recent_'
const MAX = 10

/** 当前登录账号，用于隔离不同账号的最近记录 */
function owner() {
  try {
    return JSON.parse(localStorage.getItem('crm_mobile_profile') || 'null')?.username || ''
  } catch {
    return ''
  }
}

/** 读取最近记录 */
export function readRecent(key) {
  try {
    const list = JSON.parse(localStorage.getItem(`${PREFIX}${owner()}_${key}`) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/** 写入一条最近记录（去重后置顶） */
export function pushRecent(key, item, idOf = (x) => x) {
  const id = idOf(item)
  const next = [item, ...readRecent(key).filter((x) => idOf(x) !== id)].slice(0, MAX)
  try {
    localStorage.setItem(`${PREFIX}${owner()}_${key}`, JSON.stringify(next))
  } catch {
    // 无痕模式或配额已满时写入会抛错：只保留内存结果，不中断当前选择操作
  }
  return next
}

/**
 * @param {string} key 记录类别，如 person / customer / followType
 * @param {(x:any) => any} [idOf] 取唯一标识
 */
export function useRecent(key, idOf) {
  const [list, setList] = useState(() => readRecent(key))
  const push = useCallback((item) => setList(pushRecent(key, item, idOf)), [key, idOf])
  return [list, push]
}
