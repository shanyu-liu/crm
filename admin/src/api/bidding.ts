import request from '@/utils/http'
import type { BidDocAttachment } from './bidDocument'
import type { CostEstimationFile } from './opportunity'
import type { MarketOwnerRef } from '@/utils/biddingOwners'

export type { CostEstimationFile } from './opportunity'

/** 招投标项目数据结构 */
export interface Bidding {
  id: number
  /** 招投标项目业务编号（ZB-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  opportunityId: number | null
  /** 项目成本测算版本；历史商机文件在首次读取时迁入 */
  costEstimations?: CostEstimationFile[]
  name: string
  /** 所属客户 ID（客户档案主键，即甲方；草稿可为空） */
  customerId: number | null
  /** 所属客户名称：读取时按 customerId 实时反查客户档案，不落存储（客户可改名） */
  customerName?: string
  /** 读取时按客户档案带出的当前等级 */
  customerGrade?: 'A' | 'B' | 'C' | ''
  /**
   * 投标单位：招投标项目参与投标的主体（取自投标单位主体配置的 subjectName）
   * 与所属客户是相对的两方——所属客户是甲方，本字段是我方，不可混用
   */
  bidderUnit: string
  createType: string
  /**
   * 创建方式：常规创建 | 快捷创建
   * 常规创建走立项审批，从「待审核」起步；快捷创建跳过立项审批，创建即为「已中标」。
   * 与立项方式 createType（商机转化/独立新建）是两个维度，互不替代
   */
  createMode: string
  /**
   * 标的性质：新标 | 续标
   *
   * 续标指原合同到期后、客户重新走招标程序，我方再次参与竞争。
   * 客户直接续签（不重新招标）走合同侧的续签/顺延，不在招投标模块立项；
   * 此前投过但未中标、如今重新投同一个标算「新标」——手上没有在手业绩，本质是二次获客。
   */
  bidType: string
  budget: number | null
  /** 标的金额(万元)：招标标的的合同额，区别于我方内部口径的项目预算 budget */
  targetAmount: number | null
  bidDeadline: string
  openTime: string | null
  /**
   * 投标结果：已中标/未中标/已流标/已废标，未登记为空。由未作废的开标结果条目派生：
   * 任一条已中标即已中标，否则取主条目的结果状态；已作废条目保留但不计入，全部作废后为空
   */
  bidResult?: string
  /**
   * 项目状态（立项审批）：待提交/已提交/审批中/审批通过/已驳回
   * 只由立项审批流程写入；已提交/审批中锁定项目信息
   */
  approvalStatus: string
  /** 立项日：立项审批通过时间（只读派生）；未通过为空串，存量无申请单的项目取创建时间 */
  initApprovedTime?: string
  /** 是否已作废：作废后归档只读，界面项目状态显示「项目作废」；恢复后立项审批状态原样保留 */
  voided: boolean
  /** 是否已被合并（合并态从状态维度剥离，不占用 status 值） */
  merged: boolean
  /** 中标金额(万元)：开标公示的中标金额 */
  winAmount: number | null
  /**
   * 实际中标金额(万元)：中标后经确认/签约最终落定的金额
   * 与 winAmount 并列而非取代——公示金额与最终落定金额可能因商务谈判、
   * 工程量核减等原因不一致，两者都需留痕
   */
  actualWinAmount: number | null
  /** 我司排名（文本录入，支持「并列第2」等非纯数字表述） */
  winRank: string | null
  /** 我司得分（文本录入，支持「85.5分」等带单位表述） */
  score: string | null
  /** 投标结果说明 */
  resultRemark: string
  /** 主开标结果（最近中标条目，无中标取最近一条；未登记时为 null） */
  openResult?: OpenResult | null
  /** 全部开标结果条目（一项目可登记多条，按中标标段区分；按登记先后排列） */
  openResults?: OpenResult[]
  /** 尚无正式结果条目的最近新增结果申请，用于详情回显与驳回/撤回后重提。 */
  resultSubmitApplications?: Array<{
    id: number
    biddingId: number
    status: '审批中' | '已驳回' | '已撤回'
    snapshot: ResultPayload & { resultStatus: string }
    comment?: string
  }>
  /** 关联招标公告 ID */
  announcementId: number | null
  /** 项目类型，候选值为支撑型/自营型和紧密型的业务类型 */
  projectType: string
  /** 所属地区：省市路径，如 ['江苏省','南京市']，直辖市只有一级，未填为 [] */
  region: string[]
  /** 招标公告发布时间 */
  announceTime: string | null
  /**
   * 市场负责人展示串（服务端读取时派生，只读）：按填写顺序以顿号分隔，
   * 同名人员写成「姓名（工号）」，无编号的历史项照原文。列表列、导出与筛选共用此口径
   */
  marketOwner: string
  /** 市场负责人条目（权威存储）：按填写顺序保存人员编号，无编号的为历史原文 */
  marketOwners?: MarketOwnerRef[]
  /** 废标/流标原因 */
  failReason: string
  /** 关联合同 ID（中标后打通业绩归档） */
  contractId: number | null
  /**
   * 中标合同 ID：签订收入合同时在合同侧选定本项目（contract.biddingId）而反写回来的那份合同
   *
   * 与 contractId 方向相反，不可混用——contractId 由招投标侧手工挑选，
   * 本字段的权威在合同侧，招投标侧只读。仅「已中标」项目派生，其余为 null。
   */
  winContractId?: number | null
  /**
   * 中标合同名称：按 winContractId 实时反查合同档案，无关联为 null
   *
   * 实时派生而非落快照：合同名称是可编辑表单字段，落快照会在合同改名后静默过期
   */
  winContractName?: string | null
  /** 关联收入合同业务编号：多份以「、」分隔，按项目实时反查，无关联为空串 */
  winContractCode?: string
  /**
   * 关联本项目的全部收入合同（一个项目可关联多份；未作废在前、同组 id 升序，首份为项目首份合同）。
   * winContractId 为项目首份合同 id，winContractName 为全部名称「、」拼接
   */
  winContracts?: { id: number; name: string; code: string; status: string }[]
  /** 开标结果作废状态（仅详情接口返回，读取时派生；项目级只汇总审批中，作废通过的条目在条目 voidStatus 上显示「已作废」） */
  resultVoidStatus?: '正常' | '作废审批中'
  /** 开标结果作废申请原因（审批中时有值） */
  resultVoidReason?: string
  /** 仅详情接口返回：当前用户不在项目数据范围内、凭质疑审核人 / 改进措施负责人身份查看，只含基本信息 */
  handlerOnlyAccess?: boolean
  /**
   * 原合同 ID：到期后需重新招标的那份在手合同，续标必填（bidType='续标'）
   *
   * 与 contractId 方向相反，不可混用——contractId 是本次投标中标后产出的合同（业绩归档），
   * 本字段是本次立项的理由来源（上一轮的在手业绩）。措辞与合同侧续签/顺延的「原合同」一致。
   */
  originalContractId?: number | null
  /**
   * 原合同名称：与 originalContractId 成对，供列表/详情/导出直接展示
   *
   * 落快照而非实时反查：合同名称可编辑，反查会在改名后静默过期。
   * 原合同立项后被作废时快照仍在，续标这个历史事实不被追溯性抹掉。
   */
  originalContractName?: string | null
  /**
   * 原合同业务编号（HT-年月-流水-校验位），读取时按 originalContractId 反查派生
   *
   * 非快照是有意为之：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，反查恒等于现值
   */
  originalContractCode?: string
  /**
   * 原合同到期日快照（YYYY-MM-DD），用于续标断档时间窗校验
   *
   * 落快照而非反查：合同侧续签/顺延会改 expiryDate，反查会让「立项当时的断档判断」被事后改写
   */
  originalContractExpiryDate?: string | null
  /** 所属行业线：读取时按所属客户实时反查客户档案的行业线，只读不可手填；无客户为空串 */
  industryLine: string
  /** 关联招标信息（手填招标公告标题/链接等文本，系统暂无独立招标公告库） */
  announcementInfo: string
  /** 项目附件（可多个，原型阶段仅记录文件名与大小） */
  attachments?: BidDocAttachment[]
  ownerId: number
  ownerName: string
  /** 投标负责人工号（GH-年月-流水-校验位），读取时按 ownerId 从用户档案实时反查，与 ownerName 成对 */
  ownerCode?: string
  /** 投标负责人所在部门名称，读取时按 ownerId 从用户档案实时反查 */
  ownerDeptName?: string
  /** 首位交付负责人 ID，兼容旧项目 */
  deliveryOwnerId?: number | null
  /** 交付负责人 ID 列表（系统用户，选填） */
  deliveryOwnerIds?: number[]
  /** 交付负责人姓名，顺序与 ID 列表一致，多个姓名以顿号分隔 */
  deliveryOwnerName?: string
  createTime: string
  updateTime: string
}

/** 招标文件 */
export interface BiddingDocument {
  id: number
  biddingId: number
  docType: string
  fileName: string
  fileSize: number
  description: string
  uploadTime: string
  /** 上传人姓名 */
  uploader?: string
  /** 上传时填写的投标截止时间快照 */
  bidDeadline?: string | null
  /** 上传时填写的公告发布时间快照 */
  announceTime?: string | null
  /** 作废状态（读取时按作废申请派生） */
  voidStatus?: VoidStatus
  /** 作废原因（审批中/已作废时有值） */
  voidReason?: string
}

/** 竞对信息 */
export interface Competitor {
  id: number
  biddingId: number
  company: string
  creatorName: string
  createTime: string
  quote: number | null
  score: number | null
  rank: number | null
  isWin: boolean
  remark: string
  /** 作废状态（读取时按作废申请派生） */
  voidStatus?: VoidStatus
  /** 作废原因（审批中/已作废时有值） */
  voidReason?: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 招投标列表查询参数 */
export interface BiddingListParams {
  /** 项目编号（模糊匹配，大小写不敏感） */
  code?: string
  name?: string
  /** 所属客户名称（甲方，按客户现名模糊匹配） */
  /** 读取时按关联客户档案带出的当前等级 */
  customerGrade?: 'A' | 'B' | 'C' | ''
  customerName?: string
  /** 投标单位（投标单位主体名称，模糊匹配） */
  bidderUnit?: string
  /** 投标负责人的人员档案编号（精确匹配，不按姓名匹配） */
  ownerId?: number | string
  /** 交付负责人的人员档案编号（精确匹配，多名交付负责人中任一命中即可） */
  deliveryOwnerId?: number | string
  /** 市场负责人的人员档案编号（精确匹配，多名市场负责人中任一命中即可） */
  marketOwnerId?: number | string
  /** 作废分区：true 只返回已作废项目，缺省只返回未作废项目 */
  voided?: boolean
  /** 投标结果（四种结果之一） */
  bidResult?: string
  /** 项目状态（立项审批五值之一） */
  approvalStatus?: string
  createType?: string
  /** 创建方式（常规创建/快捷创建） */
  createMode?: string
  /** 标的性质（新标/续标） */
  bidType?: string
  /** 投标截止时间起（YYYY-MM-DD） */
  bidDeadlineStart?: string
  /** 投标截止时间止（YYYY-MM-DD） */
  bidDeadlineEnd?: string
  page?: number
  pageSize?: number
}

/**
 * 获取招投标项目列表（分页）
 * GET /admin/crm/bidding/list
 */
export function getBiddingList(params?: BiddingListParams) {
  return request.get<PageData<Bidding>>({ url: '/admin/crm/bidding/list', params })
}

/**
 * 作废招投标项目：立项审批状态与投标结果原样保留；已驳回、立项审批在途的项目不可作废
 * POST /admin/crm/bidding/void/:id
 */
export function voidBidding(id: number) {
  return request.post({ url: `/admin/crm/bidding/void/${id}` })
}

/**
 * 恢复作废项目：取消作废标记，立项审批状态与投标结果原样保留
 * POST /admin/crm/bidding/restore/:id
 */
export function restoreBidding(id: number) {
  return request.post({ url: `/admin/crm/bidding/restore/${id}` })
}

/**
 * 获取招投标项目详情
 * GET /admin/crm/bidding/detail/:id
 */
export function getBiddingDetail(id: number) {
  return request.get<Bidding>({ url: `/admin/crm/bidding/detail/${id}` })
}

/** 获取招投标项目的成本测算版本历史 */
export function getBiddingCostEstimations(id: number) {
  return request.get<CostEstimationFile[]>({ url: `/admin/crm/bidding/cost-estimation/${id}` })
}

/** 上传项目成本测算文件，按现有最大版本号生成新版本 */
export function uploadBiddingCostEstimation(
  id: number,
  data: { fileName: string; fileSize: number; remark?: string }
) {
  return request.post<CostEstimationFile>({
    url: `/admin/crm/bidding/cost-estimation/${id}`,
    data
  })
}

/**
 * 新增招投标项目
 * POST /admin/crm/bidding/add
 */
export function addBidding(
  data: Partial<Bidding> & {
    /** draft=保存草稿（项目状态待提交）；submit=保存并提交立项审批；quick=快捷创建（跳过审批，直接已中标） */
    submitMode?: 'draft' | 'submit' | 'quick'
  }
) {
  return request.post({ url: '/admin/crm/bidding/add', data })
}

/**
 * 更新招投标项目
 * PUT /admin/crm/bidding/update
 */
export function updateBidding(data: Partial<Bidding> & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/update', data })
}

/**
 * 获取招标文件列表
 * GET /admin/crm/bidding/document/list/:id
 */
export function getDocumentList(biddingId: number) {
  return request.get<BiddingDocument[]>({ url: `/admin/crm/bidding/document/list/${biddingId}` })
}

/** 上传招标文件。 */
export function uploadDocument(data: {
  biddingId: number
  docType: string
  fileName: string
  fileSize: number
  description?: string
  /** 投标截止时间：随招标文件填写并回写项目（任何状态下都可修改） */
  bidDeadline?: string
  /** 公告发布时间：随招标文件填写并回写项目（开标时间只在基本信息里完善，不随上传） */
  announceTime?: string | null
}) {
  return request.post<{ document: BiddingDocument }>({
    url: '/admin/crm/bidding/document/upload',
    data
  })
}

/** 作废对象：招标文件 / 标书制作 / 开标结果（targetId 为项目 id）/ 竞对 / 质疑 / 复盘 / 费用 */
type VoidTargetBase = 'document' | 'making' | 'result' | 'competitor'
export type VoidTargetType = VoidTargetBase | 'challenge' | 'review' | 'improvement' | 'fee'

/** 子记录作废状态（读取时按作废申请派生） */
export type VoidStatus = '正常' | '作废审批中' | '已作废'

/**
 * 发起作废申请（招投标子记录统一作废审批，不提供删除）
 * POST /admin/crm/bidding/void/apply
 */
export function applyVoid(data: { targetType: VoidTargetType; targetId: number; reason: string }) {
  return request.post({ url: '/admin/crm/bidding/void/apply', data })
}

// 作废审批不在前端单独调用：由审批人在工作台审批中心处理（统一审批接口 → 适配层 approveVoidMock）

/** 开标结果公示附件（原型阶段仅记录文件名与大小） */
export interface OpenResultAttachment {
  /** 文件名 */
  name: string
  /** 文件大小(KB) */
  size: number
}

/** 开标结果模块完整信息（独立于项目基础信息的开标登记明细；开标时间取项目本身，不在此） */
export interface OpenResult {
  /** 结果条目 ID（作废、编辑按此定位） */
  id: number
  /** 所属招投标项目 ID */
  biddingId: number
  /** 中标标段（自由填写，区分同一项目的多条结果） */
  winSection: string
  /** 我司排名（文本录入，支持「并列第2」等表述） */
  winRank: string | null
  /** 作废状态（详情读取时派生：正常 / 作废审批中 / 已作废；已作废条目保留只读，不计入投标结果） */
  voidStatus?: string
  /** 作废申请原因（作废审批中时有值） */
  voidReason?: string
  /** 最近一次结果提交审批状态；审批中时锁定此条结果的编辑与作废。 */
  resultSubmitStatus?: '审批中' | '已通过' | '已驳回' | '已撤回'
  /** 最近一次提交审批意见。 */
  resultSubmitReason?: string
  /** 最近一次被驳回或撤回的提交快照，供修改后重新提交时回填。 */
  resultSubmitSnapshot?: ResultPayload & { resultStatus: string }
  /** 项目开始时间（中标方将执行的项目周期起点） */
  projectStartTime: string | null
  /** 项目结束时间（中标方将执行的项目周期终点，未中标线索按此判定生成窗口） */
  projectEndTime: string | null
  /** 我司投标报价(万元) */
  ourQuote: number | null
  /** 我司最终得分（文本录入，支持「85.5分」等带单位表述） */
  score: string | null
  /** 中标单位 */
  winnerUnit: string
  /** 中标金额(万元)：开标公示的中标金额 */
  winAmount: number | null
  /** 实际中标金额(万元)：中标后经确认/签约最终落定的金额，与 winAmount 并列留痕 */
  actualWinAmount: number | null
  /** 开标结果状态（与项目 status 对齐：已中标/已废标/已流标） */
  resultStatus: string
  /** 废标/未中标原因 */
  failReason: string
  /** 公示链接/附件——自定义填写的链接或说明文本，可填多条（与 publishAttachments 独立，可同时有值） */
  publishLinks: string[]
  /** 公示链接/附件——上传的附件，可传多个（与 publishLinks 独立，未上传为空数组） */
  publishAttachments: OpenResultAttachment[]
  /** 开标一览表附件，可传多个；中标、未中标必填（快捷创建的项目不校验，可为空） */
  openSummaryAttachments: OpenResultAttachment[]
  /** 附件：开标相关的其他材料，可传多个，选填（未上传为空数组） */
  resultAttachments: OpenResultAttachment[]
  /** 录入时间 */
  recordTime: string | null
  /** 创建人 */
  creatorName: string
  /** 最后更新时间 */
  updateTime: string | null
  /** 备注 */
  remark: string
}

/** 投标结果登记/编辑入参 */
export interface ResultPayload {
  /** 编辑的结果条目 ID；不传为新增一条结果 */
  resultId?: number
  result: number
  /** 中标标段（自由填写） */
  winSection?: string
  /** 数值字段传 null 表示清空，undefined 表示本次未提交（沿用旧值） */
  winAmount?: number | null
  /** 实际中标金额(万元)：仅中标时有意义，选填（签约前可能尚未落定） */
  actualWinAmount?: number | null
  winRank?: string
  score?: string
  /** 结果说明 */
  resultRemark?: string
  /** 开标结果模块明细字段 */
  projectStartTime?: string
  projectEndTime?: string
  ourQuote?: number | null
  winnerUnit?: string
  /** 公示链接/附件——自定义填写值（多条）；传空数组表示清空 */
  publishLinks?: string[]
  /** 公示链接/附件——附件值（多个）；传空数组表示清空 */
  publishAttachments?: OpenResultAttachment[]
  /** 开标一览表附件（多个）；中标、未中标必填 */
  openSummaryAttachments?: OpenResultAttachment[]
  /** 附件（多个，选填）；传空数组表示清空 */
  resultAttachments?: OpenResultAttachment[]
  remark?: string
}

/**
 * 登记/编辑投标结果（同一接口，带 resultId 为编辑该条，不带为新增一条）
 * POST /admin/crm/bidding/result/register/:id
 */
export function registerResult(id: number, data: ResultPayload) {
  return request.post({ url: `/admin/crm/bidding/result/register/${id}`, data })
}

/**
 * 获取竞对列表
 * GET /admin/crm/bidding/competitor/list/:id
 */
export function getCompetitorList(biddingId: number) {
  return request.get<Competitor[]>({ url: `/admin/crm/bidding/competitor/list/${biddingId}` })
}

/**
 * 添加竞对信息
 * POST /admin/crm/bidding/competitor/add
 */
export function addCompetitor(data: Partial<Competitor> & { biddingId: number }) {
  return request.post({ url: '/admin/crm/bidding/competitor/add', data })
}
