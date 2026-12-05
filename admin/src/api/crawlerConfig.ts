import request from '@/utils/http'

/** 爬虫平台配置数据结构（列表返回时 password 脱敏为 ****） */
export interface CrawlerPlatform {
  id: number
  /** 关联客户档案 ID（选填，未关联客户时为 null） */
  customerId: number | null
  /** 平台业务编号（PT-年月-流水-校验位），列表与导出展示取此字段替代裸主键 */
  code: string
  /** 来源平台名称 */
  name: string
  /** 客户档案当前名称及等级 */
  customerUnitName: string
  customerGrade: 'A' | 'B' | 'C' | ''
  /** 平台访问地址 */
  url: string
  /** 登录账号 */
  account: string
  /** 登录密码（列表脱敏显示，编辑留空表示不修改） */
  password: string
  /** 抓取关键词，多个用逗号分隔 */
  keywords: string
  /** 抓取频率：daily 每天 / weekly 每周 */
  frequency: 'daily' | 'weekly'
  /** 抓取时间点，格式 HH:mm，支持配置多个同时生效 */
  crawlTimes: string[]
  /** 平台状态：1 启用 0 停用；停用后不再接收该平台抓取的线索 */
  status: number
  /** 该平台抓取的爬虫线索数（读取时按线索的来源平台编号实时统计） */
  clueCount: number
  createTime: string
  updateTime: string
}

/** 平台配置列表查询参数 */
export interface CrawlerPlatformListParams {
  /** 平台编号（PT-年月-流水-校验位，模糊匹配） */
  code?: string
  /** 客户档案当前名称（模糊匹配） */
  name?: string
  customerId?: number
  status?: number
  /** 登录账号（模糊匹配） */
  account?: string
  /** 抓取关键词（模糊匹配） */
  keywords?: string
  /** 抓取频率：daily 每天 / weekly 每周 */
  frequency?: 'daily' | 'weekly'
  /** 创建时间起（含），格式 yyyy-MM-dd */
  startTime?: string
  /** 创建时间止（含），格式 yyyy-MM-dd */
  endTime?: string
  page?: number
  pageSize?: number
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取爬虫平台配置列表（分页）
 * GET /admin/crm/crawler-platform/list
 */
export function getCrawlerPlatformList(params?: CrawlerPlatformListParams) {
  return request.get<PageData<CrawlerPlatform>>({ url: '/admin/crm/crawler-platform/list', params })
}

/**
 * 新增爬虫平台配置
 * POST /admin/crm/crawler-platform/add
 */
export function addCrawlerPlatform(data: Partial<CrawlerPlatform>) {
  return request.post({ url: '/admin/crm/crawler-platform/add', data })
}

/**
 * 获取指定平台的登录密码明文（敏感操作，按需单独拉取，不随列表下发）
 * GET /admin/crm/crawler-platform/password/:id
 */
export function getCrawlerPlatformPassword(id: number) {
  return request.get<{ password: string }>({ url: `/admin/crm/crawler-platform/password/${id}` })
}

/**
 * 更新爬虫平台配置（password 为空表示不修改）
 * PUT /admin/crm/crawler-platform/update
 */
export function updateCrawlerPlatform(data: Partial<CrawlerPlatform> & { id: number }) {
  return request.put({ url: '/admin/crm/crawler-platform/update', data })
}

/**
 * 启用/停用爬虫平台配置
 * PUT /admin/crm/crawler-platform/update-status
 */
export function updateCrawlerPlatformStatus(id: number, status: number) {
  return request.put({ url: '/admin/crm/crawler-platform/update-status', data: { id, status } })
}

/**
 * 删除爬虫平台配置（已抓取的待审核商机保留）
 * DELETE /admin/crm/crawler-platform/delete/:id
 */
export function deleteCrawlerPlatform(id: number) {
  return request.del({ url: `/admin/crm/crawler-platform/delete/${id}` })
}
