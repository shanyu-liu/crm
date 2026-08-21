import request from '@/utils/http'

/** 合同数据结构 */
export interface Contract {
  id: number
  code: string
  name: string
  customerId: number | null
  customerName: string
  contractType: number
  contractRelation: string
  parentId: number | null
  amount: number
  signDate: string
  effectiveDate: string
  expiryDate: string
  status: string
  archiveStatus: string
  ownerId: number
  ownerName: string
  paymentAccount: string
  subject: string
  terms: string
  legalReview: boolean
  /** 合同新续：新签 | 续签 */
  renewFlag?: string
  /** 预估毛利（万元） */
  grossProfit?: number
  /** 续签方式：无 | 一次性合同 | 自动顺延一次 */
  renewMode?: string
  /** 关联招投标项目 ID */
  biddingId?: number | null
  /** 关联招投标项目名称：与 biddingId 成对存在，供详情/导出展示真实名，无关联为 null */
  biddingName?: string | null
  /** 是否原件归档：是 | 否 */
  archiveOriginal?: string
  /** 交付业务类别：支撑型/自营型 | 紧密型 */
  deliveryCategory?: string
  /** 交付信息（字段随交付业务类别不同，详见交付信息 schema） */
  deliveryInfo?: Record<string, unknown>
  /** 合同预计签订时间（YYYY-MM-DD），无合同报备起拟时填写，用于后续到期提醒补齐正式合同 */
  expectedSignDate?: string
  /** 我方签订主体 ID（关联合同主体配置，收入合同签订时选择） */
  signSubjectId?: number | null
  /** 我方签订主体名称（冗余存储，便于列表/详情直接展示） */
  signSubjectName?: string
  /** 起拟方式：existing 有合同起拟 | blank 无合同报备 | batch 批量导入，用于区分合同来源 */
  draftMode?: 'existing' | 'blank' | 'batch'
  /** 签订状态：已签订 | 未签订。无合同报备起拟初始为未签订，补签正式合同后置为已签订；有合同起拟/批量导入恒为已签订 */
  signStatus?: string
  /** 是否已生成到期跟进线索（幂等标记，防止重复生成） */
  clueGenerated?: boolean
  /** 已生成的跟进线索 ID（clueGenerated 为 true 时有值） */
  generatedClueId?: number | null
  /** 作废原因（status=已作废 时有值，1-5，见 CONTRACT_VOID_REASON_OPTIONS） */
  voidReason?: number | null
  /** 作废原因说明（作废时选填补充） */
  voidReasonDesc?: string
  /** 作废前的合同状态（作废时留存，恢复时还原；未作废过为 null） */
  preVoidStatus?: string | null
  createTime: string
  updateTime: string
}

/** 收款计划 */
export interface Payment {
  id: number
  contractId: number
  planAmount: number
  planDate: string
  actualAmount: number | null
  actualDate: string | null
  status: string
  remark: string
}

/** 发票记录 */
export interface Invoice {
  id: number
  contractId: number
  invoiceNo: string
  amount: number
  invoiceDate: string
  taxRate: number
  status: string
  remark: string
}

/** 合同全景-关联合同精简信息 */
export interface PanoramaRelatedContract {
  id: number
  code: string
  name: string
  contractRelation: string
  amount: number
  status: string
}

/** 合同全景-经营数据统计（单位：万元/份） */
export interface PanoramaStats {
  /** 关联合同数量（含主合同自身） */
  contractCount: number
  /** 签约总额 */
  totalAmount: number
  /** 预估毛利合计 */
  totalGrossProfit: number
  /** 已开票金额（仅统计已开票状态） */
  invoicedAmount: number
  /** 待开票金额 */
  pendingInvoiceAmount: number
  /** 已收款金额 */
  receivedAmount: number
  /** 待收款金额（待收款+已逾期） */
  pendingReceiveAmount: number
}

/** 合同全景-交付项目情况 */
export interface PanoramaDelivery {
  deliveryCategory: string
  businessType: string
  residentService: string
  settleCycle: string
  mgmtFeeStandard: string
  grossProfit: number
}

/** 合同全景聚合数据 */
export interface ContractPanorama {
  /** 当前点击查看的合同（随节点切换） */
  currentContract: Contract
  /** 关联组根合同（主合同） */
  rootContract: Contract
  /** 经营数据统计（关联组合计口径） */
  stats: PanoramaStats
  /** 交付项目情况（当前合同自身） */
  delivery: PanoramaDelivery
  /** 关联合同清单（含主合同自身） */
  relatedContracts: PanoramaRelatedContract[]
  /** 开票明细 */
  invoices: Invoice[]
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取合同列表（分页）
 * GET /admin/crm/contract/list
 */
export function getContractList(params?: {
  code?: string
  name?: string
  customerName?: string
  contractType?: number
  status?: string
  archiveStatus?: string
  /** 起拟方式筛选：existing 有合同起拟 | blank 无合同报备 | batch 批量导入 */
  draftMode?: string
  /** 签订状态筛选：已签订 | 未签订 */
  signStatus?: string
  /** 负责人名称（模糊匹配） */
  ownerName?: string
  /** 创建时间范围起（YYYY-MM-DD，含当日） */
  startTime?: string
  /** 创建时间范围止（YYYY-MM-DD，含当日全天） */
  endTime?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<Contract>>({ url: '/admin/crm/contract/list', params })
}

/**
 * 作废合同（status → 已作废，留存作废前状态供恢复；须填作废原因）
 * POST /admin/crm/contract/void/:id
 * @param id 合同 ID
 * @param data 作废原因（必填）与原因说明（选填）
 */
export function voidContract(id: number, data: { voidReason: number; voidReasonDesc?: string }) {
  return request.post({ url: `/admin/crm/contract/void/${id}`, data })
}

/**
 * 恢复作废合同（已作废 → 还原作废前状态，清空作废原因）
 * POST /admin/crm/contract/restore/:id
 * @param id 合同 ID
 */
export function restoreContract(id: number) {
  return request.post({ url: `/admin/crm/contract/restore/${id}` })
}

/**
 * 获取合同详情
 * GET /admin/crm/contract/detail/:id
 */
export function getContractDetail(id: number) {
  return request.get<Contract>({ url: `/admin/crm/contract/detail/${id}` })
}

/**
 * 新增合同
 * POST /admin/crm/contract/add
 */
export function addContract(data: Partial<Contract>) {
  return request.post({ url: '/admin/crm/contract/add', data })
}

/**
 * 更新合同
 * PUT /admin/crm/contract/update
 */
export function updateContract(data: Partial<Contract> & { id: number }) {
  return request.put({ url: '/admin/crm/contract/update', data })
}

/**
 * 登记正式合同签订（无合同报备起拟合同补齐正式合同）
 * 将 signStatus 置为「已签订」并回填签订日期
 * POST /admin/crm/contract/register-sign/:id
 */
export function registerContractSign(id: number, data: { signDate: string }) {
  return request.post({ url: `/admin/crm/contract/register-sign/${id}`, data })
}

/**
 * 获取收款计划列表
 * GET /admin/crm/contract/payment/list/:id
 */
export function getPaymentList(contractId: number) {
  return request.get<Payment[]>({ url: `/admin/crm/contract/payment/list/${contractId}` })
}

/**
 * 新增收款计划
 * POST /admin/crm/contract/payment/add
 */
export function addPayment(data: Partial<Payment> & { contractId: number }) {
  return request.post({ url: '/admin/crm/contract/payment/add', data })
}

/**
 * 确认收款
 * POST /admin/crm/contract/payment/confirm/:id
 */
export function confirmPayment(id: number, data: { actualAmount: number; actualDate: string }) {
  return request.post({ url: `/admin/crm/contract/payment/confirm/${id}`, data })
}

/**
 * 获取发票记录列表
 * GET /admin/crm/contract/invoice/list/:id
 */
export function getInvoiceList(contractId: number) {
  return request.get<Invoice[]>({ url: `/admin/crm/contract/invoice/list/${contractId}` })
}

/**
 * 新增发票记录
 * POST /admin/crm/contract/invoice/add
 */
export function addInvoice(data: Partial<Invoice> & { contractId: number }) {
  return request.post({ url: '/admin/crm/contract/invoice/add', data })
}

/**
 * 获取合同全景聚合数据（关联合同 + 交付项目 + 收款/开票统计）
 * GET /admin/crm/contract/panorama/:id
 */
export function getContractPanorama(id: number) {
  return request.get<ContractPanorama>({ url: `/admin/crm/contract/panorama/${id}` })
}
