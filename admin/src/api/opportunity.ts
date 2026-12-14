import { businessStageTagColors } from '@/utils/businessStatusTag'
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
  /** 成本测算迁至招投标后，每个文件版本独立审批 */
  approvalStatus?: '审批中' | '审批通过' | '已驳回'
  approvalRequestId?: number
  currentNode?: string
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
  /** 读取时按关联客户档案带出的当前等级 */
  customerGrade?: 'A' | 'B' | 'C' | ''
  attachments?: { name: string; size: number }[]
  /** 商机补充说明 */
  detail?: string
  /**
   * 客户业务编号（KH-年月-流水-校验位），读取时按 customerId 从客户档案实时反查
   * 编号生成后不可改，反查结果恒等于现值；客户档案已删时为空串
   */
  customerCode: string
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
  /** 转招投标审批派生状态：审批中 / 已驳回 / 已撤回；审批通过后 stage=4 */
  convertApprovalStatus?: '审批中' | '已驳回' | '已撤回' | null
  /** 列表展示用转化状态：未发起 / 审批中 / 已驳回 / 已撤回 / 已转招投标 */
  convertStatus?: 'none' | 'pending' | 'rejected' | 'withdrawn' | 'converted'
  source: number
  // 商机等级：A/B/C 三级，手动标记
  leadLevel: string
  // 线索获取日期（记录商机初始获取时间）
  leadObtainDate: string
  ownerId: number | null
  ownerName: string
  /**
   * 负责人工号（GH-年月-流水-校验位），读取时按 ownerId 从用户档案实时反查
   *
   * 非快照是有意为之：工号由 (前缀,id,createTime) 纯函数派生且生成后不可改，反查恒等于现值。
   * 公海池商机（无负责人）或用户已删时为空串，与 ownerName 空值口径一致
   */
  ownerCode?: string
  /** 负责人当前所属部门名称，按 ownerId 从组织架构实时派生，只读 */
  ownerDeptName?: string
  // 商机分配部门（关联组织架构，划分到区域最终到人）
  deptId: number | null
  deptName: string
  // 创建人：新增商机时自动记录当前登录用户
  creatorId: number | null
  creatorName: string
  /** 创建人工号（GH-），读取时按 creatorId 实时反查，与 creatorName 成对 */
  creatorCode?: string
  // 分配状态：1待分配（等待负责人二次分配） 2已分配
  assignStatus: number
  /** 作废那一刻的负责人 ID，恢复时据此决定归还还是按规则分配（D58）；未作废或已恢复为 null */
  voidOwnerId?: number | null
  /**
   * 计时重置时间：认领、手动/批量分配、调整负责人、恢复归还、按规则分到人时写入（D51、D54、D57），
   * 超时释放取它与最近跟进时间中较晚的为起点；退回公海时清空
   */
  claimTime?: string | null
  // 招投标立项分配：被指定去创建招投标项目的下属 ID/姓名
  biddingAssigneeId?: number | null
  biddingAssigneeName?: string
  /** 投标负责人工号（GH-），读取时按 biddingAssigneeId 实时反查，与 biddingAssigneeName 成对 */
  biddingAssigneeCode?: string
  /** 详情接口派生：当前登录人仅凭投标负责人身份可查看（不在商机负责人数据范围内），只读 */
  readOnlyAccess?: boolean
  // 招投标立项分配状态：待分配（转招投标后待招投标中心人员指定投标负责人）/ 已分配（已指定投标负责人）/ 已立项（投标负责人已创建招投标项目）
  biddingAssignStatus?: string
  /** 转化时间：转招投标审批通过的时刻，指定/改派/立项不改它；未转招投标为 null */
  biddingConvertTime?: string | null
  // 转化出的招投标项目 ID：立项（创建招投标项目）后回写，供商机↔招投标项目关联跳转，未立项为 null
  biddingId?: number | null
  // 转化出的招投标项目名称：与 biddingId 成对回写，供立项分配/待立项列表展示「立项名称」文本，未立项为 null
  biddingName?: string | null
  /** 转化出的招投标项目业务编号（ZB-年月-流水-校验位），按 biddingId 实时反查，未立项为空串 */
  biddingCode?: string
  budget: number
  // 项目类型（多选）：1支撑型项目 2紧密型项目，决定下方专属字段组是否填写
  businessTypes: number[]
  // 支撑型专属字段（项目类型含 1 时有效）
  supportFields: SupportFields
  // 紧密型专属字段（项目类型含 2 时有效）
  compactFields: CompactFields
  nextFollowTime: string | null
  auditStatus: number | null

  voidReason: string
  // 作废前的商机阶段（stage 置 8 作废时留存，恢复时还原到此阶段；未作废过为 null）
  preVoidStage?: number | null
  // 来源线索 ID（source=5线索转化时有值，用于追溯由哪个线索转化而来）
  sourceClueId?: number | null
  // 来源线索客户名称（转化时冗余留存，供商机详情直接展示，无需回查线索）
  sourceClueName?: string
  /** 来源线索业务编号（XS-年月-流水-校验位），按 sourceClueId 实时反查，非线索转化来源为空串 */
  sourceClueCode?: string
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
  costEstimations: CostEstimationFile[]

  createTime: string
  updateTime: string
  /** 跟进记录中最新一条记录的跟进时间，无记录时为空 */
  recentFollowTime: string | null
}

/** 判重命中的现有商机摘要 */
export interface OpportunityDuplicateMatch {
  id: number
  code: string
  name: string
  ownerName: string
  deptName: string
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

export const convertStatusMap: Record<string, string> = {
  none: '未发起',
  pending: '审批中',
  rejected: '已驳回',
  withdrawn: '已撤回',
  converted: '已转招投标'
}

/**
 * 商机来源筛选下拉选项（含 5线索转化）
 * 供商机列表/公海池等筛选使用；录入表单仍用 SOURCE_OPTIONS（不含线索转化，因其为系统生成来源）
 */
export const SOURCE_FILTER_OPTIONS = [...SOURCE_OPTIONS, { label: '线索转化', value: 5 }]

/** 商机等级下拉选项：A级高价值 / B级中价值 / C级低价值，手动标记 */
export const LEAD_LEVEL_OPTIONS = [
  { label: 'A 级（高价值）', value: 'A' },
  { label: 'B 级（中价值）', value: 'B' },
  { label: 'C 级（低价值）', value: 'C' }
]

/** 商机等级标签映射（value → 色值），供列表/详情展示 */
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

/** 商机阶段下拉选项（不含作废态，供列表筛选使用） */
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
 * 允许人工在跟进类、结果类状态间切换；作废(8)只供单独的「作废」入口使用（调整状态里不提供），置作废需填作废原因
 */
export const STAGE_ADJUST_OPTIONS = [
  { label: '待跟进', value: 1 },
  { label: '跟进中', value: 2 },
  { label: '谈判中', value: 3 },
  { label: '已赢单', value: 5 },
  { label: '已输单', value: 6 },
  { label: '已终止', value: 7 },
  { label: '作废', value: 8 }
]

/** 商机阶段标签映射（含作废态，展示用超集；每个状态使用独立色值） */
export const stageTagMap: Record<number, { label: string; tagType: TagType; color: string }> = {
  1: { label: '待跟进', tagType: 'warning', color: businessStageTagColors.A },
  2: { label: '跟进中', tagType: 'primary', color: businessStageTagColors.B },
  3: { label: '谈判中', tagType: 'primary', color: businessStageTagColors.C },
  4: { label: '转招投标', tagType: 'success', color: businessStageTagColors.D },
  5: { label: '已赢单', tagType: 'success', color: businessStageTagColors.E },
  6: { label: '已输单', tagType: 'danger', color: businessStageTagColors.F },
  7: { label: '已终止', tagType: 'info', color: businessStageTagColors.G },
  8: { label: '作废', tagType: 'info', color: businessStageTagColors.H }
}

/** 项目类型下拉选项（多选）：1支撑型/自营型 2紧密型 */
export const BUSINESS_TYPE_OPTIONS = [
  { label: '支撑型/自营型', value: 1 },
  { label: '紧密型', value: 2 }
]

/** 项目类型枚举映射（value → 文案） */
export const businessTypeMap: Record<number, string> = { 1: '支撑型/自营型', 2: '紧密型' }

/** 支撑型 - 人力资源服务类型下拉选项（多选） */
export const LABOR_SERVICE_OPTIONS = [
  { label: '服务外包（支撑型）', value: 1 },
  { label: '服务外包（全风险）', value: 2 },
  { label: '服务外包（灵活用工）', value: 3 },
  { label: '服务外包（岗位外包）', value: 4 },
  { label: '服务外包（业务外包）', value: 5 },
  { label: '派遣服务（人事派遣）', value: 6 },
  { label: '现代服务（人事服务）', value: 7 },
  { label: '进销类业务', value: 8 }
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
  { label: '业务分包（划小模式）', value: 1 },
  { label: '业务分包（分包模式）', value: 2 },
  { label: '硬转服（结算）', value: 3 }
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
  /** 商机编号（模糊匹配，大小写不敏感） */
  code?: string
  name?: string
  customerName?: string
  /** 所在区域省市路径（按业务区域 businessRegion 匹配，与省市字典 CHINA_REGIONS 同源；只选省时命中该省全部商机，选到市时精确到市） */
  regionPath?: string[]
  stage?: number
  source?: number
  leadLevel?: string
  ownerId?: number
  /** 负责人多选筛选：命中任一人即匹配；与 ownerId 同时传时取交集 */
  ownerIds?: number[]
  creatorId?: number
  auditStatus?: number
  assignStatus?: number
  /** 转化状态：none/pending/rejected/withdrawn/converted */
  convertStatus?: string
  keywords?: string
  startTime?: string
  endTime?: string
  /** 最近跟进时间范围起止（按跟进记录 createTime 筛选） */
  recentFollowStartTime?: string
  recentFollowEndTime?: string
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
 * 获取作废商机列表（分页，仅 stage=8 作废商机）
 * 主列表已过滤作废商机，此接口专供列表页「已作废」Tab 承载。
 * GET /admin/crm/opportunity/void-list
 */
export function getVoidOpportunityList(params?: OpportunityListParams) {
  return request.get<PageData<Opportunity>>({ url: '/admin/crm/opportunity/void-list', params })
}

/**
 * 恢复作废商机（stage=8 → 还原作废前状态，清空作废原因）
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

/** 按客户单位与联系人姓名查询有效重复商机 */
export function checkOpportunityDuplicate(data: {
  customerId: number | null
  contactName: string
}) {
  return request.get<OpportunityDuplicateMatch[]>({
    url: '/admin/crm/opportunity/check-duplicate',
    params: data
  })
}

/** 提交重复商机创建审批；审批通过后才生成商机 */
export function submitOpportunityDuplicateApproval(
  data: Partial<Opportunity>,
  duplicateMatches: OpportunityDuplicateMatch[]
) {
  return request.post({
    url: '/admin/crm/opportunity/duplicate-approval',
    data: { opportunityFields: data, duplicateMatches }
  })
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
 * 手动调整商机状态
 * 置为作废(stage=8)时须传 voidReason（作废原因，自由填写）。
 * POST /admin/crm/opportunity/adjust-stage/:id
 */
export function adjustOpportunityStage(
  id: number,
  data: { stage: number; remark?: string; voidReason?: string }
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
 * 获取招投标立项分配列表（已转招投标、待/已指定投标负责人的商机）
 * GET /admin/crm/opportunity/bidding-assign/list
 * 说明：含「待分配/已分配/已立项」三态——已立项行保留在列表，供商机负责人查看下属立项结果（立项名称+链接）；
 * 分页返回，需要全量（如导出）时用 fetchAllPages 循环翻页
 */
export function getBiddingAssignList(params?: {
  /** 商机编号（模糊匹配，大小写不敏感） */
  code?: string
  name?: string
  customerName?: string
  /** 分配状态：待分配/已分配/已立项 */
  biddingAssignStatus?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<Opportunity>>({
    url: '/admin/crm/opportunity/bidding-assign/list',
    params
  })
}

/**
 * 获取招投标待立项列表（招投标专员专属工作台：分配给本人、待创建或已创建项目的立项任务）
 * GET /admin/crm/opportunity/bidding-pending-init/list
 * 说明：与立项分配页数据同源（Opportunity），但过滤维度不同——本接口含「已分配 + 已立项」两态且按当前登录投标负责人过滤，
 * 供专员查看本人立项任务全景；当前登录人由服务端从会话取，不接受前端传入，防越权查看他人任务。
 */
export function getBiddingPendingInitList(params?: {
  /** 商机编号（模糊匹配，大小写不敏感） */
  code?: string
  name?: string
  customerName?: string
  /** 立项状态：已分配（待创建项目）/已立项（已创建项目），不传返回两态全部 */
  biddingAssignStatus?: string
  page?: number
  pageSize?: number
}) {
  // 分页返回，需要全量（如导出）时用 fetchAllPages 循环翻页
  return request.get<PageData<Opportunity>>({
    url: '/admin/crm/opportunity/bidding-pending-init/list',
    params
  })
}

/**
 * 指定/改派投标负责人（记录分配历史，生成下属立项待办）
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
 * 批量指定/改派投标负责人（逐条记录分配历史并生成立项待办；含已立项商机时整批拒绝）
 * POST /admin/crm/opportunity/bidding-assign/batch-assign
 */
export function batchAssignBiddingOwner(data: {
  opportunityIds: number[]
  assigneeId: number
  assigneeName: string
  remark?: string
}) {
  return request.post<number>({
    url: '/admin/crm/opportunity/bidding-assign/batch-assign',
    data
  })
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

/** 商机分配列表查询参数 */
export interface PendingAssignListParams {
  /** 商机编号（模糊匹配，大小写不敏感） */
  code?: string
  name?: string
  customerName?: string
  /** 所在区域省市路径（按业务区域 businessRegion 匹配，与省市字典 CHINA_REGIONS 同源；只选省时命中该省全部商机，选到市时精确到市） */
  regionPath?: string[]
  /** 商机状态筛选（stage 枚举） */
  stage?: number
  /** 商机来源筛选（source 枚举） */
  source?: number
  /** 商机等级筛选（A/B/C） */
  leadLevel?: string
  /** 项目类型筛选（单值，命中 businessTypes 数组即匹配） */
  businessType?: number
  /** 负责人筛选 */
  ownerId?: number
  /** 负责人多选筛选：命中任一人即匹配；与 ownerId 同时传时取交集 */
  ownerIds?: number[]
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

/** 批量分配结果：逐条执行，前面成功的不回滚，失败的逐条列出原因 */
export interface OpportunityBatchAssignResult {
  /** 成功条数 */
  count: number
  /** 失败条数 */
  failCount: number
  /** 失败明细 */
  failures: { id: number; name: string; reason: string }[]
  /** 负责人已是所选人员而跳过的条数，不算失败 */
  skipped?: number
}

/**
 * 批量分配商机负责人（与线索批量分配同口径）
 * 将多条商机一次性指派给同一负责人；负责人已是所选人员的跳过，不可分配的逐条报出原因
 * POST /admin/crm/opportunity-assign/batch
 * @param ids 商机 ID 数组
 * @param ownerId 负责人 ID
 * @param ownerName 负责人姓名（服务端按编号取档案姓名，此参数仅兼容保留）
 * @returns 成功条数、失败明细与跳过条数
 */
export function batchAssign(ids: number[], ownerId: number, ownerName: string) {
  return request.post<OpportunityBatchAssignResult>({
    url: '/admin/crm/opportunity-assign/batch',
    data: { ids, ownerId, ownerName }
  })
}
