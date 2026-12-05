// @ts-nocheck
/**
 * 操作日志（审计）集中存储 Mock
 * - 全系统写操作（新增/编辑/删除/状态变更/分配/审批等）统一在此记录
 * - 记录内容：操作人、操作类型、变更内容（字段级：字段名 + 变更前 → 变更后）、时间戳
 * - 按 entityType + entityId 查询单条记录的操作日志（供操作日志抽屉消费）
 */

import { formatAuditValue, getEntityFieldLabels, snapshotFields } from './auditFieldLabels'
import { SEED_AUDIT_LOGS } from './auditSeed'
import { buildBaselineLogs } from './auditBaseline'
import { AUDIT_ENTITIES, getAuditEntityLabel } from '@/config/auditEntities'
import { nowDateTime } from '@/utils/dataprocess/format'
import { getMockRequestSource } from '@/utils/http/mockRegistry'
import { getBaselineEntityTypes } from './auditBaseline'

/** 系统自动触发（定时扫描、联动关闭等）的操作人，不能记成当时恰好登录的人 */
export const SYSTEM_OPERATOR = '系统'

/** 创建方式缺省值（须在种子日志初始化之前声明，否则模块求值撞 TDZ） */
export const CREATE_METHOD_MANUAL = '手工新增'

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
// 手写种子的新增日志补齐「创建方式」，与运行时埋点、基线派生同口径
const auditLogs: AuditLogEntry[] = SEED_AUDIT_LOGS.map((l) =>
  l.action !== 'create' || (l.changes || []).some((c) => c.field === 'createMethod')
    ? l
    : {
        ...l,
        summary: `${l.summary || `创建了${getAuditEntityLabel(l.entityType)}「${l.entityName}」`}（创建方式：${CREATE_METHOD_MANUAL}）`,
        changes: [
          { field: 'createMethod', label: '创建方式', before: '', after: CREATE_METHOD_MANUAL },
          ...(l.changes || [])
        ]
      }
)
// nextAuditId 接续种子最大 id，避免运行时新增与种子 id 冲突
let nextAuditId = SEED_AUDIT_LOGS.reduce((max, l) => Math.max(max, l.id), 0) + 1

// 当前操作人（登录后由 setAuditOperator 设置，默认与既有 mock 保持一致）
let currentOperator = '超级管理员'
// 当前操作人 ID：申请单须记申请人 ID，同名人员各自取所在部门，不能只凭姓名
let currentOperatorId: number | null = 1
// 登录人落 localStorage：刷新页面后 mock 模块重新求值，不落盘会静默回落为超级管理员
const OPERATOR_STORAGE_KEY = 'crm_mock_operator'
restoreOperator()

function restoreOperator() {
  if (typeof localStorage === 'undefined') return
  try {
    const saved = JSON.parse(localStorage.getItem(OPERATOR_STORAGE_KEY) || 'null')
    if (saved?.name) {
      currentOperator = saved.name
      currentOperatorId = saved.id ?? null
    }
  } catch {
    // 存储内容损坏时保持默认操作人
  }
}

/** 设置当前操作人（登录时调用） */
export function setAuditOperator(name: string, id?: number | null) {
  if (name) currentOperator = name
  // 只传姓名时清空 ID，避免留着上一个人的 ID 写出姓名与 ID 错配的申请单
  if (name) currentOperatorId = id ?? null
  if (name && typeof localStorage !== 'undefined') {
    localStorage.setItem(
      OPERATOR_STORAGE_KEY,
      JSON.stringify({ name: currentOperator, id: currentOperatorId })
    )
  }
}

/** 退出登录时清除当前操作人，回到默认值，避免下次登录前的请求沿用上一个人 */
export function clearAuditOperator() {
  currentOperator = '超级管理员'
  currentOperatorId = 1
  if (typeof localStorage !== 'undefined') localStorage.removeItem(OPERATOR_STORAGE_KEY)
}

/** 读取当前操作人（业务 mock 需在自身记录里留操作人时取此值，避免各处重复写死默认名） */
export function getAuditOperator(): string {
  return currentOperator
}

/** 读取当前操作人 ID（与 getAuditOperator 成对写入申请单） */
export function getAuditOperatorId(): number | null {
  return currentOperatorId
}

/** 当前时间戳（本地时间字符串，与既有 mock 一致） */
function now() {
  return nowDateTime()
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
  for (const key of Object.keys(after || {})) {
    // 无中文名映射的字段（如内部辅助字段）跳过，避免噪声
    if (!labels[key]) continue
    const beforeVal = before?.[key]
    const afterVal = after[key]
    // 宽松比较：值相等（含 null/undefined 归一）时不记录
    if (normalize(beforeVal) === normalize(afterVal)) continue
    // 嵌套对象（交付信息、支撑型/紧密型专属字段）逐子字段出行，否则只能看到一整段 JSON
    if (isPlainObject(beforeVal) || isPlainObject(afterVal)) {
      changes.push(...diffNested(entityType, key, labels, beforeVal, afterVal))
      continue
    }
    changes.push({
      field: key,
      label: labels[key],
      before: formatAuditValue(entityType, key, beforeVal),
      after: formatAuditValue(entityType, key, afterVal)
    })
  }
  return changes
}

/** 普通对象（非数组、非 null） */
function isPlainObject(v: any): boolean {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

/**
 * 嵌套对象逐子字段比对：子字段中文名取 `父键.子键` 的登记，未登记回退子键本身，
 * 标签形如「交付信息·税金收取标准」
 */
function diffNested(
  entityType: string,
  key: string,
  labels: Record<string, string>,
  beforeVal: any,
  afterVal: any
): AuditFieldChange[] {
  const b = isPlainObject(beforeVal) ? beforeVal : {}
  const a = isPlainObject(afterVal) ? afterVal : {}
  const rows: AuditFieldChange[] = []
  for (const sub of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (normalize(b[sub]) === normalize(a[sub])) continue
    const path = `${key}.${sub}`
    rows.push({
      field: path,
      label: `${labels[key]}·${labels[path] || sub}`,
      before: formatAuditValue(entityType, path, b[sub]),
      after: formatAuditValue(entityType, path, a[sub])
    })
  }
  return rows
}

/** 归一化用于比较：null/undefined → ''，其余转字符串 */
function normalize(v: any): string {
  if (v === null || v === undefined) return ''
  // 空数组与空值等价：表单常把未填的多选/附件回传成 []，不应记成「空 → 空」
  if (Array.isArray(v) && !v.length) return ''
  // 复合字段（支撑型/紧密型专属字段对象、多选数组）用 JSON 序列化，避免 String() 把不同对象都压成 "[object Object]" 而漏判变更
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

// snapshotFields 实现已下移到 auditFieldLabels.ts（基线派生也要用，从此处取会与 auditBaseline 成环），
// 此处再导出，保持各业务 mock 与守卫脚本的既有 import 路径不变
export { snapshotFields } from './auditFieldLabels'

/** 记录审计参数 */
export interface RecordAuditInput {
  entityType: string
  entityId: number | string
  entityName?: string
  action: AuditAction
  changes?: AuditFieldChange[]
  summary?: string
  /**
   * 业务记录对象。create 传新建后的记录、delete 传删除前的记录，
   * 引擎自动摊平成字段级明细，日志里即可看到「创建/删除了哪些数据」。
   * 显式传 changes 时以 changes 为准，data 被忽略。
   */
  data?: Record<string, any>
  /**
   * 动作前后的记录（状态流转、分配、审批等）。未显式给 changes 时引擎按两者算字段差异，
   * 日志里同时有「做了什么」（summary）与「哪些字段从什么变成什么」（changes）。
   * before 须是动作前的拷贝（{ ...record }），否则就地改写后两侧相同、差异为空
   */
  before?: Record<string, any>
  after?: Record<string, any>
  /** 操作人；缺省取当前登录人。系统自动触发的动作传 SYSTEM_OPERATOR */
  operator?: string
  /**
   * 创建方式（仅 create）：手工新增 / 批量导入 / 线索转化 / 系统自动生成 / 快捷创建 等。
   * 缺省为「手工新增」；批量导入期间由来源标记自动覆盖为「批量导入」
   */
  createMethod?: string
}

/**
 * 新增日志统一口径：摘要写明「创建了什么、怎么创建的」，明细首行固定为创建方式
 * @returns 补齐后的摘要与明细
 */
function decorateCreate(
  input: RecordAuditInput,
  changes: AuditFieldChange[],
  source: string
): { summary: string; changes: AuditFieldChange[] } {
  const method = source === '批量导入' ? source : input.createMethod || CREATE_METHOD_MANUAL
  const base =
    input.summary || `创建了${getAuditEntityLabel(input.entityType)}「${input.entityName || ''}」`
  return {
    summary: `${base}（创建方式：${method}）`,
    changes: [{ field: 'createMethod', label: '创建方式', before: '', after: method }, ...changes]
  }
}

/**
 * 记录一条操作日志
 * @param input 审计输入
 */
export function recordAudit(input: RecordAuditInput): void {
  // 未显式给 changes 时：有前后记录按差异，否则有 data 按操作类型派生字段快照
  // （delete 的值属于「变更前」即删除前留档，其余如 create 属于「变更后」）
  let changes = input.changes
  if (!changes && input.before && input.after) {
    changes = diffFields(input.entityType, input.before, input.after)
  }
  if (!changes && input.data) {
    changes = snapshotFields(
      input.entityType,
      input.data,
      input.action === 'delete' ? 'before' : 'after'
    )
  }
  // 批量导入期间产生的日志标注来源：新增并入「创建方式」，其余动作（导入触发的分配等）摘要前标注
  const source = getMockRequestSource()
  let summary = input.summary || ''
  let rows = changes || []
  if (input.action === 'create') {
    ;({ summary, changes: rows } = decorateCreate(input, rows, source))
  } else if (source) {
    summary = `【${source}】${summary || ACTION_LABELS[input.action]}`
  }
  auditLogs.unshift({
    id: nextAuditId++,
    entityType: input.entityType,
    entityId: input.entityId,
    entityName: input.entityName || '',
    action: input.action,
    actionLabel: ACTION_LABELS[input.action],
    operator: input.operator || currentOperator,
    changes: rows,
    summary,
    createTime: now()
  })
}

/** recordUpdate 选项 */
export interface RecordUpdateOptions {
  /**
   * 无字段变化时是否仍记一条「保存（内容无变化）」，默认 true：用户点了保存就要留痕。
   * 系统内部回写（派生字段同步、联动刷新）传 false，避免刷出无意义日志
   */
  keepEmpty?: boolean
  /** 摘要，如「保存草稿」；缺省为空（明细已说明改了什么） */
  summary?: string
  /** 操作人，同 RecordAuditInput.operator */
  operator?: string
}

/**
 * 记录编辑操作（自动计算字段差异）
 * @returns 是否有字段变化
 */
export function recordUpdate(
  entityType: string,
  entityId: number | string,
  entityName: string,
  before: Record<string, any>,
  after: Record<string, any>,
  options: RecordUpdateOptions = {}
): boolean {
  const { keepEmpty = true, summary = '', operator } = options
  const changes = diffFields(entityType, before, after)
  if (!changes.length && !keepEmpty) return false
  recordAudit({
    entityType,
    entityId,
    entityName,
    action: 'update',
    changes,
    summary: changes.length ? summary : `${summary || '保存'}（内容无变化）`,
    operator
  })
  return changes.length > 0
}

const auditReadGuards = new Map<string, (id: number | string) => boolean>()

/** 注册业务日志的读取权限校验，实体日志和系统日志共用。 */
export function registerAuditReadGuard(
  entityType: string,
  canRead: (id: number | string) => boolean
) {
  auditReadGuards.set(entityType, canRead)
}

/**
 * 查询某条业务记录的操作日志
 * @param params entityType + entityId
 */
export function getAuditLogsMock(params: { entityType?: string; entityId?: number | string }) {
  const { entityType, entityId } = params || {}
  const explicit = auditLogs.filter(
    (log) =>
      (!entityType || log.entityType === entityType) &&
      (entityId === undefined || String(log.entityId) === String(entityId))
  )
  // 补基线新增日志：手写种子只覆盖少量记录，其余记录的「谁在何时创建」从业务记录自身派生。
  // 已有 create 日志（种子或运行时新增）的记录不再补，避免同一次创建出现两条
  const created = new Set(
    explicit.filter((l) => l.action === 'create').map((l) => String(l.entityId))
  )
  // 子记录挂父 id、或 action 型基线的实体按「已有任意日志」让位，见 AuditBaselineSpec.yieldOnAnyLog
  const anyLog = new Set(explicit.map((l) => String(l.entityId)))
  const baseline = entityType
    ? buildBaselineLogs(entityType, getAuditEntityLabel(entityType), created, anyLog).filter(
        (l) => entityId === undefined || String(l.entityId) === String(entityId)
      )
    : []
  // 按 id 倒序（最新在前）。id 随时间递增，规避种子("2026-07-16")与运行时
  // toLocaleString("2026/7/16") 时间格式不一致导致的字符串排序错乱。
  // 基线 id 为负，必然落在末尾，与「创建是最早一条」吻合
  return [...explicit, ...baseline]
    .filter((log) => auditReadGuards.get(log.entityType)?.(log.entityId) ?? true)
    .sort((a, b) => b.id - a.id)
}

/** 时间排序键：统一成 YYYY-MM-DD HH:mm:ss，种子缺秒或用斜杠时也可字符串比较 */
function timeKey(t: string): string {
  const m = String(t || '').match(
    /(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  )
  if (!m) return ''
  const p = (s?: string) => String(s || '0').padStart(2, '0')
  return `${m[1]}-${p(m[2])}-${p(m[3])} ${p(m[4])}:${p(m[5])}:${p(m[6])}`
}

/**
 * 系统操作日志：全系统日志汇总查询（含各业务记录的基线日志、登录登出、导入导出）
 * @param params 筛选与分页：entityType 模块、action 操作类型、operator 操作人（模糊）、
 *   keyword 记录名称/摘要（模糊）、startTime/endTime 日期范围、page/pageSize
 */
export function getSystemAuditLogsMock(params: Record<string, any> = {}) {
  const { entityType, action, operator, keyword, startTime, endTime } = params
  const page = Number(params.page) || 1
  const pageSize = Number(params.pageSize) || 20
  const types = entityType
    ? [entityType]
    : [...new Set([...Object.keys(AUDIT_ENTITIES), ...getBaselineEntityTypes()])]
  // 逐实体复用单实体查询，基线让位口径与操作日志抽屉完全一致
  const all = types.flatMap((t) => getAuditLogsMock({ entityType: t }))
  const op = String(operator || '').trim()
  const kw = String(keyword || '').trim()
  const from = startTime ? `${startTime} 00:00:00` : ''
  const to = endTime ? `${endTime} 23:59:59` : ''
  const filtered = all
    .map((l) => ({ ...l, sortKey: timeKey(l.createTime) }))
    .filter(
      (l) =>
        (!action || l.action === action) &&
        (!op || String(l.operator || '').includes(op)) &&
        (!kw || `${l.entityName || ''}${l.summary || ''}`.includes(kw)) &&
        (!from || l.sortKey >= from) &&
        (!to || l.sortKey <= to)
    )
    // 新的在前；同一时刻按 id 倒序（与单实体抽屉一致）
    .sort((a, b) => (a.sortKey === b.sortKey ? b.id - a.id : a.sortKey < b.sortKey ? 1 : -1))
  const start = (page - 1) * pageSize
  return {
    list: filtered.slice(start, start + pageSize).map((l) => {
      const row = {
        ...l,
        entityLabel: getAuditEntityLabel(l.entityType),
        // 基线日志 id 只在单实体内唯一，汇总列表给一个全局唯一行键
        rowKey: `${l.entityType}:${l.id}`
      }
      delete row.sortKey
      return row
    }),
    pagination: { page, pageSize, total: filtered.length }
  }
}

// 前端上报只接受导出与导入汇总：登录登出由服务端在认证接口内直接记，放开会让人伪造「某账号登录成功」
const CLIENT_ENTITY_TYPES = new Set(['dataExport', 'dataImport'])
// 上报明细上限：防止一次请求塞入海量行或超长文本常驻内存日志
// 取值依据：导入失败明细逐行一条（单次导入常见几十到上百行），导出列名拼接 30 列约 300 字
const CLIENT_MAX_CHANGES = 200
const CLIENT_MAX_TEXT = 1000

/**
 * 记录前端发生的系统级动作：导出在浏览器内生成文件、导入汇总在逐行提交后才知道成败，
 * 都没有对应的业务写接口，由前端上报
 * @param data entityType（限 CLIENT_ENTITY_TYPES）/ entityName 对象名 / summary 摘要 / changes 明细
 */
export function recordClientAuditMock(data: Record<string, any> = {}) {
  if (!CLIENT_ENTITY_TYPES.has(data.entityType)) throw new Error('不支持的日志类型')
  const summary = String(data.summary || '').trim()
  if (!summary) throw new Error('日志摘要不能为空')
  const changes = Array.isArray(data.changes)
    ? data.changes
        .filter((c) => c && c.label)
        .slice(0, CLIENT_MAX_CHANGES)
        .map((c) => ({
          field: String(c.field || c.label).slice(0, CLIENT_MAX_TEXT),
          label: String(c.label).slice(0, CLIENT_MAX_TEXT),
          before: String(c.before ?? '').slice(0, CLIENT_MAX_TEXT),
          after: String(c.after ?? '').slice(0, CLIENT_MAX_TEXT)
        }))
    : []
  recordAudit({
    entityType: data.entityType,
    entityId: 0,
    entityName: String(data.entityName || '').slice(0, 100),
    action: 'action',
    summary: summary.slice(0, 500),
    changes
  })
  return true
}

/**
 * 登录日志：成功与失败都记，失败只记账号与原因，绝不记密码
 * @param account 登录账号
 * @param success 是否成功
 * @param reason 失败原因
 */
export function recordLoginAudit(account: string, success: boolean, reason = '') {
  // 账号是未经认证的用户输入：截断后再用，避免超长串写进日志
  const name = String(account || '').slice(0, 50)
  recordAudit({
    entityType: 'loginSession',
    entityId: 0,
    entityName: name,
    action: 'action',
    summary: success ? `账号「${name}」登录成功` : `账号「${name}」登录失败：${reason}`,
    // 失败时不能沿用上一个会话的登录人，也不能把输入的账号当操作人（填 admin 会像管理员本人所为）
    operator: success ? undefined : '未登录'
  })
}
