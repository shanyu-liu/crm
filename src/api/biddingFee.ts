import request from '@/utils/http'

/** 投标费用记录 */
export interface BiddingFee {
  id: number
  /** 费用业务编号（FY-年月-流水-校验位，系统生成，列表/导出展示用） */
  code: string
  biddingId: number
  biddingName: string
  contractId: number | null
  contractName: string
  /** 费用类型：投标报名费/投标保证金/投标代理费/履约保证金 */
  feeType: string
  /** 费用金额（元） */
  amount: number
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
  /** 缴纳凭证文件名 */
  payVoucher: string
  /** 回款凭证文件名 */
  refundVoucher: string
  /** 超期未核销记录 */
  overdueNote: string
  /** 申请人 */
  applicant: string
  createTime: string
  /** 最后更新时间 */
  updateTime: string
}

/** 费用延期申请 */
export interface FeeExtension {
  id: number
  feeId: number
  /** 申请延期后到期日期 */
  newDueDate: string
  /** 延期原因 */
  reason: string
  /** 申请状态：待审核/通过/驳回 */
  status: string
  reviewer: string
  reviewTime: string | null
  reviewComment: string
  applicant: string
  applyTime: string
}

/** 用印申请 */
export interface SealApply {
  id: number
  biddingId: number
  biddingName: string
  /** 用印事由 */
  reason: string
  /** 用印类型：公章/合同章/法人章 */
  sealType: string
  /** 用印份数 */
  copies: number
  /** 附件文件名 */
  attachment: string
  /** 审批状态：审批中/已通过/已驳回 */
  status: string
  applicant: string
  applyTime: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/** 费用列表查询参数 */
export interface FeeListParams {
  biddingName?: string
  feeType?: string
  status?: string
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
 * 新增费用申请（提交后进入审批流程）
 * POST /admin/crm/bidding/fee/add
 */
export function addFee(data: Partial<BiddingFee>) {
  return request.post({ url: '/admin/crm/bidding/fee/add', data })
}

/**
 * 更新费用记录
 * PUT /admin/crm/bidding/fee/update
 */
export function updateFee(data: Partial<BiddingFee> & { id: number }) {
  return request.put({ url: '/admin/crm/bidding/fee/update', data })
}

/**
 * 删除费用记录
 * DELETE /admin/crm/bidding/fee/delete/:id
 */
export function deleteFee(id: number) {
  return request.del({ url: `/admin/crm/bidding/fee/delete/${id}` })
}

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
export function addExtension(data: { feeId: number; newDueDate: string; reason: string }) {
  return request.post({ url: '/admin/crm/bidding/fee/extension/add', data })
}

/**
 * 获取用印申请列表（分页）
 * GET /admin/crm/bidding/seal/list
 */
export function getSealList(params?: { status?: string; page?: number; pageSize?: number }) {
  return request.get<PageData<SealApply>>({ url: '/admin/crm/bidding/seal/list', params })
}

/**
 * 发起用印申请（提交后进入审批流程）
 * POST /admin/crm/bidding/seal/add
 */
export function addSeal(data: Partial<SealApply>) {
  return request.post({ url: '/admin/crm/bidding/seal/add', data })
}
