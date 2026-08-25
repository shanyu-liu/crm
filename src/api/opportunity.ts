import request from '@/utils/http'

/**
 * 爬虫抓取附件数据结构
 * 招标公告随附的文件（招标文件、公告正文附件等），抓取时一并存入系统，
 * 原网站后续删除公告或附件不影响系统内查看
 */
export interface CrawlerAttachment {
  id: number
  /** 文件名（含扩展名） */
  fileName: string
  /** 文件大小，单位 KB */
  fileSize: number
  /** 存入系统的时间（即抓取归档时间） */
  archiveTime: string
  /** 原始下载地址（留存溯源用，可能已失效） */
  sourceUrl: string
}

/** 成本测算文件版本数据结构 */
export interface CostEstimationFile {
  id: number
  version: number // 版本号，从 1 递增
  fileName: string
  fileSize: number // 单位 KB
  remark: string
  uploader: string
  uploadTime: string
}

/** 支撑型项目专属字段（人力资源服务类），仅商机项目类型含「支撑型」时填写 */
export interface SupportFields {
  laborServiceTypes: number[] // 人力资源服务类型（多选）
  servicePostTypes: number[] // 服务岗位类型（多选）
  staffScale: number | null // 需求人员总规模
  arrivalPeriod: string // 人员到岗周期要求
  serviceContractPeriod: string // 服务合同周期
  socialSecurityReq: string // 社保公积金缴纳要求
  salaryStandard: string // 薪酬福利标准
  salaryStandardFile: string // 薪酬福利标准附件（原型仅记文件名）
  staffMgmtReq: string // 人员管理要求
  staffMgmtFile: string // 人员管理要求附件（原型仅记文件名）
  serviceLocations: string[][] // 项目服务地点（省市级联多选，到市）
  stationedStaffCount: string // 要求驻点服务人数
}

/** 紧密型项目专属字段（工程分包类），仅商机项目类型含「紧密型」时填写 */
export interface CompactFields {
  subcontractTypes: number[] // 工程分包类型（多选）
  projectLocations: string[][] // 项目地点（省市级联多选，到市）
  totalDuration: string // 项目总工期
  engineeringListFile: string // 核心工程量清单附件（原型仅记文件名）
  qualityStandard: string // 工程质量验收标准
  qualityStandardFile: string // 工程质量验收标准附件（原型仅记文件名）
  economicResponsibility: number | null // 经济责任承担：1甲方 2我方
}

/** 商机数据结构 */
export interface Opportunity {
  id: number
  /** 商机业务编号（SJ-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  name: string
  customerId: number | null
  customerName: string
  // 联系人姓名
  contactName: string
  // 联系人电话
  contactPhone: string
  // 联系地址
  contactAddress: string
  // 业务区域（基础信息分类，独立于自动分配用的省市级联地点）
  businessRegion: string
  // 商机所属行业线（按客户行业线枚举映射）
  industryLine: string
  // 关联招标公示（招投标公告链接）
  relatedTenderUrl: string
  // 商机来源：1客户转介绍 3线下展会 4其他（5线索转化为系统生成，仅展示映射）
  stage: number
  source: number
  // 线索等级：A/B/C 三级，手动标记
  leadLevel: string
  // 线索获取日期（记录商机初始获取时间）
  leadObtainDate: string
  ownerId: number | null
  ownerName: string
  // 商机分配部门（关联组织架构，划分到区域最终到人）
  deptId: number | null
  deptName: string
  // 创建人：新增商机时自动记录当前登录用户
  creatorId: number | null
  creatorName: string
  // 分配状态：1待分配（等待负责人二次分配） 2已分配
  assignStatus: number
  // 是否被人工手动指派过：为 true 时自动分配不再覆盖其负责人
  manualAssigned?: boolean
  // 招投标立项分配：被指定去创建招投标项目的下属 ID/姓名
  biddingAssigneeId?: number | null
  biddingAssigneeName?: string
  // 招投标立项分配状态：待分配（转招投标后待招投标负责人指定）/ 已分配（已指定下属）/ 已立项（下属已创建招投标项目）
  biddingAssignStatus?: string
  // 转化出的招投标项目 ID：立项（创建招投标项目）后回写，供商机↔招投标项目关联跳转，未立项为 null
  biddingId?: number | null
  // 转化出的招投标项目名称：与 biddingId 成对回写，供立项分配/待立项列表展示「立项名称」文本，未立项为 null
  biddingName?: string | null
  budget: number
  // 项目类型（多选）：1支撑型项目 2紧密型项目，决定下方专属字段组是否填写
  businessTypes: number[]
  // 支撑型专属字段（项目类型含 1 时有效）
  supportFields: SupportFields
  // 紧密型专属字段（项目类型含 2 时有效）
  compactFields: CompactFields
  nextFollowTime: string | null
  auditStatus: number | null
  invalidReason: number | null
  invalidReasonDesc: string
  // 作废前的商机阶段（stage 置 8 无效时留存，恢复时还原到此阶段；未作废过为 null）
  preVoidStage?: number | null
  // 来源线索 ID（source=5线索转化时有值，用于追溯由哪个线索转化而来）
  sourceClueId?: number | null
  // 来源线索客户名称（转化时冗余留存，供商机详情直接展示，无需回查线索）
  sourceClueName?: string
  // 溯源实体类型：随线索转化带出，3合同到期(关联合同) 4投标未中标(关联招投标项目)，其余来源为 null
  sourceRefType?: number | null
  /** 溯源实体主键：合同到期=合同主键，投标未中标=招投标项目主键，仅内部跳转用 */
  sourceRefId?: number | null
  /** 溯源实体名称：合同名称 / 招投标项目名称，转化时冗余留存供详情可点击展示 */
  sourceRefName?: string
  /** 溯源实体业务编号快照（合同 HT- / 招投标 ZB-），展示取此字段替代裸主键 */
  sourceRefCode?: string
  crawlerPlatform: string
  crawlerKeywords: string
  // 爬取来源公告的原始 URL（溯源用，原网站删除后仍留存记录）
  crawlerSourceUrl?: string
  // 招标公告在原网站的发布时间
  crawlerPublishTime?: string
  // 抓取时留存的招标公告正文快照（原网站删除后仍可查看）
  crawlerRawContent?: string
  // 抓取一并归档的相关附件（存入系统，不依赖原网站）
  crawlerAttachments?: CrawlerAttachment[]
  costEstimations: CostEstimationFile[]
  createTime: string
  updateTime: string
}

/** Element Plus 标签类型，用于状态色值映射 */
type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

/**
 * 商机来源下拉选项（供录入表单选择）：1客户转介绍 3线下展会 4其他
 * 注意：5线索转化为系统生成来源，不在录入表单可选项内，仅用于展示映射
 */
export const SOURCE_OPTIONS = [
  { label: '客户转介绍', value: 1 },
  { label: '线下展会', value: 3 },
  { label: '其他', value: 4 }
]

/** 商机来源枚举映射（value → 文案）：5线索转化为线索模块转化而来的商机 */
export const sourceMap: Record<number, string> = {
  1: '客户转介绍',
  3: '线下展会',
  4: '其他',
  5: '线索转化'
}

/**
 * 商机来源筛选下拉选项（含 5线索转化）
 * 供商机列表/公海池等筛选使用；录入表单仍用 SOURCE_OPTIONS（不含线索转化，因其为系统生成来源）
 */
export const SOURCE_FILTER_OPTIONS = [...SOURCE_OPTIONS, { label: '线索转化', value: 5 }]

/** 线索等级下拉选项：A级高价值 / B级中价值 / C级低价值，手动标记 */
export const LEAD_LEVEL_OPTIONS = [
  { label: 'A 级（高价值）', value: 'A' },
  { label: 'B 级（中价值）', value: 'B' },
  { label: 'C 级（低价值）', value: 'C' }
]

/** 线索等级标签映射（value → 色值），供列表/详情展示 */
export const leadLevelTagMap: Record<string, { label: string; tagType: TagType }> = {
  A: { label: 'A 级', tagType: 'danger' },
  B: { label: 'B 级', tagType: 'warning' },
  C: { label: 'C 级', tagType: 'info' }
}

/** 商机所属行业线选项（按客户行业线枚举映射，保持两模块口径一致） */
export const OPPO_INDUSTRY_LINE_OPTIONS = [
  '联通',
  '电信',
  '移动',
  '铁塔',
  '邮政',
  '金融保险',
  '交通运输',
  '中小聚类',
  '商贸流通',
  '能源石化'
]

/** 商机阶段下拉选项（不含无效态，供列表筛选使用） */
export const STAGE_OPTIONS = [
  { label: '待跟进', value: 1 },
  { label: '跟进中', value: 2 },
  { label: '谈判中', value: 3 },
  { label: '转招投标', value: 4 },
  { label: '已赢单', value: 5 },
  { label: '已输单', value: 6 },
  { label: '已终止', value: 7 }
]

/**
 * 手动调整状态可选项（排除转招投标 4 系统态）
 * 允许人工在跟进类、结果类状态间切换，并可置为无效(8)替代删除；置无效需填无效原因
 */
export const STAGE_ADJUST_OPTIONS = [
  { label: '待跟进', value: 1 },
  { label: '跟进中', value: 2 },
  { label: '谈判中', value: 3 },
  { label: '已赢单', value: 5 },
  { label: '已输单', value: 6 },
  { label: '已终止', value: 7 },
  { label: '无效', value: 8 }
]

/** 商机阶段标签映射（含无效态，展示用超集） */
export const stageTagMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '待跟进', tagType: 'warning' },
  2: { label: '跟进中', tagType: 'primary' },
  3: { label: '谈判中', tagType: 'primary' },
  4: { label: '转招投标', tagType: 'success' },
  5: { label: '已赢单', tagType: 'success' },
  6: { label: '已输单', tagType: 'danger' },
  7: { label: '已终止', tagType: 'info' },
  8: { label: '无效', tagType: 'info' }
}

/** 项目类型下拉选项（多选）：1支撑型项目 2紧密型项目 */
export const BUSINESS_TYPE_OPTIONS = [
  { label: '支撑型项目', value: 1 },
  { label: '紧密型项目', value: 2 }
]

/** 项目类型枚举映射（value → 文案） */
export const businessTypeMap: Record<number, string> = { 1: '支撑型项目', 2: '紧密型项目' }

/** 支撑型 - 人力资源服务类型下拉选项（多选） */
export const LABOR_SERVICE_OPTIONS = [
  { label: '劳务派遣', value: 1 },
  { label: '岗位外包', value: 2 },
  { label: '人事代理', value: 3 },
  { label: '招聘服务', value: 4 },
  { label: '薪酬代发', value: 5 },
  { label: '其他', value: 6 }
]

/** 支撑型 - 服务岗位类型下拉选项（多选） */
export const SERVICE_POST_OPTIONS = [
  { label: '客服岗', value: 1 },
  { label: '技术岗', value: 2 },
  { label: '行政岗', value: 3 },
  { label: '销售岗', value: 4 },
  { label: '会计岗', value: 5 },
  { label: '装维人员', value: 6 },
  { label: '其他支撑岗', value: 7 }
]

/** 紧密型 - 工程分包类型下拉选项（多选） */
export const SUBCONTRACT_OPTIONS = [
  { label: '劳务分包', value: 1 },
  { label: '专业分包', value: 2 },
  { label: '总承包', value: 3 }
]

/** 紧密型 - 经济责任承担下拉选项（单选） */
export const ECONOMIC_RESP_OPTIONS = [
  { label: '甲方', value: 1 },
  { label: '我方', value: 2 }
]

/** 支撑型专属字段默认值（新增表单初始化 / 编辑态老数据兜底） */
export function createSupportFields(): SupportFields {
  return {
    laborServiceTypes: [],
    servicePostTypes: [],
    staffScale: null,
    arrivalPeriod: '',
    serviceContractPeriod: '',
    socialSecurityReq: '',
    salaryStandard: '',
    salaryStandardFile: '',
    staffMgmtReq: '',
    staffMgmtFile: '',
    serviceLocations: [],
    stationedStaffCount: ''
  }
}

/** 紧密型专属字段默认值（新增表单初始化 / 编辑态老数据兜底） */
export function createCompactFields(): CompactFields {
  return {
    subcontractTypes: [],
    projectLocations: [],
    totalDuration: '',
    engineeringListFile: '',
    qualityStandard: '',
    qualityStandardFile: '',
    economicResponsibility: null
  }
}

/** 按 value 数组转多选文案，供只读展示 */
export function mapMultiLabels(options: { label: string; value: number }[], values?: number[]) {
  if (!values || !values.length) return '-'
  return options
    .filter((o) => values.includes(o.value))
    .map((o) => o.label)
    .join('、')
}

/**
 * 合并商机地域为展示文本（支撑型服务地点 + 紧密型项目地点）
 * 每个地点为省市路径，拼为「省/市」，多个地点用「、」连接，无地点返回「-」
 */
export function formatRegionsText(opp: Partial<Opportunity>): string {
  const service = opp?.supportFields?.serviceLocations || []
  const project = opp?.compactFields?.projectLocations || []
  const paths = [...service, ...project].filter((p) => Array.isArray(p) && p.length > 0)
  if (!paths.length) return '-'
  const seen = new Set<string>()
  const texts: string[] = []
  for (const path of paths) {
    const key = path.join('/')
    if (!seen.has(key)) {
      seen.add(key)
      texts.push(key)
    }
  }
  return texts.join('、')
}

/** 分配状态枚举映射：1待分配 2已分配 */
export const assignStatusMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '待分配', tagType: 'warning' },
  2: { label: '已分配', tagType: 'success' }
}

/** 分配状态筛选下拉选项 */
export const ASSIGN_STATUS_OPTIONS = [
  { label: '待分配', value: 1 },
  { label: '已分配', value: 2 }
]

/** 爬虫商机审核状态枚举映射：1待审核 2有效 3无效 */
export const auditStatusMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '待审核', tagType: 'warning' },
  2: { label: '有效', tagType: 'success' },
  3: { label: '无效', tagType: 'info' }
}

/** 爬虫商机审核状态筛选下拉选项 */
export const AUDIT_STATUS_OPTIONS = [
  { label: '待审核', value: 1 },
  { label: '有效', value: 2 },
  { label: '无效', value: 3 }
]

/** 无效原因下拉选项：1重复商机 2非目标行业 3预算不符 4信息不全 5已结束 */
export const INVALID_REASON_OPTIONS = [
  { label: '重复商机', value: 1 },
  { label: '非目标行业', value: 2 },
  { label: '预算不符', value: 3 },
  { label: '信息不全', value: 4 },
  { label: '已结束', value: 5 }
]

/** 无效原因枚举映射（value → 文案） */
export const invalidReasonMap: Record<number, string> = {
  1: '重复商机',
  2: '非目标行业',
  3: '预算不符',
  4: '信息不全',
  5: '已结束'
}

/** 跟进记录数据结构 */
export interface FollowRecord {
  id: number
  opportunityId: number
  followType: string
  content: string
  stage: number
  nextPlan: string
  nextFollowTime: string | null
  operator: string
  createTime: string
}

/** 商机列表查询参数 */
export interface OpportunityListParams {
  name?: string
  customerName?: string
  stage?: number
  source?: number
  leadLevel?: string
  ownerId?: number
  creatorId?: number
  auditStatus?: number
  invalidReason?: number
  assignStatus?: number
  keywords?: string
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取商机列表（分页）
 * GET /admin/crm/opportunity/list
 */
export function getOpportunityList(params?: OpportunityListParams) {
  return request.get<PageData<Opportunity>>({ url: '/admin/crm/opportunity/list', params })
}

/**
 * 获取作废商机列表（分页，仅 stage=8 无效商机）
 * 主列表已过滤无效商机，此接口专供列表页「已作废」Tab 承载。
 * GET /admin/crm/opportunity/void-list
 */
export function getVoidOpportunityList(params?: OpportunityListParams) {
  return request.get<PageData<Opportunity>>({ url: '/admin/crm/opportunity/void-list', params })
}

/**
 * 恢复作废商机（stage=8 → 还原作废前状态，清空无效原因）
 * POST /admin/crm/opportunity/restore/:id
 * @param id 商机 ID
 */
export function restoreOpportunity(id: number) {
  return request.post({ url: `/admin/crm/opportunity/restore/${id}` })
}

/**
 * 获取商机详情
 * GET /admin/crm/opportunity/detail/:id
 */
export function getOpportunityDetail(id: number) {
  return request.get<Opportunity>({ url: `/admin/crm/opportunity/detail/${id}` })
}

/**
 * 新增商机
 * POST /admin/crm/opportunity/add
 */
export function addOpportunity(data: Partial<Opportunity>) {
  return request.post({ url: '/admin/crm/opportunity/add', data })
}

/**
 * 更新商机
 * PUT /admin/crm/opportunity/update
 */
export function updateOpportunity(data: Partial<Opportunity> & { id: number }) {
  return request.put({ url: '/admin/crm/opportunity/update', data })
}

/**
 * 获取商机跟进记录
 * GET /admin/crm/opportunity/follow/list/:id
 */
export function getFollowList(opportunityId: number) {
  return request.get<FollowRecord[]>({ url: `/admin/crm/opportunity/follow/list/${opportunityId}` })
}

/**
 * 添加跟进记录
 * POST /admin/crm/opportunity/follow/add
 */
export function addFollow(data: Partial<FollowRecord> & { opportunityId: number }) {
  return request.post({ url: '/admin/crm/opportunity/follow/add', data })
}

/**
 * 上传成本测算文件（新增一个版本，已有文件时即为更新/重新测算）
 * POST /admin/crm/opportunity/cost-estimation/:id
 */
export function uploadCostEstimation(
  id: number,
  data: { fileName: string; fileSize: number; remark?: string }
) {
  return request.post<CostEstimationFile>({
    url: `/admin/crm/opportunity/cost-estimation/${id}`,
    data
  })
}

/**
 * 手动调整商机状态
 * 置为无效(stage=8)时须传 invalidReason（无效原因），可选 invalidReasonDesc（原因说明）。
 * POST /admin/crm/opportunity/adjust-stage/:id
 */
export function adjustOpportunityStage(
  id: number,
  data: { stage: number; remark?: string; invalidReason?: number; invalidReasonDesc?: string }
) {
  return request.post({ url: `/admin/crm/opportunity/adjust-stage/${id}`, data })
}

/**
 * 商机转招投标
 * POST /admin/crm/opportunity/convert-to-bidding/:id
 */
export function convertToBidding(id: number) {
  return request.post({
    url: `/admin/crm/opportunity/convert-to-bidding/${id}`
  })
}

/** 招投标立项分配历史记录 */
export interface BiddingAssignRecord {
  id: number
  opportunityId: number
  assigneeId: number
  assigneeName: string
  /** 分配说明 */
  remark: string
  /** 操作人 */
  operator: string
  createTime: string
}

/**
 * 获取招投标立项分配列表（已转招投标、待/已指定立项负责人的商机）
 * GET /admin/crm/opportunity/bidding-assign/list
 * 说明：含「待分配/已分配/已立项」三态——已立项行保留在列表，供招投标负责人查看下属立项结果（立项名称+链接）；
 * 待分配商机为短生命周期数据，量级天然有限，故不分页；若真实业务量增长，后端应改为分页返回 PageData<Opportunity>。
 */
export function getBiddingAssignList(params?: {
  name?: string
  customerName?: string
  /** 分配状态：待分配/已分配/已立项 */
  biddingAssignStatus?: string
}) {
  return request.get<Opportunity[]>({
    url: '/admin/crm/opportunity/bidding-assign/list',
    params
  })
}

/**
 * 获取招投标待立项列表（招投标专员专属工作台：分配给本人、待创建或已创建项目的立项任务）
 * GET /admin/crm/opportunity/bidding-pending-init/list
 * 说明：与立项分配页数据同源（Opportunity），但过滤维度不同——本接口含「已分配 + 已立项」两态且按当前登录立项负责人过滤，
 * 供专员查看本人立项任务全景；真实后端应从会话/Token 解析当前登录人 ID，不信任前端传入的 assigneeId，防越权查看他人任务。
 */
export function getBiddingPendingInitList(params?: {
  name?: string
  customerName?: string
  /** 立项状态：已分配（待创建项目）/已立项（已创建项目），不传返回两态全部 */
  biddingAssignStatus?: string
  /** 立项负责人 ID（仅返回归属本人的任务） */
  assigneeId?: number
}) {
  return request.get<Opportunity[]>({
    url: '/admin/crm/opportunity/bidding-pending-init/list',
    params
  })
}

/**
 * 指定/改派立项负责人（记录分配历史，生成下属立项待办）
 * POST /admin/crm/opportunity/bidding-assign/assign
 */
export function assignBiddingOwner(data: {
  opportunityId: number
  assigneeId: number
  assigneeName: string
  remark?: string
}) {
  return request.post({ url: '/admin/crm/opportunity/bidding-assign/assign', data })
}

/**
 * 获取某商机的立项分配历史
 * GET /admin/crm/opportunity/bidding-assign/history/:id
 */
export function getBiddingAssignHistory(opportunityId: number) {
  return request.get<BiddingAssignRecord[]>({
    url: `/admin/crm/opportunity/bidding-assign/history/${opportunityId}`
  })
}

/**
 * 爬虫待审核商机列表
 * GET /admin/crm/opportunity-crawler/list
 */
export function getCrawlerAuditList(params?: OpportunityListParams) {
  return request.get<PageData<Opportunity>>({ url: '/admin/crm/opportunity-crawler/list', params })
}

/**
 * 标记有效
 * POST /admin/crm/opportunity-crawler/mark-valid/:id
 */
export function markValid(id: number) {
  return request.post({ url: `/admin/crm/opportunity-crawler/mark-valid/${id}` })
}

/**
 * 标记无效
 * POST /admin/crm/opportunity-crawler/mark-invalid/:id
 */
export function markInvalid(
  id: number,
  data: { invalidReason: number; invalidReasonDesc?: string }
) {
  return request.post({ url: `/admin/crm/opportunity-crawler/mark-invalid/${id}`, data })
}

/**
 * 批量审核
 * POST /admin/crm/opportunity-crawler/batch-audit
 */
export function batchAudit(
  ids: number[],
  action: 'valid' | 'invalid',
  data?: { invalidReason: number; invalidReasonDesc?: string }
) {
  return request.post<{ count: number }>({
    url: '/admin/crm/opportunity-crawler/batch-audit',
    data: { ids, action, ...data }
  })
}

/**
 * 重新标记有效（无效商机 → 公海池）
 * POST /admin/crm/opportunity-crawler/remark-valid/:id
 */
export function remarkValid(id: number) {
  return request.post({ url: `/admin/crm/opportunity-crawler/remark-valid/${id}` })
}

/**
 * 公海池列表
 * GET /admin/crm/opportunity-sea/list
 */
export function getSeaPoolList(params?: OpportunityListParams) {
  return request.get<PageData<Opportunity>>({ url: '/admin/crm/opportunity-sea/list', params })
}

/**
 * 认领公海商机
 * POST /admin/crm/opportunity-sea/claim/:id
 */
export function claimOpportunity(id: number) {
  return request.post({ url: `/admin/crm/opportunity-sea/claim/${id}` })
}

/** 按地域分配：一组地域→人员映射（省/市支持多选，多个地域共用同一组人员） */
export interface RegionAssignment {
  regionPaths: string[][] // 省市路径数组，每条如 ['广东省'] 或 ['广东省','广州市']，可精确到省或市
  userIds: number[] // 这些地域共同对应的市场人员
}

/**
 * 商机分配规则配置数据结构
 * 每种规则各自独立的人员配置，互不覆盖
 */
export interface AssignConfig {
  enabled: boolean
  ruleType: number // 2按地域 4客户归属
  regionAssignments: RegionAssignment[] // 按地域：地域→人员映射
  ownershipFallback: number[] // 客户归属：无归属时的兜底人员
  remark: string
}

/** 冲突涉及的单条重复商机明细 */
export interface ConflictOpportunity {
  opportunityId: number
  opportunityName: string
  ownerId: number | null
  ownerName: string
  // 是否为主商机（保留项，其余作废合并到它）
  isPrimary: boolean
}

/**
 * 认领冲突记录
 * 场景：多条独立商机跟进后发现是同一个商机，需合并并指定唯一对接人。
 */
export interface AssignConflict {
  id: number
  /** 冲突业务编号（RC-年月-流水-校验位），列表与导出展示取此字段替代裸主键 */
  code: string
  // 主商机（裁决后保留的商机）ID 与名称
  primaryOpportunityId: number
  primaryOpportunityName: string
  // 冲突涉及的全部重复商机明细
  opportunities: ConflictOpportunity[]
  // 涉及的认领人（各商机负责人）汇总展示串
  claimants: string
  conflictTime: string
  status: number
}

/**
 * 获取商机分配规则配置
 * GET /admin/crm/opportunity-assign/config
 */
export function getAssignConfig() {
  return request.get<AssignConfig>({ url: '/admin/crm/opportunity-assign/config' })
}

/**
 * 保存商机分配规则配置
 * PUT /admin/crm/opportunity-assign/config
 */
export function saveAssignConfig(data: AssignConfig) {
  return request.put({ url: '/admin/crm/opportunity-assign/config', data })
}

/** 商机分配列表查询参数 */
export interface PendingAssignListParams {
  name?: string
  customerName?: string
  /** 商机状态筛选（stage 枚举） */
  stage?: number
  /** 商机来源筛选（source 枚举） */
  source?: number
  /** 线索等级筛选（A/B/C） */
  leadLevel?: string
  /** 项目类型筛选（单值，命中 businessTypes 数组即匹配） */
  businessType?: number
  /** 负责人筛选 */
  ownerId?: number
  creatorId?: number
  /** 分配状态筛选：1待分配 2已分配（不传则全量） */
  assignStatus?: number
  /** 创建时间范围（起，YYYY-MM-DD） */
  startTime?: string
  /** 创建时间范围（止，YYYY-MM-DD） */
  endTime?: string
  page?: number
  pageSize?: number
}

/**
 * 获取商机分配列表（分页）
 * 显示全量参与分配的商机（含已分配），供管理员统一调整负责人；可按分配状态筛选
 * GET /admin/crm/opportunity-assign/pending
 */
export function getPendingAssignList(params?: PendingAssignListParams) {
  return request.get<PageData<Opportunity>>({
    url: '/admin/crm/opportunity-assign/pending',
    params
  })
}

/**
 * 手动分配商机负责人
 * POST /admin/crm/opportunity-assign/manual
 */
export function manualAssign(id: number, ownerId: number, ownerName: string) {
  return request.post({
    url: '/admin/crm/opportunity-assign/manual',
    data: { id, ownerId, ownerName }
  })
}

/**
 * 批量分配待分配商机负责人
 * 将多条待分配商机一次性指派给同一负责人
 * POST /admin/crm/opportunity-assign/batch
 * @param ids 待分配商机 ID 数组
 * @param ownerId 负责人 ID
 * @param ownerName 负责人姓名
 */
export function batchAssign(ids: number[], ownerId: number, ownerName: string) {
  return request.post({
    url: '/admin/crm/opportunity-assign/batch',
    data: { ids, ownerId, ownerName }
  })
}

/**
 * 获取分配冲突列表
 * GET /admin/crm/opportunity-assign/conflict/list
 */
export function getAssignConflictList() {
  return request.get<AssignConflict[]>({ url: '/admin/crm/opportunity-assign/conflict/list' })
}

/**
 * 手动添加认领冲突（选择多条疑似重复商机 + 指定主商机）
 * POST /admin/crm/opportunity-assign/conflict/add
 * @param data.opportunityIds 冲突涉及的全部重复商机 ID（至少 2 条）
 * @param data.primaryOpportunityId 主商机 ID，必须属于 opportunityIds
 */
export function addAssignConflict(data: {
  opportunityIds: number[]
  primaryOpportunityId: number
}) {
  return request.post({ url: '/admin/crm/opportunity-assign/conflict/add', data })
}

/**
 * 裁决分配冲突
 * POST /admin/crm/opportunity-assign/conflict/resolve
 */
export function resolveConflict(id: number, ownerId: number, ownerName: string) {
  return request.post({
    url: '/admin/crm/opportunity-assign/conflict/resolve',
    data: { id, ownerId, ownerName }
  })
}
