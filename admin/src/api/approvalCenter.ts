import request from '@/utils/http'

/** 审批中心来源类型：每种对应一个业务审批来源 */
export type ApprovalSourceType =
  | 'customer'
  | 'keyPerson'
  | 'businessUnit'
  | 'clueConvert'
  | 'opportunityCreate'
  | 'opportunityConvert'
  | 'contract'
  | 'contractChange'
  | 'contractArchive'
  | 'contractArchiveVoid'
  | 'contractArchiveRestore'
  | 'biddingInit'
  | 'biddingCost'
  | 'bidDocReview'
  | 'blankDraft'
  | 'biddingFee'
  | 'feeExtension'
  | 'feeOverdue'
  | 'biddingVoid'
  | 'biddingResultSubmit'
  | 'materialAudit'
  | 'materialBorrow'

/** 审批中心视角：待我审批 / 我已审批 / 我发起的 */
export type ApprovalCenterView = 'pending' | 'handled' | 'initiated'

/** 统一审批任务状态 */
export type ApprovalTaskStatus = '待审批' | '已通过' | '已驳回' | '已撤回'

/** 工作台可直接弹出详情抽屉的业务对象类型 */
export type BizTargetType =
  | 'customer'
  | 'contract'
  | 'bidding'
  | 'biddingFee'
  | 'opportunity'
  | 'creditLicense'
  | 'clue'
  | 'visit'
  | 'blankDraft'

/** 业务对象定位：类型 + 主键 */
export interface BizTarget {
  type: BizTargetType
  id: number
  /** 详情抽屉中的业务标签；用于定位招投标项目的关联信息区 */
  tab?: string
}

/** 统一审批任务：各来源审批单归一后的结构 */
export interface ApprovalTask {
  /** 组合主键 `${sourceType}:${sourceId}`，规避各来源 id 号段撞号 */
  key: string
  sourceType: ApprovalSourceType
  sourceId: number | string
  /** 类型中文名（如「合同变更」「标书审核」） */
  typeName: string
  /** 业务对象名称 */
  title: string
  /** 申请人姓名 */
  applicantName: string
  /** 申请人用户 ID（只记了姓名的演示种子为空，按初始档案姓名定位） */
  applicantId?: number | null
  /** 申请部门（按申请人 ID 取各自所在部门，实时派生；无法确定时为空） */
  applicantDeptName?: string
  /** 提交时间 YYYY-MM-DD HH:mm */
  submitTime: string
  /** 当前节点名（已结束为空） */
  currentNode?: string
  status: ApprovalTaskStatus
  /** 当前登录人能否就地处理 */
  handleable: boolean
  /** 业务模块路由（用于工作流导航；审批详情的「查看业务详情」只接受 bizTarget） */
  path?: string
  /** 关联业务对象：工作台据此直接弹出业务详情抽屉；没有业务对象的申请单为空 */
  bizTarget?: BizTarget
  /** 附加说明（如变更摘要、金额），列表副标题展示 */
  summary?: string
  customerId?: number | null
  customerName?: string
  customerGrade?: 'A' | 'B' | 'C' | ''
}

/** 各来源类型计数 */
export interface ApprovalTypeCount {
  sourceType: ApprovalSourceType
  typeName: string
  count: number
}

/** 审批中心列表查询参数 */
export interface ApprovalCenterListParams {
  view: ApprovalCenterView
  sourceType?: ApprovalSourceType
  /** 多类型筛选（逗号分隔，一级分组用）；与 sourceType 同传时以 sourceType 为准 */
  sourceTypes?: string
  keyword?: string
  current?: number
  size?: number
  operatorId?: number
  operatorName?: string
}

/** 审批中心列表返回 */
export interface ApprovalCenterListResult {
  records: ApprovalTask[]
  total: number
  /** 当前视角+关键字下各类型计数（不受 sourceType 筛选影响） */
  typeCounts: ApprovalTypeCount[]
}

/**
 * 发起表单类型：决定审批单详情套用哪张发起表单的版式与字段编排
 * - customer/keyPerson/businessUnit：客户档案 / 关键人 / 经营单元录入表单
 * - contract：合同起拟表单（审批、变更）；contractVoid/contractTerminate：作废 / 终止抽屉；
 *   contractExtend：顺延弹窗
 * - bidding：立项（项目基本信息）；bidDocReview：提交标书审核；biddingVoid：申请作废；
 *   biddingResultSubmit：开标结果提交快照
 * - feeApply：投标费用申请；feeExtension/feeConversion/feeRepay/feeTransfer：延期 / 转化 / 还款 / 结转
 * - blankDraft：无合同报备；material：上传材料；materialBorrow：证照借阅申请
 * - clueConvert：线索转商机（线索详情 + 申请单定格的客户单位）
 */
export type ApprovalFormKind =
  | 'customer'
  | 'keyPerson'
  | 'businessUnit'
  | 'contract'
  | 'contractVoid'
  | 'contractTerminate'
  | 'contractExtend'
  | 'contractArchive'
  | 'bidding'
  | 'biddingCost'
  | 'bidDocReview'
  | 'biddingVoid'
  | 'biddingResultSubmit'
  | 'feeApply'
  | 'feeExtension'
  | 'feeConversion'
  | 'feeRepay'
  | 'feeTransfer'
  | 'feeOverdue'
  | 'blankDraft'
  | 'material'
  | 'materialBorrow'
  | 'clueConvert'
  | 'opportunityCreate'
  | 'opportunityConvert'

/** 发起表单：kind + 提交时的表单数据（字段键与发起表单的编排 dictCode 一致） */
export interface ApprovalApplyForm {
  kind: ApprovalFormKind
  entity: Record<string, any>
}

/** 变更前后对比项 */
export interface ApprovalFormChange {
  label: string
  before: string
  after: string
}

/** 审批记录一步（含提交与各节点处理，按时间先后） */
export interface ApprovalHistoryStep {
  node: string
  /** 未处理为指定审批人，已处理为实际处理人；未知为 '-' */
  operator: string
  /** 提交 / 通过 / 驳回 / 待处理（当前节点） / 撤回 / 未开始（后续节点） */
  result: '提交' | '通过' | '驳回' | '待处理' | '撤回' | '未开始'
  comment?: string
  time?: string | null
}

/**
 * 关联业务信息类型：审批单「申请内容」之外，审批人判断所需的被审对象与上下文
 * - customerBrief：所属客户摘要（关键人 / 经营单元）；opportunityBrief：来源商机摘要（立项）
 * - bidDocMaking：被审标书的制作记录（含标书附件）；bidDocRounds：该标书历次审核轮次
 * - voidDocument / voidMaking / voidResult / voidCompetitor / voidChallenge / voidReview / voidFee：
 *   被申请作废的那条子记录
 * - fee：所属投标费用完整信息（延期 / 转化 / 还款 / 结转）
 * - borrowLicense：被借阅的资质证照（标书材料不设借阅）
 * - bidding：所属招投标项目完整基本信息（与立项表单同编排）
 */
export type ApprovalRelatedKind =
  | 'customerBrief'
  | 'opportunityBrief'
  | 'bidDocMaking'
  | 'bidDocRounds'
  | 'voidDocument'
  | 'voidMaking'
  | 'voidResult'
  | 'voidCompetitor'
  | 'voidChallenge'
  | 'voidReview'
  | 'voidImprovement'
  | 'voidFee'
  | 'fee'
  | 'borrowLicense'
  | 'bidding'

/** 关联业务信息一块：title 为区块标题；entity 为记录（列表类为 { list }）；关联记录已删时 entity 为 null */
export interface ApprovalRelatedInfo {
  kind: ApprovalRelatedKind
  title: string
  entity: Record<string, any> | null
}

/** 审批单详情：当时提交审批的内容 + 审批记录 */
export interface ApprovalCenterDetail {
  task: ApprovalTask
  /** 审批单编号 */
  serialNo?: string
  /** 发起申请时提交的表单（按发起表单原样只读回显）；来源记录已删时为 null */
  form: ApprovalApplyForm | null
  /** 变更类审批的改动明细 */
  changes?: ApprovalFormChange[]
  /** 关联业务信息（按顺序展示在申请内容之后；无关联信息的来源为空数组） */
  related?: ApprovalRelatedInfo[]
  /** 审批记录 */
  history: ApprovalHistoryStep[]
}

/** 审批中心处理参数 */
export interface ApprovalCenterHandleParams {
  sourceType: ApprovalSourceType
  sourceId: number | string
  action: 'approve' | 'reject' | 'withdraw'
  comment?: string
  operatorId?: number
  operatorName?: string
}

/**
 * 获取审批中心列表（汇总全系统审批来源，按视角/类型/关键字筛选并分页）
 * GET /admin/crm/approval-center/list
 */
export function getApprovalCenterList(params: ApprovalCenterListParams) {
  return request.get<ApprovalCenterListResult>({ url: '/admin/crm/approval-center/list', params })
}

/**
 * 获取审批单详情（审批内容 + 审批记录）
 * GET /admin/crm/approval-center/detail
 */
export function getApprovalCenterDetail(params: {
  sourceType: ApprovalSourceType
  sourceId: number | string
  operatorId?: number
}) {
  return request.get<ApprovalCenterDetail>({ url: '/admin/crm/approval-center/detail', params })
}

/**
 * 审批中心就地处理（通过 / 驳回），按来源分发到各业务既有处理逻辑
 * POST /admin/crm/approval-center/handle
 */
export function handleApprovalCenter(data: ApprovalCenterHandleParams) {
  return request.post({ url: '/admin/crm/approval-center/handle', data })
}

/**
 * 申请人主动撤回尚未审批通过的审批单
 * POST /admin/crm/approval-center/handle
 */
export function withdrawApprovalCenter(data: {
  sourceType: ApprovalSourceType
  sourceId: number | string
  operatorId?: number
  operatorName?: string
}) {
  return handleApprovalCenter({ ...data, action: 'withdraw' })
}
