// @ts-nocheck
/**
 * 操作日志（审计）集中存储 Mock
 * - 全系统写操作（新增/编辑/删除/状态变更/分配/审批等）统一在此记录
 * - 记录内容：操作人、操作类型、变更内容（字段级：字段名 + 变更前 → 变更后）、时间戳
 * - 按 entityType + entityId 查询单条记录的操作日志（供操作日志抽屉消费）
 */

import { formatAuditValue, getEntityFieldLabels } from './auditFieldLabels'
import { SEED_AUDIT_LOGS } from './auditSeed'

/** 操作类型 */
export type AuditAction =
  | 'create' // 新增
  | 'update' // 编辑
  | 'delete' // 删除
  | 'status' // 状态变更
  | 'assign' // 分配/指派
  | 'action' // 其他业务动作（提交、审批、认领等）

/** 单个字段的变更差异 */
export interface AuditFieldChange {
  field: string // 字段 key
  label: string // 字段中文名
  before: string // 变更前（已格式化为可读文本）
  after: string // 变更后（已格式化为可读文本）
}

/** 一条操作日志 */
export interface AuditLogEntry {
  id: number
  entityType: string // 实体类型（如 customer / opportunity）
  entityId: number | string // 业务记录 ID
  entityName: string // 业务记录名称（便于列表展示）
  action: AuditAction
  actionLabel: string // 操作类型中文（如 新增 / 编辑）
  operator: string // 操作人
  changes: AuditFieldChange[] // 字段级差异（create/delete 可为空）
  summary: string // 一句话摘要（无字段差异时展示）
  createTime: string // 时间戳
}

// 操作类型中文映射
const ACTION_LABELS: Record<AuditAction, string> = {
  create: '新增',
  update: '编辑',
  delete: '删除',
  status: '状态变更',
  assign: '分配',
  action: '操作'
}

// 审计日志存储（内存，倒序：最新在前）。初始填充演示种子数据。
const auditLogs: AuditLogEntry[] = [...SEED_AUDIT_LOGS]
// nextAuditId 接续种子最大 id，避免运行时新增与种子 id 冲突
let nextAuditId = SEED_AUDIT_LOGS.reduce((max, l) => Math.max(max, l.id), 0) + 1

// 当前操作人（登录后由 setAuditOperator 设置，默认与既有 mock 保持一致）
let currentOperator = '超级管理员'

/** 设置当前操作人（登录时调用） */
export function setAuditOperator(name: string) {
  if (name) currentOperator = name
}

/** 当前时间戳（本地时间字符串，与既有 mock 一致） */
function now() {
  return new Date().toLocaleString('zh-CN')
}

/**
 * 计算两个对象的字段级差异
 * @param entityType 实体类型（用于取字段中文名与枚举格式化）
 * @param before 变更前对象
 * @param after 变更后对象（通常为提交的 data，仅比较其出现的字段）
 * @returns 有变化的字段差异列表
 */
export function diffFields(
  entityType: string,
  before: Record<string, any>,
  after: Record<string, any>
): AuditFieldChange[] {
  const labels = getEntityFieldLabels(entityType)
  const changes: AuditFieldChange[] = []
  // 仅遍历提交数据出现的字段，未提交的字段视为未变更
  for (const key of Object.keys(after)) {
    // 无中文名映射的字段（如内部辅助字段）跳过，避免噪声
    if (!labels[key]) continue
    const beforeVal = before?.[key]
    const afterVal = after[key]
    // 宽松比较：值相等（含 null/undefined 归一）时不记录
    if (normalize(beforeVal) === normalize(afterVal)) continue
    changes.push({
      field: key,
      label: labels[key],
      before: formatAuditValue(entityType, key, beforeVal),
      after: formatAuditValue(entityType, key, afterVal)
    })
  }
  return changes
}

/** 归一化用于比较：null/undefined → ''，其余转字符串 */
function normalize(v: any): string {
  if (v === null || v === undefined) return ''
  // 复合字段（支撑型/紧密型专属字段对象、多选数组）用 JSON 序列化，避免 String() 把不同对象都压成 "[object Object]" 而漏判变更
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/** 记录审计参数 */
export interface RecordAuditInput {
  entityType: string
  entityId: number | string
  entityName?: string
  action: AuditAction
  changes?: AuditFieldChange[]
  summary?: string
}

/**
 * 记录一条操作日志
 * @param input 审计输入
 */
export function recordAudit(input: RecordAuditInput): void {
  auditLogs.unshift({
    id: nextAuditId++,
    entityType: input.entityType,
    entityId: input.entityId,
    entityName: input.entityName || '',
    action: input.action,
    actionLabel: ACTION_LABELS[input.action],
    operator: currentOperator,
    changes: input.changes || [],
    summary: input.summary || '',
    createTime: now()
  })
}

/**
 * 记录编辑操作（自动计算字段差异，无变化时不记录）
 * @returns 是否产生了日志（有字段变化）
 */
export function recordUpdate(
  entityType: string,
  entityId: number | string,
  entityName: string,
  before: Record<string, any>,
  after: Record<string, any>
): boolean {
  const changes = diffFields(entityType, before, after)
  if (!changes.length) return false
  recordAudit({ entityType, entityId, entityName, action: 'update', changes })
  return true
}

/**
 * 查询某条业务记录的操作日志
 * @param params entityType + entityId
 */
export function getAuditLogsMock(params: { entityType?: string; entityId?: number | string }) {
  const { entityType, entityId } = params || {}
  return (
    auditLogs
      .filter(
        (log) =>
          (!entityType || log.entityType === entityType) &&
          (entityId === undefined || String(log.entityId) === String(entityId))
      )
      // 按 id 倒序（最新在前）。id 随时间递增，规避种子("2026-07-16")与运行时
      // toLocaleString("2026/7/16") 时间格式不一致导致的字符串排序错乱
      .sort((a, b) => b.id - a.id)
  )
}
