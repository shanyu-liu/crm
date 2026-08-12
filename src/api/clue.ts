import request from '@/utils/http'

/**
 * 线索数据结构
 * 线索为轻量实体：招投标爬虫抓取结果与市场人员手工录入统一接入为线索，
 * 按地域规则自动分配负责人，未命中规则的进入待分配由管理员手工分配。
 */
export interface Clue {
  id: number
  /** 关联客户档案 ID（统一引用客户单位，与商机同一数据源） */
  customerId: number | null
  /** 客户名称（冗余留存，随客户单位选择带出，便于列表直接展示） */
  customerName: string
  /** 地区（省市级联路径，如 ['江苏省'] 或 ['广东省','广州市']） */
  regionPath: string[]
  /** 线索详情（自定义多行文本） */
  detail: string
  /** 线索来源（系统自动生成：手工录入 / 爬虫平台名称），用户不可填 */
  source: string
  /** 来源类型：1爬虫抓取 2手工录入 3合同到期 4投标未中标 */
  sourceType: number
  /** 溯源实体 ID：合同到期线索=合同ID，投标未中标线索=招投标项目ID（手工/爬虫为 null） */
  sourceRefId: number | null
  /** 溯源实体名称：合同名称 / 招投标项目名称，供详情可点击跳转展示 */
  sourceRefName: string
  ownerId: number | null
  ownerName: string
  /** 分配状态：1待分配 2已分配 */
  assignStatus: number
  /** 审核状态：1待审核 2有效 3无效（仅爬虫线索有值，手工线索为 null 无需审核） */
  auditStatus: number | null
  /** 无效原因（审核标记无效时填写） */
  invalidReason: number | null
  /** 无效原因说明 */
  invalidReasonDesc: string
  /** 是否已转化为商机 */
  converted: boolean
  /** 转化生成的商机 ID（converted 为 true 时有值） */
  convertedOpportunityId: number | null
  creatorId: number | null
  creatorName: string
  createTime: string
  updateTime: string
}

/** 线索跟进记录数据结构 */
export interface ClueFollowRecord {
  id: number
  clueId: number
  /** 跟进方式：电话 / 微信 / 邮件 / 面谈 */
  followType: string
  /** 跟进内容 */
  content: string
  /** 下次计划 */
  nextPlan: string
  /** 下次跟进时间 */
  nextFollowTime: string | null
  operator: string
  createTime: string
}

/** Element Plus 标签类型，用于状态色值映射 */
type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

/** 来源类型枚举映射（value → 文案） */
export const sourceTypeMap: Record<number, string> = {
  1: '爬虫线索',
  2: '手工录入',
  3: '合同到期',
  4: '投标未中标'
}

/** 线索来源类型筛选下拉选项（按来源类型分类，爬虫不细分平台） */
export const CLUE_SOURCE_TYPE_OPTIONS = [
  { label: '爬虫线索', value: 1 },
  { label: '手工录入', value: 2 },
  { label: '合同到期', value: 3 },
  { label: '投标未中标', value: 4 }
]

/** 分配状态枚举映射：1待分配 2已分配 */
export const clueAssignStatusMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '待分配', tagType: 'warning' },
  2: { label: '已分配', tagType: 'success' }
}

/** 分配状态筛选下拉选项 */
export const CLUE_ASSIGN_STATUS_OPTIONS = [
  { label: '待分配', value: 1 },
  { label: '已分配', value: 2 }
]

/** 爬虫线索审核状态枚举映射：1待审核 2有效 3无效 */
export const clueAuditStatusMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '待审核', tagType: 'warning' },
  2: { label: '有效', tagType: 'success' },
  3: { label: '无效', tagType: 'info' }
}

/** 爬虫线索审核状态筛选下拉选项 */
export const CLUE_AUDIT_STATUS_OPTIONS = [
  { label: '待审核', value: 1 },
  { label: '有效', value: 2 },
  { label: '无效', value: 3 }
]

/** 将地区路径拼为展示文本，无地区返回占位符 */
export function formatClueRegion(regionPath?: string[]): string {
  if (!regionPath || !regionPath.length) return '-'
  return regionPath.join('/')
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 线索列表查询参数 */
export interface ClueListParams {
  customerName?: string
  source?: string
  /** 来源类型：1爬虫线索 2手工录入 3合同到期 4投标未中标 */
  sourceType?: number
  assignStatus?: number
  ownerId?: number
  /** 创建人名称（按创建人筛选，含「系统爬虫」「系统」等非人员账户） */
  creatorName?: string
  page?: number
  pageSize?: number
}

/**
 * 获取线索列表（分页）
 * GET /admin/crm/clue/list
 */
export function getClueList(params?: ClueListParams) {
  return request.get<PageData<Clue>>({ url: '/admin/crm/clue/list', params })
}

/**
 * 获取线索详情
 * GET /admin/crm/clue/detail/:id
 */
export function getClueDetail(id: number) {
  return request.get<Clue>({ url: `/admin/crm/clue/detail/${id}` })
}

/**
 * 获取线索创建人去重选项（供列表筛选下拉，含「系统爬虫」「系统」等非人员账户）
 * GET /admin/crm/clue/creator-options
 */
export function getClueCreatorOptions() {
  return request.get<string[]>({ url: '/admin/crm/clue/creator-options' })
}

/**
 * 手工录入线索（来源自动生成为「手工录入」，按地域规则自动分配负责人）
 * POST /admin/crm/clue/add
 */
export function addClue(data: {
  customerId: number | null
  customerName: string
  regionPath: string[]
  detail: string
  creatorId?: number | null
  creatorName?: string
}) {
  return request.post<Clue>({ url: '/admin/crm/clue/add', data })
}

/**
 * 获取线索跟进记录（按时间倒序）
 * GET /admin/crm/clue/follow/list/:id
 */
export function getClueFollowList(clueId: number) {
  return request.get<ClueFollowRecord[]>({ url: `/admin/crm/clue/follow/list/${clueId}` })
}

/**
 * 添加线索跟进记录
 * POST /admin/crm/clue/follow/add
 */
export function addClueFollow(data: Partial<ClueFollowRecord> & { clueId: number }) {
  return request.post({ url: '/admin/crm/clue/follow/add', data })
}

/**
 * 线索转商机（生成商机并追溯来源线索，线索标记为已转化）
 * POST /admin/crm/clue/convert/:id
 * @returns 新生成的商机 ID
 */
export function convertClueToOpportunity(id: number) {
  return request.post<{ opportunityId: number }>({ url: `/admin/crm/clue/convert/${id}` })
}

/** 爬虫线索审核列表查询参数 */
export interface ClueAuditListParams {
  customerName?: string
  keywords?: string
  auditStatus?: number
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

/**
 * 爬虫线索审核列表（分页，仅爬虫抓取的线索）
 * GET /admin/crm/clue-crawler/list
 */
export function getClueCrawlerAuditList(params?: ClueAuditListParams) {
  return request.get<PageData<Clue>>({ url: '/admin/crm/clue-crawler/list', params })
}

/**
 * 标记有效（转入公海池）
 * POST /admin/crm/clue-crawler/mark-valid/:id
 */
export function markClueValid(id: number) {
  return request.post({ url: `/admin/crm/clue-crawler/mark-valid/${id}` })
}

/**
 * 标记无效（转入无效池）
 * POST /admin/crm/clue-crawler/mark-invalid/:id
 */
export function markClueInvalid(id: number, data: { invalidReason: number; invalidReasonDesc?: string }) {
  return request.post({ url: `/admin/crm/clue-crawler/mark-invalid/${id}`, data })
}

/**
 * 批量审核爬虫线索
 * POST /admin/crm/clue-crawler/batch-audit
 */
export function batchClueAudit(
  ids: number[],
  action: 'valid' | 'invalid',
  data?: { invalidReason: number; invalidReasonDesc?: string }
) {
  return request.post<{ count: number }>({
    url: '/admin/crm/clue-crawler/batch-audit',
    data: { ids, action, ...data }
  })
}

/**
 * 重新标记有效（无效线索 → 公海池）
 * POST /admin/crm/clue-crawler/remark-valid/:id
 */
export function remarkClueValid(id: number) {
  return request.post({ url: `/admin/crm/clue-crawler/remark-valid/${id}` })
}

/**
 * 线索公海池列表（分页，有效且无负责人）
 * GET /admin/crm/clue-sea/list
 */
export function getClueSeaPoolList(params?: ClueListParams) {
  return request.get<PageData<Clue>>({ url: '/admin/crm/clue-sea/list', params })
}

/**
 * 认领公海线索
 * POST /admin/crm/clue-sea/claim/:id
 */
export function claimClue(id: number) {
  return request.post({ url: `/admin/crm/clue-sea/claim/${id}` })
}

/**
 * 删除线索
 * DELETE /admin/crm/clue/delete/:id
 */
export function deleteClue(id: number) {
  return request.del({ url: `/admin/crm/clue/delete/${id}` })
}

/** 待分配线索列表查询参数 */
export interface CluePendingParams {
  customerName?: string
  source?: string
  /** 来源类型：1爬虫线索 2手工录入 3合同到期 4投标未中标 */
  sourceType?: number
  page?: number
  pageSize?: number
}

/**
 * 获取待分配线索列表（分页）
 * 待分配：assignStatus===1，即自动分配未命中地域规则、等待管理员手动分配的线索
 * GET /admin/crm/clue/pending
 */
export function getCluePendingList(params?: CluePendingParams) {
  return request.get<PageData<Clue>>({ url: '/admin/crm/clue/pending', params })
}

/**
 * 手动分配线索负责人
 * POST /admin/crm/clue/assign
 */
export function assignClue(id: number, ownerId: number, ownerName: string) {
  return request.post({ url: '/admin/crm/clue/assign', data: { id, ownerId, ownerName } })
}

/**
 * 批量分配待分配线索负责人（一次性指派给同一负责人）
 * POST /admin/crm/clue/batch-assign
 * @param ids 待分配线索 ID 数组
 * @param ownerId 负责人 ID
 * @param ownerName 负责人姓名
 */
export function batchAssignClue(ids: number[], ownerId: number, ownerName: string) {
  return request.post({ url: '/admin/crm/clue/batch-assign', data: { ids, ownerId, ownerName } })
}

/** 爬虫线索分配规则：一组地域→人员映射（省/市支持多选，多个地域共用同一组人员） */
export interface CrawlerRegionAssignment {
  /** 省市路径数组，每条如 ['江苏省'] 或 ['广东省','广州市']，可精确到省或市 */
  regionPaths: string[][]
  /** 这些地域共同对应的市场人员 ID 列表 */
  userIds: number[]
}

/**
 * 爬虫线索分配规则配置
 * 独立于商机/手工线索共用的分配规则，仅用于爬虫线索审核标记有效时按省份自动配人。
 * 维度只有「按省份/地域」，无规则类型切换与客户归属兜底。
 */
export interface CrawlerAssignConfig {
  /** 是否启用自动分配 */
  enabled: boolean
  /** 按地域：地域→人员映射 */
  regionAssignments: CrawlerRegionAssignment[]
  /** 规则说明 */
  remark: string
}

/**
 * 获取爬虫线索分配规则配置
 * GET /admin/crm/clue/crawler-assign/config
 */
export function getCrawlerAssignConfig() {
  return request.get<CrawlerAssignConfig>({ url: '/admin/crm/clue/crawler-assign/config' })
}

/**
 * 保存爬虫线索分配规则配置
 * PUT /admin/crm/clue/crawler-assign/config
 */
export function saveCrawlerAssignConfig(data: CrawlerAssignConfig) {
  return request.put({ url: '/admin/crm/clue/crawler-assign/config', data })
}
