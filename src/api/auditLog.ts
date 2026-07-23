import request from '@/utils/http'

/** 操作类型 */
export type AuditAction = 'create' | 'update' | 'delete' | 'status' | 'assign' | 'action'

/** 单个字段的变更差异 */
export interface AuditFieldChange {
  /** 字段 key */
  field: string
  /** 字段中文名 */
  label: string
  /** 变更前（可读文本） */
  before: string
  /** 变更后（可读文本） */
  after: string
}

/** 一条操作日志 */
export interface AuditLog {
  id: number
  /** 实体类型 */
  entityType: string
  /** 业务记录 ID */
  entityId: number | string
  /** 业务记录名称 */
  entityName: string
  /** 操作类型 */
  action: AuditAction
  /** 操作类型中文 */
  actionLabel: string
  /** 操作人 */
  operator: string
  /** 字段级差异（新增/删除可为空） */
  changes: AuditFieldChange[]
  /** 一句话摘要 */
  summary: string
  /** 时间戳 */
  createTime: string
}

/** 操作日志查询参数 */
export interface AuditLogParams {
  /** 实体类型 */
  entityType: string
  /** 业务记录 ID */
  entityId: number | string
}

/**
 * 查询某条业务记录的操作日志
 * GET /admin/sys/audit-log/list
 * @param params 实体类型 + 记录 ID
 */
export function getAuditLogs(params: AuditLogParams) {
  return request.get<AuditLog[]>({ url: '/admin/sys/audit-log/list', params })
}
