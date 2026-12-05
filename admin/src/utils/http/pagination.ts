/**
 * 分页拉全量工具
 * 后端分页接口限制单页最大条数（MAX_PAGE_SIZE），需要全量数据（下拉选项、导出、汇总）时
 * 必须按页循环请求直到取满 total，不能靠传超大 pageSize 一次取完
 */

/** 后端分页接口单页最大条数，超出按此截断（与列表页可选的最大每页条数一致） */
export const MAX_PAGE_SIZE = 100

/** 分页拉全量时每页请求的条数 */
const FETCH_ALL_PAGE_SIZE = MAX_PAGE_SIZE

/** 最多翻页数：total 异常时防止无限请求 */
const MAX_PAGES = 1000

/** list + pagination 结构的分页响应 */
interface ListPageResponse<T> {
  data: { list?: T[]; pagination?: { total?: number } } | null | undefined
}

/** records + total 结构的分页响应（审批中心等 current/size 风格接口） */
interface RecordsPageResponse<T> {
  data: { records?: T[]; total?: number } | null | undefined
}

/**
 * 循环翻页直到取满 total；接口未返回 total 时以某页不足一页为止
 * 以 total 为准而非本页条数：后端单页上限可能小于请求的 pageSize，按条数判断会提前停止
 * @param fetchPage 按页码请求，返回本页数据与总数（未返回总数时为 null）
 */
async function collectPages<T>(
  fetchPage: (page: number, pageSize: number) => Promise<{ items: T[]; total: number | null }>
): Promise<T[]> {
  const result: T[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { items, total } = await fetchPage(page, FETCH_ALL_PAGE_SIZE)
    result.push(...items)
    // 空页兜底，防止 total 偏大时无限翻页
    if (!items.length) break
    if (total != null ? result.length >= total : items.length < FETCH_ALL_PAGE_SIZE) break
  }
  return result
}

/**
 * 拉取 list + pagination 结构分页接口的全部数据
 * @param fetcher 按 { page, pageSize } 发起请求，调用方自行合并筛选参数
 * @example fetchAllPages((p) => getUserList({ status: 1, ...p }))
 */
export function fetchAllPages<T>(
  fetcher: (p: { page: number; pageSize: number }) => Promise<ListPageResponse<T>>
): Promise<T[]> {
  return collectPages(async (page, pageSize) => {
    const { data } = await fetcher({ page, pageSize })
    const items = data?.list ?? []
    return { items, total: data?.pagination?.total ?? null }
  })
}

/**
 * 拉取 records + total 结构分页接口（current/size 风格）的全部数据
 * @param fetcher 按 { current, size } 发起请求，调用方自行合并筛选参数
 */
export function fetchAllRecords<T>(
  fetcher: (p: { current: number; size: number }) => Promise<RecordsPageResponse<T>>
): Promise<T[]> {
  return collectPages(async (page, pageSize) => {
    const { data } = await fetcher({ current: page, size: pageSize })
    const items = data?.records ?? []
    return { items, total: data?.total ?? null }
  })
}

/**
 * 按后端单页上限截断分页参数（mock 分发层调用，模拟真实后端行为）
 * @param params 请求的 query 参数
 */
export function clampPageParams<P>(params: P): P {
  if (!params || typeof params !== 'object') return params
  const out: any = { ...params }
  // size 只在 current/size 分页风格下才是每页条数，避免误伤同名的业务参数
  const keys = 'current' in out ? ['pageSize', 'size'] : ['pageSize']
  for (const key of keys) {
    const n = Number(out[key])
    if (Number.isFinite(n) && n > MAX_PAGE_SIZE) out[key] = MAX_PAGE_SIZE
  }
  return out
}
