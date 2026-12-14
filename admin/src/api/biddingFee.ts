import request from '@/utils/http'

/** 投标费用记录 */
export interface BiddingFee {
  id: number
  /** 作废状态（读取时按作废申请派生；费用不提供删除，统一作废审批） */
  voidStatus?: '正常' | '作废审批中' | '已作废'
  /** 作废原因（审批中/已作废时有值） */
  voidReason?: string
  /** 费用业务编号（FY-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  biddingId: number
  biddingName: string
  /**
   * 关联招投标项目业务编号（ZB-年月-流水-校验位），读取时按 biddingId 实时反查
   *
   * 非快照是有意为之：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，反查恒等于现值。
   * 项目已删时为空串，与 biddingName 空值口径一致
   */
  biddingCode: string
  contractId: number | null
  contractName: string
  /** 关联合同业务编号（HT-年月-流水-校验位），读取时按 contractId 实时反查，未关联合同时为空串 */
  contractCode: string
  /** 项目类别（如：投标项目） */
  projectCategory: string
  /** 投标负责人部门：读取时按关联项目的投标负责人实时反查（项目已删时回退保存时的值） */
  businessSegment: string
  /** 业务类型：业务分包（紧密型）/服务外包（支撑型） */
  businessType: string
  /** 行业线（选择关联项目时带出项目行业线，可改） */
  industryLine: string
  /** 费用类型：招标文件费/投标保证金/招标代理费/履约保证金 */
  feeType: string
  /** 申请金额（含税，元）：由账号清单金额汇总，保存时服务端重算，不接受直接录入 */
  amount: number
  /** 申请部门 ID */
  applyDeptId: number | null
  /** 申请部门名称，读取时按 applyDeptId 从部门档案实时反查 */
  applyDeptName: string
  /** 出款单位：保存时取关联项目的投标单位（我方签约主体） */
  payerUnit: string
  /** 出款时间（只能选当日及以后） */
  payoutDate: string | null
  /** 承诺提供发票时间（仅招标代理费；当日及以后，提交后给发起人生成提醒待办） */
  promisedInvoiceDate: string | null
  /** 预计回款时间（投标保证金/履约保证金申请必填，当日及以后；延期审批通过后更新为新日期） */
  expectedRefundDate: string | null
  /** 收款账户：读取时由账号清单的帐户名拼接（顿号分隔） */
  payeeAccount: string
  /** 账号清单（帐户/总行/开户行/银行账号/金额/收款对象），金额合计即申请金额 */
  accounts: FeeAccount[]
  /** 备注 */
  remark: string
  /** 附件（原型阶段仅记录文件名与大小 KB） */
  attachments: { name: string; size: number }[]
  /** 费用申请状态：未提交/已提交/审批中/审批通过（系统维护，流转规则待定） */
  applyStatus: string
  /** 出款状态：业务单填写中/业务单审核中/财务出款中/出款成功（系统维护，流转规则待定） */
  payoutStatus: string
  /** 审核通过时间（审批通过后有值） */
  approveTime: string | null
  /** 提交时间（提交进入审批时写入，审批记录「提交申请」节点用） */
  submitTime?: string | null
  /** 转费用类型 */
  transferFeeType: string
  /** 已转金额（含税，元） */
  transferredAmount: number
  /** 最后结转时间 */
  lastTransferTime: string | null
  /** 还款金额（元） */
  repaidAmount: number
  /** 最后还款时间 */
  lastRepayTime: string | null
  /** 未确认金额（含流程中，元） */
  unconfirmedAmount: number
  /** 确认流程中金额（元） */
  confirmingAmount: number
  /** 缴纳日期 */
  payDate: string | null
  /** 原到期日期（保证金类） */
  originalDueDate: string | null
  /** 当前到期日期（延期后更新） */
  currentDueDate: string | null
  /** 费用状态：已缴纳/履约中/已申请延期/已回款/已核销/已逾期 */
  status: string
  /** 回款日期 */
  refundDate: string | null
  /** 回款金额（元） */
  refundAmount: number | null
  /** 回款凭证文件名 */
  refundVoucher: string
  /** 申请人 */
  applicant: string
  /** 申请人的人员档案编号（种子按唯一姓名回填，同名多人或查无此人为 null） */
  applicantId?: number | null
  createTime: string
  /** 最后更新时间 */
  updateTime: string
  /** 关联项目投标结果（读取时按 biddingId 实时反查）：转化规则按是否中标启用 */
  biddingResult?: string
  /** 由费用转化生成时的源费用 ID（源费用转招标代理费/履约保证金审批通过后生成） */
  sourceFeeId?: number | null
  /** 生成本费用的转化单 ID（转化拆出的费用随该转化单审批） */
  convertId?: number | null
  /** 详情派生：源费用编号 / 类型（仅转化拆出的费用有值） */
  sourceFeeCode?: string
  sourceFeeType?: string
  /** 列表/详情派生：从本费用拆出的费用 */
  splitFees?: FeeSplitItem[]
  /** 列表/详情派生：拆分类型（FEE_SPLIT_TYPES） */
  splitType?: string
  /** 列表/详情派生：关联费用（拆出的费用指回源费用，源费用列出拆出的费用） */
  relatedFees?: { id: number; code: string }[]
  /** 关联费用ID 文本（「、」拼接，导出用） */
  relatedFeeCodes?: string
  /** 列表/详情派生：超期天数（保证金类预计回款时间已过且未还清；0 = 未超期） */
  overdueDays?: number
  /** 列表/详情派生：有超期反馈在财务审批中 */
  overdueFeedbackPending?: boolean
  /** 列表/详情派生：超期反馈条数 */
  overdueFeedbackCount?: number
  /** 列表/详情派生：当前查看人能否提交超期反馈（费用申请人本人或超级管理员） */
  overdueFeedbackSubmittable?: boolean
  /** 列表/详情派生：下次跟进提醒时间（最近一条通过的反馈，未超期为空） */
  overdueNextRemindTime?: string
}

/** 收款账号（费用申请账号清单的基础六列；原属已下线的往来付款模块，现归投标费用） */
export interface PaymentAccount {
  /** 帐户（收款户名） */
  accountName: string
  /** 总行 */
  bankName: string
  /** 开户行 */
  branchName: string
  /** 银行账号 */
  accountNo: string
  /** 金额（元） */
  amount: number
  /** 收款对象 */
  payeeType: string
}

/** 费用申请账号清单行：收款账号 + 是否基本户 / 打款备注 */
export type FeeAccount = PaymentAccount & {
  /** 是否基本户：是 / 否，默认「是」 */
  isBasicAccount: string
  /** 打款备注 */
  payRemark: string
}

/** 新建账号行：是否基本户默认「是」 */
export function emptyFeeAccount(): FeeAccount {
  return {
    accountName: '',
    bankName: '',
    branchName: '',
    accountNo: '',
    amount: 0,
    payeeType: '',
    isBasicAccount: '是',
    payRemark: ''
  }
}

/** 费用申请保存入参：submit=true 提交（校验必填，进入审批），false 保存为未提交草稿 */
export type FeeSaveData = Partial<BiddingFee> & { submit?: boolean }

export const FEE_EXTENSION_CC_ROLES = [
  { key: 'delivery', label: '交付' },
  { key: 'market', label: '市场' }
] as const

export type FeeExtensionCcRecipients = Record<
  (typeof FEE_EXTENSION_CC_ROLES)[number]['key'],
  number[]
>

/** 费用延期申请 */
export interface FeeExtension {
  id: number
  feeId: number
  /** 申请时的预计回款日期 */
  oldDueDate?: string
  /** 申请延期后到期日期 */
  newDueDate: string
  /** 延期原因 */
  reason: string
  /** 关联合同 ID（履约保证金回款时间变更：须关联合同，或写明无法关联原因并附附件） */
  contractId?: number | null
  /** 关联合同名称 */
  contractName?: string
  /** 无法关联合同的原因 */
  noContractReason?: string
  /** 无法关联合同的附件 */
  attachments?: { name: string; size: number }[]
  /** 履约保证金延期通过后，按申请单上的人员名单抄送 */
  ccRecipients?: FeeExtensionCcRecipients
  /** 申请状态：待审核/已通过/已驳回/已撤回（D29） */
  status: string
  reviewer: string
  reviewTime: string | null
  reviewComment: string
  applicant: string
  /** 申请人的人员档案编号（种子按唯一姓名回填，同名多人或查无此人为 null） */
  applicantId?: number | null
  applyTime: string
}

/** 费用类型选项 */
export const FEE_TYPE_OPTIONS = ['招标文件费', '投标保证金', '招标代理费', '履约保证金']
/** 账号清单收款对象选项 */
export const FEE_PAYEE_TYPE_OPTIONS = ['个人', '企业']
/** 项目类别选项 */
export const FEE_PROJECT_CATEGORY_OPTIONS = ['投标项目']
/** 业务类型选项 */
export const FEE_BUSINESS_TYPE_OPTIONS = ['业务分包（紧密型）', '服务外包（支撑型）']
/** 费用申请状态选项 */
export const FEE_APPLY_STATUS_OPTIONS = ['未提交', '已提交', '审批中', '审批通过', '已驳回']
/** 拆分类型：未拆分 / 已拆分（从它拆出过费用）/ 拆分生成（由转招标代理费、转履约保证金拆出） */
export const FEE_SPLIT_TYPES = ['未拆分', '已拆分', '拆分生成']
/** 出款状态选项 */
export const FEE_PAYOUT_STATUS_OPTIONS = [
  '业务单填写中',
  '业务单审核中',
  '财务出款中',
  '出款成功',
  // 转化生成的费用不实际出款 / 终止支付审批通过
  '无需出款',
  '已终止'
]

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 费用列表查询参数 */
export interface FeeListParams {
  /** 费用编号（模糊匹配，大小写不敏感） */
  code?: string
  /** 关联招投标项目 ID（精确匹配，取某个项目名下的全部费用用它，不要用项目名称） */
  biddingId?: number
  biddingName?: string
  feeType?: string
  status?: string
  /** 费用申请状态（精确匹配） */
  applyStatus?: string
  /** 出款状态（精确匹配） */
  payoutStatus?: string
  /** 申请部门 ID（精确匹配） */
  applyDeptId?: number
  /** 行业线（精确匹配，按关联项目实时值） */
  industryLine?: string
  /** 发起人：所选人员的人员档案编号（精确匹配，缺编号的历史记录不命中；D83） */
  applicantId?: number
  /** 出款单位（模糊匹配） */
  payerUnit?: string
  /** 收款账户：账号清单帐户名（模糊匹配） */
  payeeAccount?: string
  /** 是否作废：正常 / 作废审批中 / 已作废 */
  voidStatus?: string
  /** 拆分类型：未拆分 / 已拆分 / 拆分生成（见 FEE_SPLIT_TYPES） */
  splitType?: string
  /** 申请时间区间（YYYY-MM-DD，含当日） */
  applyStart?: string
  applyEnd?: string
  /** 审核通过时间区间 */
  approveStart?: string
  approveEnd?: string
  /** 预计回款时间区间 */
  refundStart?: string
  refundEnd?: string
  page?: number
  pageSize?: number
}

/**
 * 获取投标费用列表（分页）
 * GET /admin/crm/bidding/fee/list
 */
export function getFeeList(params?: FeeListParams) {
  return request.get<PageData<BiddingFee>>({ url: '/admin/crm/bidding/fee/list', params })
}

/**
 * 获取投标费用详情
 * GET /admin/crm/bidding/fee/detail/:id
 */
export function getFeeDetail(id: number) {
  return request.get<BiddingFee>({ url: `/admin/crm/bidding/fee/detail/${id}` })
}

/**
 * 新增费用申请（submit=true 提交进入审批，否则存为未提交）
 * POST /admin/crm/bidding/fee/add
 */
export function addFee(data: FeeSaveData) {
  return request.post({ url: '/admin/crm/bidding/fee/add', data })
}

/**
 * 更新费用记录（submit=true 时同时提交）
 * PUT /admin/crm/bidding/fee/update
 */
export function updateFee(data: FeeSaveData & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/fee/update', data })
}

// 费用记录不提供删除：统一走 @/api/bidding 的 applyVoid 发起作废申请（targetType='fee'），审批在工作台审批中心处理

/**
 * 获取指定费用的延期申请记录
 * GET /admin/crm/bidding/fee/extension/list/:id
 */
export function getExtensionList(feeId: number) {
  return request.get<FeeExtension[]>({ url: `/admin/crm/bidding/fee/extension/list/${feeId}` })
}

/**
 * 提交费用延期申请
 * POST /admin/crm/bidding/fee/extension/add
 */
export function addExtension(data: {
  feeId: number
  newDueDate: string
  reason: string
  contractId?: number | null
  noContractReason?: string
  attachments?: { name: string; size: number }[]
  ccRecipients?: FeeExtensionCcRecipients
}) {
  return request.post({ url: '/admin/crm/bidding/fee/extension/add', data })
}

/** 投标还款申请记录（与往来款无任何关联：金额直接填写，提交后走人工审批） */
export interface FeeRepayment {
  id: number
  /** 还款单号（HK-流水） */
  code: string
  feeId: number
  /** 本次还款金额（元） */
  amount: number
  /** 申请时的未确认金额快照（元） */
  unconfirmedSnapshot: number
  remark: string
  attachments: { name: string; size: number }[]
  /** 待审核 / 通过 / 驳回 */
  status: string
  reviewer: string
  reviewTime: string | null
  reviewComment: string
  applicant: string
  applyTime: string
}

/**
 * 指定费用的还款申请记录
 * GET /admin/crm/bidding/fee/repay/list/:id
 */
export function getRepayList(feeId: number) {
  return request.get<FeeRepayment[]>({ url: `/admin/crm/bidding/fee/repay/list/${feeId}` })
}

/**
 * 提交投标还款申请（四种费用都可申请）：直接填写还款金额（> 0 且不超过可还款金额），
 * 提交后进入「确认流程中」待审批，审批通过才计入还款、冲减未确认金额
 * POST /admin/crm/bidding/fee/repay/add
 */
export function addRepay(data: {
  feeId: number
  amount: number
  remark?: string
  attachments?: { name: string; size: number }[]
}) {
  return request.post({ url: '/admin/crm/bidding/fee/repay/add', data })
}

/** 保证金超期反馈记录（未还原因 + 下次提醒时间，提交后走财务审批） */
export interface FeeOverdueFeedback {
  id: number
  /** 反馈单号（CQ-流水） */
  code: string
  feeId: number
  /** 提交时的预计回款时间快照 */
  dueDateSnapshot: string
  /** 提交时的超期天数快照 */
  overdueDaysSnapshot: number
  /** 提交时的未确认金额快照（元） */
  unconfirmedSnapshot: number
  /** 未还原因 */
  reason: string
  /** 下次提醒时间（YYYY-MM-DD HH:mm） */
  nextRemindTime: string
  attachments: { name: string; size: number }[]
  /** 存储值：待审核 / 通过 / 驳回 / 已撤回；显示用 overdueFeedbackStatusText 转换 */
  status: string
  reviewer: string
  reviewTime: string | null
  reviewComment: string
  applicant: string
  applyTime: string
  /** 审批通过后抄送的交付 / 市场人员（人员档案编号） */
  ccRecipients?: FeeExtensionCcRecipients
}

/** 超期反馈状态显示文案（D63）：与延期申请同口径，显示为 待审核 / 已通过 / 已驳回 / 已撤回，存储值不变 */
const OVERDUE_FEEDBACK_STATUS_TEXT: Record<string, string> = { 通过: '已通过', 驳回: '已驳回' }

/**
 * 超期反馈状态的显示文案（反馈记录、费用详情、导出共用）
 * @param status 存储的状态值
 * @returns 显示文案；未登记的值原样返回
 */
export function overdueFeedbackStatusText(status: unknown): string {
  const value = String(status ?? '')
  return OVERDUE_FEEDBACK_STATUS_TEXT[value] ?? value
}

/**
 * 指定费用的超期反馈记录（新的在前）
 * GET /admin/crm/bidding/fee/overdue/list/:id
 */
export function getOverdueFeedbackList(feeId: number) {
  return request.get<FeeOverdueFeedback[]>({
    url: `/admin/crm/bidding/fee/overdue/list/${feeId}`
  })
}

/**
 * 提交超期反馈（仅超期的投标保证金 / 履约保证金，同一费用同时只能有一条在审）：
 * 审批通过后关闭当前超期待办，到下次提醒时间再给申请人派跟进待办，并抄送所选交付 / 市场人员
 * POST /admin/crm/bidding/fee/overdue/add
 */
export function addOverdueFeedback(data: {
  feeId: number
  reason: string
  nextRemindTime: string
  attachments?: { name: string; size: number }[]
  ccRecipients: FeeExtensionCcRecipients
}) {
  return request.post({ url: '/admin/crm/bidding/fee/overdue/add', data })
}

/** 可转项目成本的费用类型 */
export const TRANSFER_COST_FEE_TYPES = ['招标文件费', '履约保证金', '招标代理费']

const TIP_COMPANY = '费用转至项目其他支出，不占用交付立项的现金流额度，每月底结转其他支出至项目成本'
const TIP_OCCUPY = '费用转至项目通用结算，占用交付立项的现金流额度'

/** 转项目成本可选的项目类型（紧密型拆公司承担 / 下游承担）；tip 为卡片问号提示 */
export const TRANSFER_PROJECT_TYPES: { value: string; label: string; tip?: string }[] = [
  { value: '支撑型项目（公司承担）', label: '转支撑型项目（公司承担）', tip: TIP_COMPANY },
  { value: '支撑型项目（客户承担）', label: '转支撑型项目（客户承担）', tip: TIP_OCCUPY },
  { value: '自营型项目', label: '转自营型项目', tip: TIP_OCCUPY },
  { value: '紧密型项目（公司承担）', label: '转紧密型项目（公司承担）', tip: TIP_COMPANY },
  { value: '紧密型项目（下游承担）', label: '转紧密型项目（下游承担）', tip: TIP_OCCUPY }
]

/**
 * 结转表单种类：公司承担走「其他支出」（不占额度），客户/下游承担与自营型走「通用结算支出」（占用额度）
 */
export type TransferFormKind = 'other' | 'general'

/** 项目类型 → 结转表单种类 */
export const TRANSFER_FORM_KIND: Record<string, TransferFormKind> = {
  '支撑型项目（公司承担）': 'other',
  '紧密型项目（公司承担）': 'other',
  '支撑型项目（客户承担）': 'general',
  自营型项目: 'general',
  '紧密型项目（下游承担）': 'general'
}

/** 占用交付立项现金流额度的项目类型（通用结算支出） */
export function occupiesCashQuota(projectType: string) {
  return TRANSFER_FORM_KIND[projectType] === 'general'
}

/** 项目类型 → 结算明细「项目名称」可选的交付类别（交付项目只有「支撑型/自营型」「紧密型」两类） */
export const TRANSFER_DELIVERY_CATEGORY: Record<string, string> = {
  '支撑型项目（公司承担）': '支撑型/自营型',
  '支撑型项目（客户承担）': '支撑型/自营型',
  自营型项目: '支撑型/自营型',
  '紧密型项目（公司承担）': '紧密型',
  '紧密型项目（下游承担）': '紧密型'
}

/** 投标结果：已中标（招标文件费转招标代理费 / 转项目成本须项目未作废且已中标） */
export const BID_WON_RESULT = '已中标'

/** 出款状态：转化生成的费用不实际出款 / 终止支付审批通过 */
export const PAYOUT_NO_PAY = '无需出款'
export const PAYOUT_TERMINATED = '已终止'

/** 转化成费用的目标类型：转招标代理费 / 转履约保证金 */
export type FeeConvertTarget = '招标代理费' | '履约保证金'

/** 费用详情「拆分记录」行：从源费用拆出的费用摘要 */
export interface FeeSplitItem {
  id: number
  code: string
  feeType: string
  amount: number
  applyStatus: string
  createTime: string
}

/** 转化拆出的一张费用账单 */
export interface FeeConvertBill {
  amount: number
  /** 预计回款时间（转履约保证金必填，当日及以后） */
  expectedRefundDate: string
  /** 承诺提供发票时间（转招标代理费必填，当日及以后） */
  promisedInvoiceDate: string
}

/** 经营费用报销类型（先选类型卡片，再进对应申请表单） */
export type ReimburseType = '日常报销' | '公摊报销'

/** 报销明细行（日常 / 公摊共用，按类型取用字段） */
export interface ReimburseItem {
  /** 预算科目（日常；公摊在基本信息填一次） */
  subject: string
  /** 报销内容（日常；公摊在基本信息填一次） */
  content: string
  /** 项目名称：招投标项目 ID（公摊每条明细选；日常在基本信息选一次） */
  biddingId: number | null
  /** 发生日期 yyyy-MM-dd */
  occurDate: string
  /** 单据张数 */
  billCount: number
  /** 是否增值税专用发票 */
  isVatSpecial: boolean
  /** 单据总金额（含税，元） */
  amount: number
  /** 进项增值税（元）：由所选发票带出，未选发票为 0 */
  tax: number
  /** 单据总金额（不含税）：批量导入时取模板值；null 表示按 含税 − 进项税 计算 */
  netAmount: number | null
  /** 是否长期摊销费用 */
  isLongAmortize: boolean
  /** 摊销开始 / 结束月份 yyyy-MM（长期摊销必填） */
  amortizeStart: string
  amortizeEnd: string
  /** 公摊部门（仅公摊批量导入带出） */
  shareDeptId: number | null
  /** 费用所属年份（仅公摊批量导入带出） */
  feeYear: string
}

/** 经营费用报销申请表单（日常报销 / 公摊报销）完整内容 */
export interface ReimburseExpense {
  reimburseType: ReimburseType
  deptId: number | null
  reimburserId: number | null
  payerUnit: string
  /** 项目名称（仅日常） */
  biddingId: number | null
  /** 预算科目 / 报销内容（仅公摊） */
  subject: string
  content: string
  /** 是否合并发票明细（仅公摊） */
  mergeInvoice: boolean
  allElectronicInvoice: boolean
  /** 冲销金额：本次从招标文件费冲销的金额，须等于报销明细合计（收款人固定不需支付） */
  offsetAmount: number
  accounts: TransferAccount[]
  items: ReimburseItem[]
  remark: string
  /** 附件1（仅 PDF/图片） */
  attachments: { name: string; size: number }[]
  /** 附件2（其他材料） */
  otherAttachments: { name: string; size: number }[]
}

/** 费用转化 / 经营费用报销 / 终止支付申请记录 */
export interface FeeConversion {
  id: number
  code: string
  feeId: number
  /** fee 转费用 / reimburse 经营费用报销 / terminate 终止支付 */
  kind: 'fee' | 'reimburse' | 'terminate'
  /** kind=fee：目标费用类型 */
  target?: FeeConvertTarget
  bills?: FeeConvertBill[]
  /** kind=fee 审批通过后生成的费用 ID */
  createdFeeIds?: number[]
  /** kind=reimburse：日常报销 / 公摊报销 */
  reimburseType?: ReimburseType
  subject?: string
  /** kind=reimburse：报销申请表单 */
  expense?: ReimburseExpense
  /** 金额（终止支付为 0，不动可用额度） */
  amount: number
  reason: string
  attachments: { name: string; size: number }[]
  status: string
  reviewer: string
  reviewTime: string | null
  reviewComment: string
  applicant: string
  applyTime: string
}

/** 经营费用报销类型 */
export const REIMBURSE_TYPES: ReimburseType[] = ['日常报销', '公摊报销']
/** 经营费用报销预算科目 */
export const REIMBURSE_SUBJECTS = ['投标费用', '业务招待费', '差旅费', '办公费', '其他经营费用']

/**
 * 提交费用转化（投标保证金→招标代理费/履约保证金，招标文件费→招标代理费）：可拆多张账单，
 * 合计占用可用额度；审批通过后按账单生成新费用（不实际出款）
 * POST /admin/crm/bidding/fee/convert/fee
 */
export function addFeeConvert(data: {
  feeId: number
  target: FeeConvertTarget
  bills: FeeConvertBill[]
  reason?: string
  attachments?: { name: string; size: number }[]
}) {
  return request.post({ url: '/admin/crm/bidding/fee/convert/fee', data })
}

/**
 * 提交经营费用报销（招标文件费，不限投标结果）：冲销金额进入确认流程中，审批通过后计入已转金额。
 * 金额由服务端按报销明细合计重算，须等于冲销金额
 * POST /admin/crm/bidding/fee/convert/reimburse
 */
export function addReimburse(data: { feeId: number; expense: ReimburseExpense }) {
  return request.post({ url: '/admin/crm/bidding/fee/convert/reimburse', data })
}

/**
 * 读取报销草稿（「保存」按钮存下的，按费用 + 报销类型区分），无草稿返回 null
 * GET /admin/crm/bidding/fee/convert/reimburse/draft
 */
export function getReimburseDraft(params: { feeId: number; reimburseType: ReimburseType }) {
  return request.get<ReimburseExpense | null>({
    url: '/admin/crm/bidding/fee/convert/reimburse/draft',
    params
  })
}

/**
 * 保存报销草稿（不校验必填、不占用可用额度）
 * POST /admin/crm/bidding/fee/convert/reimburse/draft
 */
export function saveReimburseDraft(data: { feeId: number; expense: ReimburseExpense }) {
  return request.post({ url: '/admin/crm/bidding/fee/convert/reimburse/draft', data })
}

/**
 * 申请终止支付（已提交且尚未出款成功）：审批通过后出款状态置「已终止」
 * POST /admin/crm/bidding/fee/convert/terminate
 */
export function addTerminatePay(data: { feeId: number; reason: string }) {
  return request.post({ url: '/admin/crm/bidding/fee/convert/terminate', data })
}

/**
 * 指定费用的转化 / 报销 / 终止支付记录
 * GET /admin/crm/bidding/fee/convert/list/:id
 */
export function getConversionList(feeId: number) {
  return request.get<FeeConversion[]>({ url: `/admin/crm/bidding/fee/convert/list/${feeId}` })
}

/** 结转结算明细行（一个结算所属项目） */
export interface TransferSettleItem {
  projectId: number | null
  /** 结算内容（仅通用结算支出） */
  content: string
  /** 是否为增值税专用发票 */
  isVatSpecial: boolean
  /** 增值税是否抵扣项目成本 */
  deductCost: boolean
  /** 结算金额（含税，元） */
  amount: number
  /** 进项增值税税率（仅通用结算支出且为专票时必填，如 6%） */
  taxRate: string
  /** 税金 / 进项增值税（元）：仅专票时可填，非专票恒为 0 */
  tax: number
}

/** 结转出款清单行：结转不实际出款，账号固定「1111不需支付」 */
export interface TransferAccount {
  accountName: string
  bankName: string
  branchName: string
  accountNo: string
  amount: number
  payeeType: string
}

/** 结转表单（其他支出 / 通用结算支出）完整内容，提交时随申请落库 */
export interface TransferExpense {
  kind: TransferFormKind
  payContent: string
  applyDeptId: number | null
  payDate: string
  /** 付款方式（仅通用结算支出） */
  payMethod: string
  /** 承诺提供发票时间（仅通用结算支出） */
  promisedInvoiceDate: string
  isCoManagedAccount: boolean
  isDelayPay: boolean
  allElectronicInvoice: boolean
  isOtherPayout: boolean
  /** 支出合同 ID */
  contractIds: number[]
  accounts: TransferAccount[]
  items: TransferSettleItem[]
  remark: string
  /** 附件1（仅 PDF/图片） */
  attachments: { name: string; size: number }[]
  /** 附件2（其他材料） */
  otherAttachments: { name: string; size: number }[]
}

/** 结算明细「项目名称」下拉项（交付项目） */
export interface TransferProjectOption {
  id: number
  name: string
  deliveryCategory: string
  /** 项目部名称（交付归属经营单元） */
  unitName: string
  /** 项目所属客户单位 */
  customerName: string
  /** 交付立项现金流额度（元） */
  cashQuota: number
  /** 已占用额度（审批中 + 已通过的通用结算结转，元） */
  cashUsed: number
  /** 剩余可占用额度（元） */
  cashRemaining: number
}

/**
 * 结转可选交付项目（按交付类别过滤）
 * GET /admin/crm/bidding/fee/transfer/projects
 */
export function getTransferProjects(params: { deliveryCategory?: string }) {
  return request.get<TransferProjectOption[]>({
    url: '/admin/crm/bidding/fee/transfer/projects',
    params
  })
}

/**
 * 读取结转草稿（「保存」按钮存下的，按费用 + 项目类型区分），无草稿返回 null
 * GET /admin/crm/bidding/fee/transfer/draft
 */
export function getTransferDraft(params: { feeId: number; projectType: string }) {
  return request.get<TransferExpense | null>({
    url: '/admin/crm/bidding/fee/transfer/draft',
    params
  })
}

/**
 * 保存结转草稿（不校验必填、不占用可结转额度）
 * POST /admin/crm/bidding/fee/transfer/draft
 */
export function saveTransferDraft(data: {
  feeId: number
  projectType: string
  expense: TransferExpense
}) {
  return request.post({ url: '/admin/crm/bidding/fee/transfer/draft', data })
}

/**
 * 提交费用转项目成本申请（招标文件费/履约保证金/招标代理费）：金额进入确认流程中，审批通过后计入已转金额。
 * 带 expense 时金额由服务端按结算明细合计重算
 * POST /admin/crm/bidding/fee/transfer/add
 */
export function addTransfer(data: {
  feeId: number
  projectType: string
  amount: number
  remark?: string
  attachments?: { name: string; size: number }[]
  expense?: TransferExpense
}) {
  return request.post({ url: '/admin/crm/bidding/fee/transfer/add', data })
}

/** 可申请还款金额 = 未确认金额 − 确认流程中金额（与服务端同口径） */
export function repayableOf(fee: Pick<BiddingFee, 'unconfirmedAmount' | 'confirmingAmount'>) {
  return (
    Math.round(((Number(fee.unconfirmedAmount) || 0) - (Number(fee.confirmingAmount) || 0)) * 100) /
    100
  )
}

// 延期审批不在前端单独调用：由审批人在工作台审批中心处理（统一审批接口 → 适配层 handleFeeTask）
