/**
 * useRequest - 按 key 拉取数据：key 变化时重新请求，key 为 null 时不请求
 * loading 由「已加载的 key 是否等于当前 key」推导，不在 effect 里同步改状态；
 * 重新请求期间 data 保留上一次结果，避免页面闪空
 */
import { useCallback, useEffect, useRef, useState } from 'react'

/** 去掉「#版本号」后缀，得到业务 key */
const baseOf = (k) => (k == null ? null : k.slice(0, k.lastIndexOf('#')))

/**
 * @param {() => Promise<any>} fetcher 返回数据的异步函数（取最新闭包）
 * @param {string|null} key 请求标识
 * @returns {{data:any, error:any, loading:boolean, reload:() => void}}
 */
export function useRequest(fetcher, key) {
  const [state, setState] = useState({ key: null, data: undefined, error: null })
  const [version, setVersion] = useState(0)
  const fetcherRef = useRef(fetcher)
  useEffect(() => {
    fetcherRef.current = fetcher
  })
  const effectiveKey = key == null ? null : `${key}#${version}`

  useEffect(() => {
    if (effectiveKey == null) return
    let alive = true
    Promise.resolve()
      .then(() => fetcherRef.current())
      .then(
        (data) => alive && setState({ key: effectiveKey, data, error: null }),
        // 失败时只在同一业务 key 重载时保留旧数据；key 已切换则清空，避免把上一个条件的结果当成新结果
        (error) =>
          alive &&
          setState((s) => ({
            key: effectiveKey,
            data: baseOf(s.key) === baseOf(effectiveKey) ? s.data : undefined,
            error
          }))
      )
    return () => {
      alive = false
    }
  }, [effectiveKey])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data: state.data, error: state.error, loading: effectiveKey != null && state.key !== effectiveKey, reload }
}
