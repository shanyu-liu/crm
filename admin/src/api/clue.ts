import request from '@/utils/http'
import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
import type { ClueAttachment } from '@/utils/clueAttachments'
import { isClueConvertLocked } from '@/utils/convertApproval'

/**
 * 线索数据结构
 * 线索为轻量实体：招投标爬虫抓取结果与市场人员手工录入统一接入为线索，
 * 按地域规则自动分配负责人，未命中规则的转入公海池等待认领，同时可由管理员在线索分配中指派。
 */
export interface Clue {
  id: number
  /** 线索业务编号（XS-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  /** 关联客户档案 ID（客户单位；手工录入必填，衍生/历史线索可能为空） */
  customerId: number | null
  /** 历史兼容字段。新录入线索不再填写客户名称。 */
  customerName?: string
  /** 读取时按关联客户档案带出的当前等级 */
  customerGrade?: 'A' | 'B' | 'C' | ''
  /** 客户单位档案名（随客户单位选择带出的冗余字段，供详情/转商机展示，未关联时为空） */
  customerUnitName: string
  /**
   * 客户单位业务编号（KH-年月-流水-校验位），读取时按 customerId 从客户档案实时反查
   *
   * 与 customerUnitName 配套，未关联客户单位时为空串
   */
  customerUnitCode: string
  /** 联系人信息：选填 */
  contactName: string
  contactPhone: string
  contactAddress: string
  attachments?: ClueAttachment[]
  /** 地区（省市级联路径，如 ['江苏省'] 或 ['广东省','广州市']） */
  regionPath: string[]
  /** 线索详情（自定义多行文本） */
  detail: string
  /** 线索来源（系统自动生成：手工录入 / 爬虫平台名称），用户不可填 */
  source: string
  /** 来源类型：1爬虫抓取 2手工录入 3合同到期 4投标未中标 */
  sourceType: number
  /** 溯源实体主键：合同到期线索=合同主键，投标未中标线索=招投标项目主键（手工/爬虫为 null），仅内部跳转用 */
  sourceRefId: number | null
  /** 溯源实体名称：合同名称 / 招投标项目名称，无溯源时为空串，供详情可点击跳转展示 */
  sourceRefName: string
  /**
   * 溯源实体业务编号快照（合同 HT- / 招投标 ZB-），展示取此字段替代裸主键
   * 空值口径与同组 sourceRefName 一致用空串（数字主键 sourceRefId 才用 null）；
   * 下方 convertedOpportunityId/Code 那组则统一用 null，两组各自内部自洽，不要混用
   */
  sourceRefCode: string
  ownerId: number | null
  ownerName: string
  /**
   * 负责人工号（GH-年月-流水-校验位），读取时按 ownerId 从用户档案实时反查
   *
   * 非快照是有意为之：工号生成后不可改，反查恒等于现值；而分配/转移会改 ownerId，
   * 落快照会在改派后静默过期。待分配线索（无负责人）为空串，与 ownerName 空值口径一致
   */
  ownerCode?: string
  /** 负责人当前所属部门名称，按 ownerId 从组织架构实时派生，只读 */
  ownerDeptName?: string
  /** 分配状态：1待分配 2已分配 */
  assignStatus: number
  /** 命中关键词（读取时派生）：爬虫线索按来源平台当前的采集关键词匹配线索详情；非爬虫线索为空数组 */
  hitKeywords?: string[]
  /** 审核状态：1待审核 2有效 3无效（仅爬虫线索有值，手工线索为 null 无需审核） */
  auditStatus: number | null
  /** 无效原因（审核标记无效 / 手动标记无效时自由填写，无效时有值、有效时为空串） */
  invalidReason: string
  /**
   * 有效性状态：1有效 2无效（独立于爬虫审核 auditStatus）
   * 线索列表不支持删除，改为标记无效——无效线索保留在列表并禁用编辑/转商机，可恢复有效
   */
  validStatus: number
  /** 是否已转化为商机 */
  converted: boolean
  /**
   * 转商机审批状态：null 未发起 / 审批中 / 已驳回；审批通过即生成商机，以 converted=true 表示。
   * 审批中锁定编辑、标记无效、分配与重复提交
   */
  convertApprovalStatus: ClueConvertApprovalStatus | null
  /** 派生转化状态：none/pending/rejected/converted，供列表列编排展示 */
  convertStatus?: ClueConvertState
  /** 派生：当前查看人能否提交转商机审批（线索负责人本人或超级管理员） */
  convertSubmittable?: boolean
  /** 派生：详情接口返回，true 表示当前查看人仅凭线索分配查看范围只读查看（不可编辑、跟进、转商机、作废） */
  readOnlyAccess?: boolean
  /** 转化生成的商机 ID（converted 为 true 时有值），内部跳转用，不对外展示 */
  convertedOpportunityId: number | null
  /** 转化生成的商机业务编号快照（SJ-年月-流水-校验位），导出/展示取此字段 */
  convertedOpportunityCode: string | null
  /**
   * 转化生成的商机名称，读取时从商机主表实时派生（非快照）
   * 与同组 Code 的快照口径不同是有意为之：商机业务编号生成后不可改，快照永远等于现值；
   * 而商机名称是可编辑字段（商机详情基本信息，maxLength 100），快照会在商机改名后静默过期，
   * 于是这里每次读取按 convertedOpportunityId 反查现值。空值口径随同组用 null
   */
  convertedOpportunityName: string | null
  creatorId: number | null
  creatorName: string
  /**
   * 创建人工号（GH-年月-流水-校验位），读取时按 creatorId 从用户档案实时反查
   *
   * 系统爬虫/系统等非人员账户 creatorId 为 null，反查得空串，与 creatorName 的兜底口径一致
   */
  creatorCode?: string
  createTime: string
  updateTime: string
  /** 跟进记录中最新一条记录的跟进时间，无记录时为空 */
  recentFollowTime: string | null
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

/** 转化状态筛选值：未转化（含未发起）/ 转商机审批中 / 转商机已驳回 / 已转商机 */
export type ClueConvertState = 'none' | 'pending' | 'rejected' | 'converted'

/** 转化状态筛选下拉选项（标签与 clueConvertStateOf 同口径） */
export const CLUE_CONVERT_STATE_OPTIONS: { label: string; value: ClueConvertState }[] = [
  { label: '未转化', value: 'none' },
  { label: '转商机审批中', value: 'pending' },
  { label: '转商机已驳回', value: 'rejected' },
  { label: '已转商机', value: 'converted' }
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

/** 线索有效性状态枚举映射：1有效 2无效（列表状态列展示，替代删除的作废态） */
export const clueValidStatusMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '有效', tagType: 'success' },
  2: { label: '无效', tagType: 'info' }
}

/** 线索有效性状态筛选下拉选项 */
export const CLUE_VALID_STATUS_OPTIONS = [
  { label: '有效', value: 1 },
  { label: '无效', value: 2 }
]

/** 线索录入字段长度上限（与字段定义 dict/fields/clue.ts 的 validation.maxLength 一致，页面与服务端同口径） */
export { CLUE_FIELD_LIMITS, CLUE_CONTACT_PHONE_PATTERN } from '@/config/clueRules'

/** 跟进方式可选值（跟进弹窗与服务端校验共用） */
export const CLUE_FOLLOW_TYPES = ['电话', '微信', '邮件', '面谈']

/** 跟进内容字数范围（跟进弹窗与服务端校验共用） */
export const CLUE_FOLLOW_CONTENT_RANGE = { min: 10, max: 1000 }

/**
 * 校验地区路径是否符合省市字典：只能是「省」或「省/市」两级，且市必须属于该省
 * @param regionPath 地区路径数组
 * @returns 错误提示，合法返回空串
 */
export function validateRegionPath(regionPath: unknown): string {
  if (!Array.isArray(regionPath) || regionPath.length === 0) return '请选择区域'
  const tip = '区域格式不正确，应为「省/市」或「省」'
  if (regionPath.length > 2) return tip
  const province = CHINA_REGIONS.find((p) => p.value === regionPath[0])
  if (!province) return `${tip}：省份「${regionPath[0]}」不存在`
  if (regionPath.length === 2) {
    const cities = province.children || []
    if (!cities.some((c) => c.value === regionPath[1]))
      return `${tip}：「${regionPath[1]}」不属于${province.value}`
  }
  return ''
}

/** 将地区路径拼为展示文本，无地区返回占位符 */
export function formatClueRegion(regionPath?: string[]): string {
  if (!regionPath || !regionPath.length) return '-'
  return regionPath.join('/')
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 线索列表查询参数 */
export interface ClueListParams {
  /** 线索编号（模糊匹配，大小写不敏感） */
  code?: string
  customerName?: string
  customerUnitName?: string
  contactName?: string
  contactPhone?: string
  contactAddress?: string
  source?: string
  /** 来源类型：1爬虫线索 2手工录入 3合同到期 4投标未中标 */
  sourceType?: number
  assignStatus?: number
  /** 有效性状态：1有效 2无效 */
  validStatus?: number
  ownerId?: number
  /** 负责人多选筛选：命中任一人即匹配；与 ownerId 同时传时取交集 */
  ownerIds?: number[]
  /** 创建人名称（按创建人筛选，含「系统爬虫」「系统」等非人员账户） */
  creatorName?: string
  /** 转化状态（取值见 CLUE_CONVERT_STATE_OPTIONS） */
  convertState?: ClueConvertState
  /** 所在区域省市路径（与省市字典 CHINA_REGIONS 同源；只选省时命中该省全部线索，选到市时精确到市） */
  regionPath?: string[]
  /** 创建时间范围起（YYYY-MM-DD，含当日） */
  startTime?: string
  /** 创建时间范围止（YYYY-MM-DD，含当日全天） */
  endTime?: string
  /** 最近跟进时间范围起止（按跟进记录 createTime 筛选） */
  recentFollowStartTime?: string
  recentFollowEndTime?: string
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
 * @param scope 口径：不传=主列表（已分配线索）；'sea'=公海池（有效无主线索）；
 *   'pending'=线索分配页（含已分配+待分配，排除待审核/审核无效/作废/已转化）
 */
export function getClueCreatorOptions(scope?: 'sea' | 'pending') {
  return request.get<string[]>({ url: '/admin/crm/clue/creator-options', params: { scope } })
}

/**
 * 手工录入线索（客户单位、地区、线索详情必填；来源自动生成为「手工录入」）
 * POST /admin/crm/clue/add
 */
export function addClue(data: {
  customerId: number | null
  customerName?: string
  contactName?: string
  contactPhone?: string
  contactAddress?: string
  customerUnitName?: string
  regionPath: string[]
  detail: string
  attachments?: ClueAttachment[]
  creatorId?: number | null
  creatorName?: string
}) {
  return request.post<Clue>({ url: '/admin/crm/clue/add', data })
}

/** 爬虫服务回传的抓取附件（公告文件或页面截图）。 */
export type CrawlerClueAttachment = ClueAttachment

/**
 * 爬虫抓取线索入库：附件会随线索写入 attachments。
 * POST /admin/crm/clue/crawler/ingest
 */
export function ingestCrawlerClue(data: {
  platformId: number
  customerName: string
  regionPath?: string[]
  detail?: string
  attachments?: CrawlerClueAttachment[]
}) {
  return request.post<Clue>({ url: '/admin/crm/clue/crawler/ingest', data })
}

/**
 * 编辑线索基本信息（客户单位/联系人/地区/线索详情）
 * 不触发自动分配、不改动负责人/来源/审核状态。
 * PUT /admin/crm/clue/update/:id
 * @param id 线索 ID
 * @param data 待更新的基本字段
 */
export function updateClue(
  id: number,
  data: {
    customerId: number | null
    customerName?: string
    contactName?: string
    contactPhone?: string
    contactAddress?: string
    customerUnitName?: string
    regionPath: string[]
    detail: string
    attachments?: ClueAttachment[]
  }
) {
  return request.put<Clue>({ url: `/admin/crm/clue/update/${id}`, data })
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

/** 转商机审批状态（未发起为 null；审批通过即已转化，见 Clue.converted） */
export type ClueConvertApprovalStatus = '审批中' | '已驳回'

/**
 * 转化状态展示：已转商机 / 转商机审批中 / 转商机已驳回，未发起返回 null（列表、详情、导出同口径）
 */
export function clueConvertStateOf(
  clue: Pick<Clue, 'converted' | 'convertApprovalStatus'>
): { label: string; tagType: 'success' | 'warning' | 'danger' } | null {
  // 名称取筛选选项（已按数据字典同步），与筛选下拉同口径；颜色按状态固定
  const labelOf = (value: ClueConvertState) =>
    CLUE_CONVERT_STATE_OPTIONS.find((o) => o.value === value)?.label || ''
  if (clue.converted) return { label: labelOf('converted'), tagType: 'success' }
  if (isClueConvertLocked(clue)) return { label: labelOf('pending'), tagType: 'warning' }
  if (clue.convertApprovalStatus === '已驳回')
    return { label: labelOf('rejected'), tagType: 'danger' }
  return null
}

/**
 * 公海口径：无负责人、审核有效（手工线索无审核状态也算）、未作废、未转化。
 * 前端详情的按钮显隐与 mock 服务端的列表、详情、跟进查看、编辑拦截共用此判定，避免两边口径不一致。
 */
export function isClueInSeaPool(
  clue: Pick<Clue, 'ownerId' | 'auditStatus' | 'validStatus' | 'converted'>
): boolean {
  return (
    !clue.ownerId &&
    clue.auditStatus !== 1 &&
    clue.auditStatus !== 3 &&
    clue.validStatus !== 2 &&
    !clue.converted
  )
}

/**
 * 提交线索转商机审批（审批通过后才生成商机并追溯来源线索，线索标记为已转化）
 * 转商机必须提交完整商机表单；customerId 及其档案名随申请单冻结，审批通过时才回写线索。
 * POST /admin/crm/clue/convert/:id
 * @param id 线索 ID
 * @param data 完整商机字段（至少包含商机表单配置要求的必填项）
 * @returns 新申请单 ID
 */
export function convertClueToOpportunity(id: number, data?: Record<string, any>) {
  return request.post<{ requestId: number }>({ url: `/admin/crm/clue/convert/${id}`, data })
}

/** 爬虫线索审核列表查询参数 */
export interface ClueAuditListParams {
  /** 线索编号（模糊匹配，大小写不敏感） */
  code?: string
  customerName?: string
  customerUnitName?: string
  contactName?: string
  contactPhone?: string
  contactAddress?: string
  /** 命中关键词：精确匹配按来源平台采集关键词派生的命中关键词 */
  keywords?: string
  auditStatus?: number
  /** 所在区域省市路径（[省] 或 [省, 市]），只选省命中全省 */
  regionPath?: string[]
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
 * 爬虫平台配置的全部采集关键词（去重），供「命中关键词」筛选下拉
 * GET /admin/crm/crawler-platform/keyword-options
 */
export function getCrawlerKeywordOptions() {
  return request.get<string[]>({ url: '/admin/crm/crawler-platform/keyword-options' })
}

/**
 * 标记有效（按线索分配规则自动分配，未命中转入公海池）
 * POST /admin/crm/clue-crawler/mark-valid/:id
 */
export function markClueValid(id: number) {
  return request.post({ url: `/admin/crm/clue-crawler/mark-valid/${id}` })
}

/**
 * 标记无效（审核状态改为「无效」）
 * POST /admin/crm/clue-crawler/mark-invalid/:id
 */
export function markClueInvalid(id: number, data: { invalidReason: string }) {
  return request.post({ url: `/admin/crm/clue-crawler/mark-invalid/${id}`, data })
}

/**
 * 批量审核爬虫线索
 * POST /admin/crm/clue-crawler/batch-audit
 */
export function batchClueAudit(
  ids: number[],
  action: 'valid' | 'invalid',
  data?: { invalidReason: string }
) {
  return request.post<ClueBatchResult>({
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
 * 标记线索无效（替代删除的作废操作，需填写作废原因）
 * 无效线索保留在列表并禁用编辑/转商机，可通过 restoreClue 恢复有效。
 * POST /admin/crm/clue/void/:id
 * @param id 线索 ID
 * @param data 作废原因（必填，自由填写）
 */
export function voidClue(id: number, data: { invalidReason: string }) {
  return request.post({ url: `/admin/crm/clue/void/${id}`, data })
}

/**
 * 恢复线索有效（无效线索 → 有效，清空无效原因）
 * POST /admin/crm/clue/restore/:id
 */
export function restoreClue(id: number) {
  return request.post({ url: `/admin/crm/clue/restore/${id}` })
}

/** 待分配线索列表查询参数 */
export interface CluePendingParams {
  /** 线索编号（模糊匹配，大小写不敏感） */
  code?: string
  customerName?: string
  /** 客户单位名称（模糊匹配） */
  customerUnitName?: string
  contactName?: string
  contactPhone?: string
  contactAddress?: string
  source?: string
  /** 来源类型：1爬虫线索 2手工录入 3合同到期 4投标未中标 */
  sourceType?: number
  /** 所在区域省市路径（与省市字典 CHINA_REGIONS 同源；只选省时命中该省全部线索，选到市时精确到市） */
  regionPath?: string[]
  /** 分配状态筛选：1待分配 2已分配（不传则全量） */
  assignStatus?: number
  /** 有效性状态筛选：1有效 2无效 */
  validStatus?: number
  /** 负责人筛选 */
  ownerId?: number
  /** 负责人多选筛选：命中任一人即匹配；与 ownerId 同时传时取交集 */
  ownerIds?: number[]
  /** 创建人名称筛选（含「系统爬虫」「系统」等非人员账户） */
  creatorName?: string
  /** 创建时间范围（起，YYYY-MM-DD） */
  startTime?: string
  /** 创建时间范围（止，YYYY-MM-DD） */
  endTime?: string
  page?: number
  pageSize?: number
}

/**
 * 获取线索分配列表（分页）
 * 显示全量参与分配的线索（含已分配），供管理员统一调整负责人；可按分配状态筛选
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
  return request.post<ClueBatchResult>({
    url: '/admin/crm/clue/batch-assign',
    data: { ids, ownerId, ownerName }
  })
}

/** 批量操作结果：逐条执行，前面成功的不回滚，失败的逐条列出原因 */
export interface ClueBatchResult {
  /** 成功条数 */
  count: number
  /** 失败条数 */
  failCount: number
  /** 失败明细 */
  failures: { id: number; name: string; reason: string }[]
  /** 无需改动而跳过的条数（批量分配：负责人已是所选人员） */
  skipped?: number
}

/**
 * 按线索分配规则推荐负责人（与自动分配同一匹配函数：取最精确的一行、跳过停用人员）
 * 爬虫线索与其余线索统一按线索分配规则；未命中返回 null
 * GET /admin/crm/clue/recommend-owner/:id
 */
export function recommendClueOwner(id: number) {
  return request.get<{ ownerId: number; ownerName: string } | null>({
    url: `/admin/crm/clue/recommend-owner/${id}`
  })
}

/** 线索分配规则：一组地域→人员映射（省/市支持多选，多个地域共用同一组人员） */
export interface ClueRegionAssignment {
  /** 省市路径数组，每条如 ['江苏省'] 或 ['广东省','广州市']，可精确到省或市 */
  regionPaths: string[][]
  /** 这些地域共同对应的市场人员 ID 列表 */
  userIds: number[]
}

/**
 * 线索分配规则配置（手工录入 / 合同到期 / 投标未中标等系统衍生线索，以及审核标记有效的爬虫线索）
 * 线索阶段尚无客户，故只按地域分配，无规则类型切换与客户归属兜底。
 */
export interface ClueAssignConfig {
  /** 是否启用自动分配 */
  enabled: boolean
  /** 按地域：地域→人员映射 */
  regionAssignments: ClueRegionAssignment[]
  /** 规则说明 */
  remark: string
}

/**
 * 获取线索分配规则配置
 * GET /admin/crm/clue/assign-rule/config
 */
export function getClueAssignConfig() {
  return request.get<ClueAssignConfig>({ url: '/admin/crm/clue/assign-rule/config' })
}

/**
 * 保存线索分配规则配置
 * PUT /admin/crm/clue/assign-rule/config
 */
export function saveClueAssignConfig(data: ClueAssignConfig) {
  return request.put({ url: '/admin/crm/clue/assign-rule/config', data })
}
