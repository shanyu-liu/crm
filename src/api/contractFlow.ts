import request from '@/utils/http'

/** 审批历史节点 */
export interface ApprovalHistory {
  id: number
  contractId: number
  seq: number
  node: string
  approver: string
  /** 审批结果：通过/退回/待审批 */
  result: string
  comment: string
  approveTime: string | null
}

/** 归档记录 */
export interface ArchiveRecord {
  id: number
  contractId: number
  contractCode: string
  contractName: string
  customerName: string
  archivist: string
  /** 归档说明 */
  applyNote: string
  /** 纸质合同份数 */
  paperCount: number
  /** 实际接收份数 */
  receivedCount: number | null
  /** 档案编号 */
  archiveNo: string
  /** 存放位置 */
  location: string
  archiveNote: string
  /** 归档状态：待归档/已归档 */
  status: string
  applyTime: string
  archiveTime: string | null
}

/** 合同延期记录（续签/顺延） */
export interface RenewalRecord {
  id: number
  contractId: number
  contractCode: string
  contractName: string
  /** 延期方式：续签/顺延 */
  renewType: string
  /** 续签合同名称（续签时） */
  newName: string
  /** 续签合同金额（续签时） */
  newAmount: number | null
  /** 新到期日期 */
  newExpiryDate: string
  /** 续签合同文件（续签时） */
  contractFile: string
  /** 续签说明/顺延原因 */
  note: string
  /** 状态：审批中/审批通过/已驳回 */
  status: string
  applicant: string
  applyTime: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

// ==================== 合同起拟：提交审批 ====================

/**
 * 提交合同审批（合同起拟完成后调用，进入审批流程）
 * POST /admin/crm/contract/submit-approval/:id
 * @param id 合同 ID
 * @param data legalReview 是否法务审核；draftMode 起拟方式；
 *             blankDraftApprovalId 无合同报备时关联的无合同报备审批 ID；
 *             expectedSignDate 无合同报备的合同预计签订时间，服务端据此生成补齐合同到期提醒
 */
export function submitApproval(
  id: number,
  data: {
    legalReview: boolean
    draftMode?: 'blank' | 'existing' | 'ocr' | 'batch'
    blankDraftApprovalId?: number
    expectedSignDate?: string
  }
) {
  return request.post({ url: `/admin/crm/contract/submit-approval/${id}`, data })
}

// ==================== 合同审批流转历史 ====================
// 合同审批页已移除（后续接入统一审批流引擎），此处仅保留历史读取供合同/归档导出随附子表使用

/**
 * 获取合同审批历史
 * GET /admin/crm/contract/approval/history/:id
 */
export function getApprovalHistory(contractId: number) {
  return request.get<ApprovalHistory[]>({
    url: `/admin/crm/contract/approval/history/${contractId}`
  })
}

// ==================== 档案归档 ====================

/**
 * 获取归档记录列表（分页）
 * GET /admin/crm/contract/archive/list
 */
export function getArchiveList(params?: {
  contractCode?: string
  /** 合同名称（模糊匹配） */
  contractName?: string
  customerName?: string
  /** 归档人（模糊匹配） */
  archivist?: string
  status?: string
  /** 申请时间范围起（YYYY-MM-DD，含当日） */
  startTime?: string
  /** 申请时间范围止（YYYY-MM-DD，含当日全天） */
  endTime?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<ArchiveRecord>>({ url: '/admin/crm/contract/archive/list', params })
}

/**
 * 发起归档申请
 * POST /admin/crm/contract/archive/apply
 */
export function applyArchive(data: {
  contractId: number
  archivist: string
  applyNote?: string
  paperCount: number
  /** 以下为冗余展示字段，便于列表直接呈现 */
  contractCode?: string
  contractName?: string
  customerName?: string
}) {
  return request.post({ url: '/admin/crm/contract/archive/apply', data })
}

/**
 * 归档确认
 * POST /admin/crm/contract/archive/confirm/:id
 */
export function confirmArchive(
  id: number,
  data: { receivedCount: number; archiveNo: string; location: string; archiveNote?: string }
) {
  return request.post({ url: `/admin/crm/contract/archive/confirm/${id}`, data })
}

/**
 * 批量OCR识别纸质合同编号并匹配电子合同
 * POST /admin/crm/contract/archive/batch-recognize
 */
export function batchRecognize(data: { fileNames: string[] }) {
  return request.post<{ recognized: number; matched: number; failed: string[] }>({
    url: '/admin/crm/contract/archive/batch-recognize',
    data
  })
}

// ==================== 合同续签/顺延 ====================

/**
 * 获取合同延期记录列表（分页）
 * GET /admin/crm/contract/renewal/list
 */
export function getRenewalList(params?: {
  contractId?: number
  contractName?: string
  renewType?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<RenewalRecord>>({ url: '/admin/crm/contract/renewal/list', params })
}

/**
 * 发起续签（有合同续签，上传新合同走审批）
 * POST /admin/crm/contract/renewal/renew
 */
export function renewContract(data: {
  contractId: number
  newName: string
  newAmount?: number
  newExpiryDate: string
  contractFile: string
  note?: string
  /** 冗余展示字段 */
  contractCode?: string
  contractName?: string
}) {
  return request.post({ url: '/admin/crm/contract/renewal/renew', data })
}

/**
 * 发起顺延（无合同顺延，仅更新到期日期走审批）
 * POST /admin/crm/contract/renewal/extend
 */
export function extendContract(data: {
  contractId: number
  newExpiryDate: string
  note: string
  /** 冗余展示字段 */
  contractCode?: string
  contractName?: string
}) {
  return request.post({ url: '/admin/crm/contract/renewal/extend', data })
}
