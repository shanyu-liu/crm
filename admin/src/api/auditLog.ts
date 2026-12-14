import request from '@/utils/http'
import type { AuditFixedOperator } from '@/config/auditOperators'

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

/** 操作类型中文（筛选下拉用，与 mock 端 ACTION_LABELS 同值） */
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  create: '新增',
  update: '编辑',
  delete: '删除',
  status: '状态变更',
  assign: '分配',
  action: '其他操作'
}

/** 操作类型对应标签颜色 */
export const AUDIT_ACTION_TAG: Record<
  AuditAction,
  'primary' | 'success' | 'warning' | 'danger' | 'info'
> = {
  create: 'success',
  update: 'primary',
  delete: 'danger',
  status: 'warning',
  assign: 'warning',
  action: 'info'
}

/** 一条操作日志 */
export interface AuditLog {
  id: number
  /** 实体类型（如 customer / opportunity） */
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
  /** 操作人人员档案编号（D82）；「系统」「未登录」等非人员为 null */
  operatorId?: number | null
  /**
   * 字段级明细。编辑为变更前后对比；新增为创建时各字段的值（仅变更后列有值）；
   * 删除为删除前留档（仅变更前列有值）
   */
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

/** 系统操作日志列表行 */
export interface SystemAuditLog extends AuditLog {
  /** 模块中文名 */
  entityLabel: string
  /** 全局唯一行键（实体类型 + 日志 id） */
  rowKey: string
}

/** 系统操作日志查询参数 */
export interface SystemAuditLogParams {
  /** 模块（实体类型） */
  entityType?: string
  /** 操作类型 */
  action?: AuditAction | ''
  /** 操作人人员档案编号（精确匹配，D82）；非法值按未选处理，编号为空的日志不命中 */
  operatorId?: number
  /**
   * 固定操作人（D87）：system=「系统」、anonymous=「未登录」，按操作人名称等于该值且档案编号为空匹配；
   * 不在固定项内的取值按未选处理。与 operatorId 同时传时两条件同时生效（结果恒为空），页面只传其一
   */
  operatorFixed?: AuditFixedOperator
  /** 记录名称或摘要关键字（模糊） */
  keyword?: string
  /** 开始日期 YYYY-MM-DD */
  startTime?: string
  /** 结束日期 YYYY-MM-DD */
  endTime?: string
  page: number
  pageSize: number
}

/**
 * 分页查询系统操作日志（全系统汇总）
 * GET /admin/sys/audit-log/page
 * @param params 筛选与分页
 */
export function getSystemAuditLogs(params: SystemAuditLogParams) {
  return request.get<{
    list: SystemAuditLog[]
    pagination: { page: number; pageSize: number; total: number }
  }>({ url: '/admin/sys/audit-log/page', params })
}

/** 前端上报的系统级日志 */
export interface ClientAuditInput {
  /** 日志类型：数据导出 / 批量导入 */
  entityType: 'dataExport' | 'dataImport'
  /** 对象名（如「客户档案」） */
  entityName: string
  /** 摘要 */
  summary: string
  /** 字段级明细（如筛选条件、导出列） */
  changes?: Array<{ label: string; before?: string; after: string }>
}

/**
 * 上报系统级操作日志（导出在浏览器内生成、导入汇总在逐行提交后才知成败，无对应业务写接口）
 * POST /admin/sys/audit-log/client
 * @param data 日志内容
 */
export function reportClientAudit(data: ClientAuditInput) {
  return request.post<boolean>({
    url: '/admin/sys/audit-log/client',
    data,
    showErrorMessage: false
  })
}
