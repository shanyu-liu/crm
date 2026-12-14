/**
 * useSessionState - 本次会话内保留的状态（sessionStorage），用于列表筛选与搜索词
 * 进入详情再返回时列表被重建，筛选条件不丢；关闭页面后清空
 */
import { useCallback, useState } from 'react'

const PREFIX = 'crm_mobile_session_'

/** 读取会话值，解析失败返回初值 */
function read(key, init) {
  try {
    const raw = sessionStorage.getItem(PREFIX + key)
    return raw == null ? init : JSON.parse(raw)
  } catch {
    return init
  }
}

/**
 * 直接写入会话值（供列表搜索二级页回写搜索词，列表重建时读取）
 * @param {string} key 存储键
 * @param {any} value 值
 */
export function writeSessionState(key, value) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // 存储不可用时只保留在内存
  }
}

/**
 * @param {string} key 存储键（同一列表不同页签用不同键）
 * @param {any} init 初值
 */
export function useSessionState(key, init) {
  const [state, setState] = useState(() => read(key, init))
  const [lastKey, setLastKey] = useState(key)

  // 键变化（切换页签）时读取新键的值
  if (key !== lastKey) {
    setLastKey(key)
    setState(read(key, init))
  }

  const set = useCallback(
    (v) => {
      setState((prev) => {
        const next = typeof v === 'function' ? v(prev) : v
        writeSessionState(key, next)
        return next
      })
    },
    [key]
  )
  return [state, set]
}
