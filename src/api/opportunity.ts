import request from '@/utils/http'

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
  name: string
  customerId: number | null
  customerName: string
  stage: number
  source: number
  ownerId: number | null
  ownerName: string
  // 创建人：新增商机时自动记录当前登录用户
  creatorId: number | null
  creatorName: string
  // 分配状态：1待分配（等待负责人二次分配） 2已分配
  assignStatus: number
  // 招投标立项分配：被指定去创建招投标项目的下属 ID/姓名
  biddingAssigneeId?: number | null
  biddingAssigneeName?: string
  // 招投标立项分配状态：待分配（转招投标后待招投标负责人指定）/ 已分配（已指定下属）/ 已立项（下属已创建招投标项目）
  biddingAssignStatus?: string
  budget: number
  // 项目性质：1新建 2续约 3扩容（历史字段，UI 展示为「项目性质」）
  projectType: number
  // 项目类型（多选）：1支撑型项目 2紧密型项目，决定下方专属字段组是否填写
  businessTypes: number[]
  // 支撑型专属字段（项目类型含 1 时有效）
  supportFields: SupportFields
  // 紧密型专属字段（项目类型含 2 时有效）
  compactFields: CompactFields
  expectedCloseDate: string
  projectCycle: number | null
  staffRequirement: string
  description: string
  nextFollowTime: string | null
  auditStatus: number | null
  invalidReason: number | null
  invalidReasonDesc: string
  crawlerPlatform: string
  crawlerKeywords: string
  costEstimations: CostEstimationFile[]
  createTime: string
  updateTime: string
}

/** Element Plus 标签类型，用于状态色值映射 */
type TagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

/** 商机来源下拉选项：1爬虫抓取 2手动录入 3合同到期生成 */
export const SOURCE_OPTIONS = [
  { label: '爬虫抓取', value: 1 },
  { label: '手动录入', value: 2 },
  { label: '合同到期生成', value: 3 }
]

/** 商机来源枚举映射（value → 文案） */
export const sourceMap: Record<number, string> = {
  1: '爬虫抓取',
  2: '手动录入',
  3: '合同到期生成'
}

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
 * 手动调整状态可选项（排除转招投标 4 系统态与无效 8 独立流程态）
 * 仅允许人工在跟进类与结果类状态间切换
 */
export const STAGE_ADJUST_OPTIONS = [
  { label: '待跟进', value: 1 },
  { label: '跟进中', value: 2 },
  { label: '谈判中', value: 3 },
  { label: '已赢单', value: 5 },
  { label: '已输单', value: 6 },
  { label: '已终止', value: 7 }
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

/** 项目性质枚举映射：1新建 2续约 3扩容（历史 projectType 字段，UI 标签为「项目性质」） */
export const projectTypeMap: Record<number, string> = { 1: '新建', 2: '续约', 3: '扩容' }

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

/** 分配状态枚举映射：1待分配 2已分配 */
export const assignStatusMap: Record<number, { label: string; tagType: TagType }> = {
  1: { label: '待分配', tagType: 'warning' },
  2: { label: '已分配', tagType: 'success' }
}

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
 * 删除商机
 * DELETE /admin/crm/opportunity/delete/:id
 */
export function deleteOpportunity(id: number) {
  return request.del({ url: `/admin/crm/opportunity/delete/${id}` })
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
 * POST /admin/crm/opportunity/adjust-stage/:id
 */
export function adjustOpportunityStage(id: number, data: { stage: number; remark?: string }) {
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
 * 说明：待分配商机为短生命周期数据（分配后即流转、立项后即移出），量级天然有限，故不分页；
 * 若真实业务量增长，后端应改为分页返回 PageData<Opportunity>。
 */
export function getBiddingAssignList(params?: {
  name?: string
  customerName?: string
  /** 分配状态：待分配/已分配 */
  biddingAssignStatus?: string
}) {
  return request.get<Opportunity[]>({
    url: '/admin/crm/opportunity/bidding-assign/list',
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
 * 无效商机池列表
 * GET /admin/crm/opportunity-invalid/list
 */
export function getInvalidList(params?: OpportunityListParams) {
  return request.get<PageData<Opportunity>>({ url: '/admin/crm/opportunity-invalid/list', params })
}

/**
 * 重新标记有效
 * POST /admin/crm/opportunity-invalid/remark-valid/:id
 */
export function remarkValid(id: number) {
  return request.post({ url: `/admin/crm/opportunity-invalid/remark-valid/${id}` })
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

/** 按地域分配：单条地域→人员映射 */
export interface RegionAssignment {
  regionPath: string[] // 省市路径，如 ['广东省'] 或 ['广东省','广州市']，可精确到省或市
  userIds: number[] // 该地域对应的市场人员
}

/**
 * 商机分配规则配置数据结构
 * 每种规则各自独立的人员配置，互不覆盖
 */
export interface AssignConfig {
  enabled: boolean
  ruleType: number // 1轮流 2按地域 3负载均衡 4客户归属
  rotationParticipants: number[] // 轮流分配：有序参与人员
  regionAssignments: RegionAssignment[] // 按地域：地域→人员映射
  loadBalanceParticipants: number[] // 负载均衡：参与人员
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
 * 获取待分配商机列表（分页）
 * 仅返回指派给当前登录人且分配状态为待分配的商机
 * GET /admin/crm/opportunity-assign/pending/list
 * 注意：currentUserId 仅为原型 mock 阶段过渡参数；真实后端须从会话/Token 解析当前用户，
 * 不得信任该客户端传参做权限过滤，否则存在越权枚举他人待分配商机的风险。
 */
export function getPendingAssignList(params?: OpportunityListParams & { currentUserId?: number }) {
  return request.get<PageData<Opportunity>>({
    url: '/admin/crm/opportunity-assign/pending/list',
    params
  })
}

/**
 * 批量分配商机负责人（二次分配），兼容单条
 * POST /admin/crm/opportunity-assign/batch
 */
export function batchAssign(ids: number[], ownerId: number, ownerName: string) {
  return request.post<{ count: number }>({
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
