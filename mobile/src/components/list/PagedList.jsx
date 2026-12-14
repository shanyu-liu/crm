/**
 * PagedList - 分页列表：下拉刷新 + 滚动加载 + 空态
 * 适配后台分页返回 { list, pagination: { total } }；查询条件变化（queryKey）时从第一页重载
 * 通过 ref 暴露 reload()（操作完成后原地刷新）与 patch(id, updater)
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Button, DotLoading, Empty, InfiniteScroll, PullToRefresh } from 'antd-mobile'
import { useListSearch } from './ListSearchContext'
import styles from './list.module.css'

const PAGE_SIZE = 20

/**
 * @param {object} props
 * @param {(page:number, pageSize:number) => Promise<{data:{list:any[], pagination?:{total:number}}}>} props.fetcher
 * @param {string} props.queryKey 查询条件的序列化值，变化时从第一页重载
 * @param {(item:any, index:number) => React.ReactNode} props.renderItem
 * @param {(item:any) => any} [props.rowKey]
 * @param {string} [props.emptyText]
 * @param {(state:{total:number|null}) => void} [props.onLoaded] 每次加载完成回调；首页加载失败时 total 为 null
 */
const PagedList = forwardRef(function PagedList({ fetcher, queryKey, renderItem, rowKey = (x) => x.id, emptyText = '暂无数据', onLoaded }, ref) {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [failed, setFailed] = useState(false)
  const refreshingRef = useRef(false)
  const pageRef = useRef(0)
  const seqRef = useRef(0)
  const fetcherRef = useRef(fetcher)
  const onLoadedRef = useRef(onLoaded)
  useEffect(() => {
    fetcherRef.current = fetcher
    onLoadedRef.current = onLoaded
  })

  // 取某一页：seq 防止旧请求晚到覆盖新条件的结果；失败记 failed，显示重试而不是「已全部加载」
  const loadPage = useCallback(async (page, replace) => {
    const seq = ++seqRef.current
    try {
      const { data } = await fetcherRef.current(page, PAGE_SIZE)
      if (seq !== seqRef.current) return
      const list = data?.list || []
      const t = Number(data?.pagination?.total ?? list.length)
      pageRef.current = page
      setItems((prev) => (replace ? list : [...prev, ...list]))
      setTotal(t)
      setHasMore(page * PAGE_SIZE < t && list.length > 0)
      setFailed(false)
      onLoadedRef.current?.({ total: t })
    } catch {
      if (seq !== seqRef.current) return
      setFailed(true)
      // 首页失败：清掉旧条件的结果，重试从第一页开始，避免把新条件的后续页拼到旧列表上
      if (replace) {
        setItems([])
        pageRef.current = 0
        // 总数同样作废，头部不再显示旧条件的「共 N 条」
        onLoadedRef.current?.({ total: null })
      }
    }
  }, [])

  // 下拉刷新期间不触发加载更多，避免刷新结果被旧页追加覆盖
  const reload = useCallback(async () => {
    refreshingRef.current = true
    try {
      await loadPage(1, true)
    } finally {
      refreshingRef.current = false
    }
  }, [loadPage])

  const loadMore = useCallback(async () => {
    if (refreshingRef.current) return
    await loadPage(pageRef.current + 1, false)
  }, [loadPage])

  // 查询条件变化：回到第一页
  // 首屏：loadedKey 记录已加载完成的查询条件，loading 由它推导（不在 effect 里同步改状态）
  const [loadedKey, setLoadedKey] = useState(null)
  const firstLoading = loadedKey !== queryKey
  // 搜索二级页还没提交搜索词：不发请求，只显示提示
  const search = useListSearch()
  const idle = !!search && !search.keyword
  useEffect(() => {
    if (idle) return
    let alive = true
    // 换了查询条件，旧总数立即作废，加载期间头部不再显示旧条件的「共 N 条」
    onLoadedRef.current?.({ total: null })
    loadPage(1, true).finally(() => alive && setLoadedKey(queryKey))
    return () => {
      alive = false
    }
  }, [queryKey, loadPage, idle])

  useImperativeHandle(ref, () => ({
    reload,
    patch: (id, updater) => setItems((prev) => prev.map((x) => (rowKey(x) === id ? updater(x) : x))),
    total
  }), [reload, rowKey, total])

  return (
    <PullToRefresh onRefresh={idle ? async () => {} : reload}>
      {idle ? (
        <div className={styles.loading}>输入名称后点「搜索」</div>
      ) : firstLoading ? (
        <div className={styles.loading}><DotLoading /> 加载中</div>
      ) : items.length === 0 ? (
        failed ? (
          <div className={styles.loading}>
            <Button onClick={reload}>加载失败，点击重试</Button>
          </div>
        ) : (
          <Empty className={styles.empty} description={emptyText} />
        )
      ) : (
        <ul className={styles.list}>
          {items.map((item, i) => <li key={rowKey(item)}>{renderItem(item, i)}</li>)}
        </ul>
      )}
      {!idle && !firstLoading && items.length > 0 && (failed ? (
        <div className={styles.loading}>
          <Button size="small" onClick={() => { setFailed(false); loadMore() }}>加载失败，点击重试</Button>
        </div>
      ) : (
        <InfiniteScroll loadMore={loadMore} hasMore={hasMore}>
          {hasMore ? <DotLoading /> : <span className={styles.end}>共 {total} 条，已全部加载</span>}
        </InfiniteScroll>
      ))}
    </PullToRefresh>
  )
})

export default PagedList
