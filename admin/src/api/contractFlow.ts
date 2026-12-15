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
  /** 归档人人员档案编号：取所属合同的归档人，提交时由服务端带出 */
  archivistId: number | null
  /** 归档人姓名（读取时按 archivistId 反查） */
  archivistName: string
  /** 归档操作人姓名：本次归档的人（提交归档或最近一次重新归档的人），此前的操作人见操作日志 */
  applicant?: string
  /** 归档类型：提交即归档，同时回写合同归档标记 */
  archiveType: ArchiveType
  /** 归档编号：仅原件有，为手工填写的文本，可为空、不判重；扫描件没有归档编号（为空），系统不生成 */
  archiveNo: string
  /** 存放位置（原件） */
  location: string
  /** 原件数量（原件） */
  paperCount: number | null
  /** 是否复印件（原件） */
  copyFlag: CopyFlag | ''
  /** 未复印原因（原件且「是否复印件」为否时必填） */
  copyReason: string
  /** 备注（原件） */
  remark: string
  /** 扫描件附件名称列表（扫描件，可多个） */
  attachments?: string[]
  /** 归档时间：提交即归档；重新归档后更新为最近一次的时间 */
  archiveTime: string
}

/** 归档类型 */
export type ArchiveType = '原件' | '扫描件'
/** 是否复印件 */
export type CopyFlag = '是' | '否'

/** 归档填写内容：发起归档、重新归档、批量归档共用（原件字段与扫描件附件按归档类型取用） */
export interface ArchiveFormPayload {
  archiveNo?: string
  location?: string
  paperCount?: number | null
  copyFlag?: CopyFlag | ''
  copyReason?: string
  remark?: string
  /** 扫描件附件名称，至少一个，限 PDF/JPG/JPEG/PNG */
  attachments?: string[]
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
  /** 归档编号（模糊匹配，大小写不敏感） */
  archiveNo?: string
  contractCode?: string
  /** 合同名称（模糊匹配） */
  contractName?: string
  customerName?: string
  /** 归档人人员档案编号（精确匹配；缺编号的历史记录不命中） */
  archivistId?: number | string
  /** 所属合同 ID（合同详情「档案归档」Tab 使用） */
  contractId?: number
  /** 归档类型：原件 | 扫描件 */
  archiveType?: string
  /** 归档时间范围起（YYYY-MM-DD，含当日） */
  startTime?: string
  /** 归档时间范围止（YYYY-MM-DD，含当日全天） */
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
 * 发起归档：提交即归档完成（不走审批），记录归档时间并回写合同归档标记；
 * 归档人取所属合同的归档人，由服务端带出
 * POST /admin/crm/contract/archive/apply
 */
export function applyArchive(
  data: ArchiveFormPayload & {
    contractId: number
    /** 归档类型：原件 | 扫描件 */
    archiveType: ArchiveType
  }
) {
  return request.post<ArchiveRecord>({ url: '/admin/crm/contract/archive/apply', data })
}

/**
 * 重新归档：按新填写内容覆盖已归档记录并刷新归档时间，只记操作日志
 * POST /admin/crm/contract/archive/re-archive/:id
 * @param id 归档记录 ID
 */
export function reArchive(
  id: number,
  data: ArchiveFormPayload & {
    /** 归档类型：原件 | 扫描件 */
    archiveType: ArchiveType
  }
) {
  return request.post<ArchiveRecord>({ url: `/admin/crm/contract/archive/re-archive/${id}`, data })
}

/**
 * 删除归档记录，并按剩余记录同步所属合同的归档标记
 * POST /admin/crm/contract/archive/delete/:id
 * @param id 归档记录 ID
 */
export function deleteArchive(id: number) {
  return request.post({ url: `/admin/crm/contract/archive/delete/${id}` })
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
  }[]
  failures: { fileName: string; reason: string }[]
}

/**
 * 批量归档：对用户确认的明细逐条提交即归档（不走审批），归档人取各合同自身的归档人；
 * 合同未设置归档人的明细计入失败
 * POST /admin/crm/contract/archive/batch-confirm
 * 前端逐份调用以支持部分失败，失败原因由批量归档弹窗的失败明细展示，故关闭请求层的默认错误弹窗
 * @param data 归档类型，及确认归档的合同明细（扫描件带文件名，原件带原件登记字段）
 */
export function batchArchive(data: {
  archiveType: ArchiveType
  items: (ArchiveFormPayload & {
    contractId: number
    /** 扫描件文件名（扫描件） */
    fileName?: string
  })[]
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
