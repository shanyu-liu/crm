/**
 * 名称筛选下拉的数据源：按关键字从已有数据分页拉全量后取名称，去空、去重、不截断
 * 各列表筛选栏的人员、客户、合同、招投标项目、商机名称下拉共用
 */
import { getUserList } from '@/api/organization'
import { getCustomerList } from '@/api/customer'
import { getContractList } from '@/api/contract'
import { getBiddingList } from '@/api/bidding'
import {
  getOpportunityList,
  getSeaPoolList,
  getPendingAssignList,
  getBiddingPendingInitList,
  getBiddingAssignList
} from '@/api/opportunity'
import { getCrawlerPlatformList, type CrawlerPlatform } from '@/api/crawlerConfig'
import { fetchAllPages } from '@/utils/http/pagination'

/** 名称搜索函数：按关键字返回候选名称 */
export type NameFetcher = (keyword: string) => Promise<string[]>

/** 分页列表响应（list + pagination 结构） */
interface ListPage<T> {
  data: { list?: T[]; pagination?: { total?: number } } | null | undefined
}

/** 分页参数 */
interface PageParams {
  page: number
  pageSize: number
}

/**
 * 取名称：去首尾空白、去空值、去重，保持原有顺序
 * @param items 列表数据
 * @param pick 从单条数据取名称
 */
export function uniqueNames<T>(items: T[], pick: (item: T) => unknown): string[] {
  const names = items
    .map((item) => (item == null ? '' : String(pick(item) ?? '').trim()))
    .filter(Boolean)
  return Array.from(new Set(names))
}

// 空关键字结果复用时长：每次展开下拉都会取默认列表，短时间内复用，避免反复串行拉全量分页
const DEFAULT_LIST_TTL = 60_000

/**
 * 给按关键字搜索的函数加空关键字缓存：空关键字的结果在 DEFAULT_LIST_TTL 内复用（含进行中的请求），失败不缓存
 * @param load 按关键字取候选
 * @returns 带缓存的搜索函数
 */
export function withDefaultListCache<R>(
  load: (keyword: string) => Promise<R[]>
): (keyword: string) => Promise<R[]> {
  let cached: { at: number; result: Promise<R[]> } | null = null
  return (keyword) => {
    if (keyword) return load(keyword)
    if (cached && Date.now() - cached.at < DEFAULT_LIST_TTL) return cached.result
    const result = load('')
    const entry = { at: Date.now(), result }
    cached = entry
    result.catch(() => {
      if (cached === entry) cached = null
    })
    return result
  }
}

/**
 * 构造分页列表的名称搜索；空关键字结果按 withDefaultListCache 复用
 * @param build 按关键字返回分页请求函数
 * @param pick 从单条数据取名称，默认取 name
 */
export function pagedNameFetcher<T>(
  build: (keyword: string) => (p: PageParams) => Promise<ListPage<T>>,
  pick: (item: T) => unknown = (item) => (item as { name?: unknown }).name
): NameFetcher {
  return withDefaultListCache(async (keyword: string) =>
    uniqueNames(await fetchAllPages(build(keyword)), pick)
  )
}

/** 人员姓名：含停用人员，历史单据可能引用已停用账号；关键字按姓名/账号/手机号/工号匹配 */
export const searchUserNames = pagedNameFetcher(
  (keyword) => (p) => getUserList({ keyword: keyword || undefined, ...p })
)

/** 人员选项：人员档案编号、姓名、工号（无工号时为空） */
export interface UserOption {
  id: number
  name: string
  code?: string
}

/** 人员选项搜索函数：按关键字返回候选人员 */
export type UserOptionFetcher = (keyword: string) => Promise<UserOption[]>

/**
 * 接口返回的人员转为选项：编号须为正整数、姓名非空，按编号去重，保持原有顺序
 * @param items 人员列表原始数据
 * @returns 人员选项
 */
export function toUserOptions(items: unknown[]): UserOption[] {
  const seen = new Set<number>()
  const options: UserOption[] = []
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const raw = item as { id?: unknown; name?: unknown; code?: unknown }
    const id = Number(raw.id)
    const name = String(raw.name ?? '').trim()
    if (!Number.isInteger(id) || id <= 0 || !name || seen.has(id)) continue
    seen.add(id)
    const code = String(raw.code ?? '').trim()
    options.push(code ? { id, name, code } : { id, name })
  }
  return options
}

/** 人员选项：含停用人员；关键字按姓名/账号/手机号/工号匹配，同名人员靠工号区分 */
export const searchUserOptions: UserOptionFetcher = withDefaultListCache(async (keyword: string) =>
  toUserOptions(
    await fetchAllPages((p: PageParams) => getUserList({ keyword: keyword || undefined, ...p }))
  )
)

/** 客户档案名称：含审批中客户，与客户档案列表口径一致 */
export const searchCustomerArchiveNames = pagedNameFetcher(
  (keyword) => (p) => getCustomerList({ name: keyword || undefined, ...p })
)

/** 合同名称 */
export const searchContractNames = pagedNameFetcher(
  (keyword) => (p) => getContractList({ name: keyword || undefined, ...p })
)

/** 招投标项目名称 */
export const searchBiddingNames = pagedNameFetcher(
  (keyword) => (p) => getBiddingList({ name: keyword || undefined, ...p })
)

/** 商机名称：商机列表 */
export const searchOpportunityNames = pagedNameFetcher(
  (keyword) => (p) => getOpportunityList({ name: keyword || undefined, ...p })
)

/** 商机名称：商机公海 */
export const searchSeaPoolOpportunityNames = pagedNameFetcher(
  (keyword) => (p) => getSeaPoolList({ name: keyword || undefined, ...p })
)

/** 商机名称：待分配商机 */
export const searchPendingAssignOpportunityNames = pagedNameFetcher(
  (keyword) => (p) => getPendingAssignList({ name: keyword || undefined, ...p })
)

/** 商机名称：招投标待立项 */
export const searchPendingInitOpportunityNames = pagedNameFetcher(
  (keyword) => (p) => getBiddingPendingInitList({ name: keyword || undefined, ...p })
)

/** 商机名称：招投标立项分配 */
export const searchAssignOwnerOpportunityNames = pagedNameFetcher(
  (keyword) => (p) => getBiddingAssignList({ name: keyword || undefined, ...p })
)

// 创建人/操作人筛选已改为人员下拉（RemotePersonSelect，按档案编号匹配，D82），不再从列表取已有名称

/** 客户单位：爬虫平台配置已关联的客户档案名称 */
export const searchCrawlerCustomerUnitNames = pagedNameFetcher(
  (keyword) => (p) => getCrawlerPlatformList({ name: keyword || undefined, ...p }),
  (c: CrawlerPlatform) => c.customerUnitName
)
