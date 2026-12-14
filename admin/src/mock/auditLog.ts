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
import { parsePersonIdParam, samePersonId } from './personFilter'
import { auditFixedOperatorName } from '@/config/auditOperators'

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
  operatorId?: number | null // 操作人的人员档案编号（D82）；「系统」「未登录」等非人员为 null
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
  action: '其他操作'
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
// 是否有真实登录人：上面两项的默认值是超管，仅供业务 mock 留痕，会话接口不能据此把未登录认成超管
let operatorSet = false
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
      operatorSet = true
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
  if (name) operatorSet = true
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
  operatorSet = false
  if (typeof localStorage !== 'undefined') localStorage.removeItem(OPERATOR_STORAGE_KEY)
}

/** 是否有真实登录人（登录或从本地存储恢复过）；登出后为 false，默认的超管操作人不算登录 */
export function isAuditOperatorSet(): boolean {
  return operatorSet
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
   * 操作人档案编号；调用方已持有操作人身份时显式传（如撤回类传当前登录人编号），
   * 不传时按 operator 解析。不按姓名反推，避免重名时记成另一个人（D87 审查）
   */
  operatorId?: number | null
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

// 已删除记录的删除前快照（只供读取守卫判定归属，不对外展示）
const deletedAuditRecords = new Map<string, Record<string, any>>()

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
    operatorId:
      input.operatorId !== undefined ? input.operatorId : auditOperatorIdResolver(input.operator),
    changes: rows,
    summary,
    createTime: now()
  })
  // 删除留档：记录删掉后读取守卫查不到归属人，凭删除前快照判定还能不能看它的日志
  if (input.action === 'delete' && input.data) {
    deletedAuditRecords.set(`${input.entityType}:${input.entityId}`, { ...input.data })
  }
}

/**
 * 取已删除记录的删除前快照，供读取守卫在记录已不存在时按原归属人判定
 * @returns 快照副本；未删除或删除时没留快照返回 undefined
 */
export function getDeletedAuditRecord(
  entityType: string,
  entityId: number | string
): Record<string, any> | undefined {
  const snap = deletedAuditRecords.get(`${entityType}:${entityId}`)
  return snap ? { ...snap } : undefined
}

/**
 * 取日志位点：配合 rollbackAuditTo 在多步写操作失败整体回滚时撤掉位点之后写入的日志
 * @returns 下一条日志将使用的 id
 */
export function auditCheckpoint(): number {
  return nextAuditId
}

/**
 * 撤掉位点之后写入的日志（id 单调递增、新日志在数组头部）。
 * 仅限同步执行的多步写操作：中途若有 await，其他请求插入的日志会被一并撤掉
 * @param checkpoint auditCheckpoint 返回的位点
 */
export function rollbackAuditTo(checkpoint: number): void {
  while (auditLogs.length && auditLogs[0].id >= checkpoint) auditLogs.shift()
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
// 不按数据范围过滤的实体（显式白名单）：系统配置类（组织与权限、数据字典、规则配置、爬虫、主体、区域映射）、
// 登录登出、数据导出、批量导入（SRS 3.5.8.6 查看范围），企业资信与标书材料（3.5.5.4、3.5.5.5 不区分数据范围）。
// entityConversion 是字段转换配置本身的增删改（只记配置名、来源实体、字段规则，不含业务记录内容），属系统配置类。
// 既无读取守卫又不在此表的实体，日志一律不可见（超级管理员除外）：新增业务模块漏注册守卫时宁可看不到，也不对所有人放开。
// 白名单实体的日志对能进入系统操作日志页（菜单权限控制）的用户全部可见（3.5.8.6「不按负责人数据范围过滤」）。
// 新增白名单实体时，若其字段标签（auditFieldLabels）含手机号、邮箱、证件号等个人敏感字段，须先确认可否按此范围公开；
// 现有 user 实体登记了手机号、邮箱，属组织与权限模块，按 3.5.8.6 保留在白名单内
const SCOPE_FREE_AUDIT_ENTITIES = new Set([
  'contractSubject',
  'biddingUnitSubject',
  'regionMarketManager',
  'biddingAssignReceiver',
  'clueViewScope',
  'opportunityViewScope',
  'biddingMaterial',
  'biddingMaterialCategory',
  'creditBasic',
  'creditLicense',
  'department',
  'position',
  'user',
  'role',
  'menu',
  'dictDefinition',
  'dictItem',
  'dictFieldPlacement',
  'dictLinkageRule',
  'dictMapping',
  'crawlerPlatform',
  'clueAssignRule',
  'expiryClueRule',
  'biddingLossClueRule',
  'renewalWindowRule',
  'licenseExpiryRule',
  'biddingOpenRemindRule',
  'staleLeadReleaseRule',
  'loginSession',
  'dataExport',
  'dataImport',
  'entityConversion'
])
// 全量放行判定（超级管理员看全部，含已删除记录的日志）：由 mock/index.ts 注入，
// 本模块不 import currentUser——它反向 import 本模块，顶层互引会撞 TDZ
let auditReadBypass: () => boolean = () => false

/**
 * 注册业务日志的读取权限校验，实体日志和系统日志共用。
 * 口径同 3.5.1.9 数据范围：看不到该记录的，也看不到它的日志；未注册守卫的实体只有在
 * SCOPE_FREE_AUDIT_ENTITIES 白名单内才放行，否则日志不可见（超级管理员除外）
 */
export function registerAuditReadGuard(
  entityType: string,
  canRead: (id: number | string) => boolean
) {
  auditReadGuards.set(entityType, canRead)
}

/** 注入全量放行判定（超级管理员），放行时不再逐条走读取守卫 */
export function registerAuditReadBypass(bypass: () => boolean) {
  auditReadBypass = bypass
}

// 操作人档案编号解析（D82）：同样由 mock/index.ts 注入，避免本模块 import currentUser / organization 撞 TDZ。
// 入参为显式传入的操作人名称（缺省为当前登录人）；注入前返回 undefined，表示待回填
let auditOperatorIdResolver: (operator?: string) => number | null | undefined = () => undefined
// 按唯一姓名解析编号（D85：重名或非人员值为 null），供种子、基线日志补编号
let auditOperatorIdByName: (name: string) => number | null = () => null

/**
 * 注入操作人档案编号解析，并给注入前已入库的日志（种子、模块加载期埋点）按唯一姓名回填一次
 * @param resolve 运行时取编号：缺省操作人取当前登录人档案编号，显式操作人按唯一姓名
 * @param byName 按唯一姓名取编号
 */
export function registerAuditOperatorIdResolver(
  resolve: (operator?: string) => number | null,
  byName: (name: string) => number | null
) {
  auditOperatorIdResolver = resolve
  auditOperatorIdByName = byName
  auditLogs.forEach((l) => {
    if (l.operatorId === undefined) l.operatorId = byName(String(l.operator ?? '').trim())
  })
}

/**
 * 执行某实体的读取守卫；守卫内部取数出错按不可见处理，不让一条坏记录拖垮整页日志。
 * 无守卫时只放行白名单实体，其余一律不可见
 */
function runReadGuard(entityType: string, entityId: number | string): boolean {
  const guard = auditReadGuards.get(entityType)
  if (!guard) return SCOPE_FREE_AUDIT_ENTITIES.has(entityType)
  try {
    return !!guard(entityId)
  } catch {
    return false
  }
}

/**
 * 按已注册的读取守卫判定能否查看某条记录的日志（超级管理员恒可见）
 * 子记录（关键人、跟进记录、招投标附属记录等）的守卫据此继承父记录的可见性
 * @param entityType 父记录实体类型
 * @param entityId 父记录 id
 */
export function canReadAuditRecord(entityType: string, entityId: number | string): boolean {
  return auditReadBypass() || runReadGuard(entityType, entityId)
}

/** 按读取守卫过滤日志；同一记录的多条日志只判定一次，系统日志汇总时避免逐条重复查记录 */
function filterReadableLogs(logs: AuditLogEntry[]): AuditLogEntry[] {
  if (auditReadBypass()) return logs
  const cache = new Map<string, boolean>()
  return logs.filter((log) => {
    // 无守卫的实体也走 runReadGuard：白名单内放行，白名单外不可见
    const key = `${log.entityType}:${log.entityId}`
    if (!cache.has(key)) cache.set(key, runReadGuard(log.entityType, log.entityId))
    return cache.get(key)
  })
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
    ? buildBaselineLogs(entityType, getAuditEntityLabel(entityType), created, anyLog)
        .filter((l) => entityId === undefined || String(l.entityId) === String(entityId))
        // 基线未带档案编号（记录无 creatorId 或派生动作另记操作人）时按唯一姓名补（D85）
        .map((l) =>
          l.operatorId !== undefined
            ? l
            : { ...l, operatorId: auditOperatorIdByName(String(l.operator ?? '').trim()) }
        )
    : []
  // 按 id 倒序（最新在前）。id 随时间递增，规避种子("2026-07-16")与运行时
  // toLocaleString("2026/7/16") 时间格式不一致导致的字符串排序错乱。
  // 基线 id 为负，必然落在末尾，与「创建是最早一条」吻合
  return filterReadableLogs([...explicit, ...baseline]).sort((a, b) => b.id - a.id)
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
 * @param params 筛选与分页：entityType 模块、action 操作类型、operatorId 操作人档案编号（精确匹配，D82）、
 *   operatorFixed 固定操作人 system/anonymous（D87）、keyword 记录名称/摘要（模糊）、startTime/endTime 日期范围、page/pageSize
 */
export function getSystemAuditLogsMock(params: Record<string, any> = {}) {
  const { entityType, action, operatorId, operatorFixed, keyword, startTime, endTime } = params
  const page = Number(params.page) || 1
  const pageSize = Number(params.pageSize) || 20
  const types = entityType
    ? [entityType]
    : [...new Set([...Object.keys(AUDIT_ENTITIES), ...getBaselineEntityTypes()])]
  // 逐实体复用单实体查询，基线让位口径与操作日志抽屉完全一致
  const all = types.flatMap((t) => getAuditLogsMock({ entityType: t }))
  // 非法编号（如 'abc'）按未选处理
  const wantedOp = parsePersonIdParam(operatorId)
  // 固定操作人（D87）：不在白名单内的取值按未选处理
  const wantedFixed = auditFixedOperatorName(operatorFixed)
  const kw = String(keyword || '').trim()
  const from = startTime ? `${startTime} 00:00:00` : ''
  const to = endTime ? `${endTime} 23:59:59` : ''
  const filtered = all
    .map((l) => ({ ...l, sortKey: timeKey(l.createTime) }))
    .filter(
      (l) =>
        (!action || l.action === action) &&
        // 操作人按档案编号精确匹配（D82），同名两人可区分；编号为空的日志（「系统」「未登录」等）不命中，不按姓名兜底
        (wantedOp == null || samePersonId(l.operatorId, wantedOp)) &&
        // 固定项按操作人名称等于该值、且无档案编号精确匹配，同名人员的日志不会混入
        (wantedFixed == null || (l.operator === wantedFixed && l.operatorId == null)) &&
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
