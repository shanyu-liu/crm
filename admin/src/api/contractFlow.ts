import request from '@/utils/http'

/** 审批历史节点 */
export interface ApprovalHistory {
  id: number
  contractId: number
  /** 所属审批单 ID（种子历史无审批单为 null） */
  taskId?: number | null
  /** 流程类型：合同审批 | 合同作废 | 合同终止 */
  flowType?: string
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
  /**
   * 客户业务编号（KH-年月-流水-校验位），读取时派生：归档记录不存 customerId，
   * 由 contractId 到合同表取客户主键后再反查客户档案 code。合同或客户已删时为空串
   */
  customerCode: string
  archivist: string
  /** 申请人姓名（发起归档申请的人） */
  applicant?: string
  /** 归档类型：原件 | 扫描件。审批通过时回写合同归档标记 */
  archiveType: string
  /** 归档说明 */
  applyNote: string
  /** 纸质份数 */
  paperCount: number
  /** 附件名称列表，扫描件归档使用 */
  attachments?: string[]
  /** 实际接收份数 */
  receivedCount: number | null
  /** 档案编号 */
  archiveNo: string
  /** 存放位置 */
  location: string
  archiveNote: string
  /** 归档审批状态 */
  status: string
  /** 记录有效性：正常/已作废 */
  voidStatus: '正常' | '已作废'
  /** 归档作废审批状态 */
  voidApprovalStatus?: '无' | '审批中' | '已通过' | '已驳回' | '已撤回'
  /** 恢复有效审批状态：无/审批中/已通过/已驳回 */
  restoreStatus: '无' | '审批中' | '已通过' | '已驳回' | '已撤回'
  voidedAt?: string | null
  applyTime: string
  archiveTime: string | null
}

/**
 * 合同延期记录（续签/顺延）
 * 顺延取顺延记录表；续签行由续签合同（renewSourceId 指向本合同）读取时派生，id 为 `R{合同id}`
 */
export interface RenewalRecord {
  id: number | string
  /** 原合同 ID */
  contractId: number
  /** 续签合同 ID（续签行） */
  renewContractId?: number
  /** 延期方式：续签/顺延 */
  renewType: string
  /** 续签合同「编号 名称」（续签行） */
  newName: string
  /** 续签合同金额（续签行） */
  newAmount: number | null
  /** 新到期日期 */
  newExpiryDate: string
  /** 顺延原因 */
  note: string
  /** 状态：顺延为审批中/审批通过/已驳回；续签为续签合同的合同状态 */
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
 */
export function submitApproval(id: number) {
  return request.post({ url: `/admin/crm/contract/submit-approval/${id}` })
}

// ==================== 合同审批流转历史 ====================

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
  /** 档案编号（模糊匹配，大小写不敏感） */
  archiveNo?: string
  contractCode?: string
  /** 合同名称（模糊匹配） */
  contractName?: string
  customerName?: string
  /** 档案管理员人员档案编号（精确匹配；缺编号的历史记录不命中） */
  archivistId?: number | string
  /** 归档类型：原件 | 扫描件 */
  archiveType?: string
  status?: string
  voidStatus?: '正常' | '已作废'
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
 * 获取归档记录详情（与列表同口径，按所属合同的数据范围校验）
 * GET /admin/crm/contract/archive/detail/:id
 * @param id 归档记录 ID
 */
export function getArchiveDetail(id: number) {
  return request.get<ArchiveRecord>({ url: `/admin/crm/contract/archive/detail/${id}` })
}

/**
 * 发起归档申请
 * POST /admin/crm/contract/archive/apply
 */
export function applyArchive(data: {
  contractId: number
  /** 归档类型：原件 | 扫描件 */
  archiveType: string
  archivist: string
  /** 档案管理员人员编号：作为归档申请信息展示在审批单中 */
  archivistId?: number
  applyNote?: string
  paperCount: number
  /** 扫描件归档附件名称 */
  attachments?: string[]
  /** 以下为冗余展示字段，便于列表直接呈现 */
  contractCode?: string
  contractName?: string
  customerName?: string
}) {
  return request.post({ url: '/admin/crm/contract/archive/apply', data })
}

/** 作废归档记录 */
export function voidArchive(id: number) {
  return request.post({ url: `/admin/crm/contract/archive/void/${id}` })
}

/** 恢复归档记录有效性，提交审批 */
export function restoreArchive(id: number) {
  return request.post({ url: `/admin/crm/contract/archive/restore/${id}` })
}

/**
 * 批量OCR识别纸质合同编号并匹配电子合同
 * POST /admin/crm/contract/archive/batch-recognize
 */
export function batchRecognize(data: { fileNames: string[] }) {
  return request.post<BatchRecognizeResult>({
    url: '/admin/crm/contract/archive/batch-recognize',
    data
  })
}

/** 批量识别结果：匹配成功的可归档合同明细 + 失败明细（附原因） */
export interface BatchRecognizeResult {
  recognized: number
  matched: number
  failed: string[]
  items: {
    fileName: string
    contractId: number
    contractCode: string
    contractName: string
    paperCount?: number
    applyNote?: string
  }[]
  failures: { fileName: string; reason: string }[]
}

/**
 * 批量归档申请：对用户确认的匹配结果逐条生成扫描件归档申请，并给档案管理员派确认待办；
 * 档案管理员确认归档后才回写合同
 * POST /admin/crm/contract/archive/batch-confirm
 * 前端逐份调用以支持部分失败，失败原因由批量归档弹窗的失败明细展示，故关闭请求层的默认错误弹窗
 * @param data 档案管理员编号，及确认归档的合同与对应扫描件文件名
 */
export function batchArchive(data: {
  archivistId: number
  archiveType?: '原件' | '扫描件'
  items: {
    contractId: number
    fileName?: string
    paperCount?: number
    applyNote?: string
  }[]
}) {
  return request.post<number[]>({
    url: '/admin/crm/contract/archive/batch-confirm',
    data,
    showErrorMessage: false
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
 * 发起顺延：生成顺延记录 + 「合同顺延」审批单，合同挂「顺延审批中」；
 * 审批通过回写合同 extendedExpiryDate（原结束日期不动），驳回不改合同。
 * 续签不走此处：续签即新增一份合同（addContract 带 renewSourceId）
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
