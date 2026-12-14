/**
 * 操作日志基线派生 —— 从业务记录自身合成「新增」日志
 *
 * 背景：手写种子（auditSeed.ts）只能覆盖少量记录，其余记录点开操作日志抽屉是空的。
 * 而每条业务记录本就带着「谁在什么时间创建」——createTime + 创建人字段，
 * 据此可无损派生出一条新增日志，无需为每条记录手写种子，也不会随 mock 数据变动而漂移。
 *
 * 机制：
 * - 各业务 mock 模块在文件末尾调用 registerAuditBaseline 登记自己的取数与取值方式
 * - 查询时（getAuditLogsMock）按 entityType 惰性调用 provider，实时反映当前数据
 * - 手写种子里已有同一条记录的 create 日志时，基线自动让位，避免重复
 * - 「新增」日志同时带字段快照（snapshotFields），与运行时埋点 recordAudit({ data }) 形态一致：
 *   否则同一个抽屉里种子新增有内容表、基线新增只有一行摘要，同一种操作两种长相。
 *   derive 链会改写的字段须经 snapshotExclude 排除，见该字段注释
 *
 * 为什么不写进 auditSeed.ts：种子是「特定记录的特定操作」快照，基线是「全量记录的创建事实」，
 * 后者必须跟着业务数据走。写死成种子等于把 651 条记录的创建人/时间复制一份，改一处就漂。
 */

// 取自 auditFieldLabels 而非 auditLog：后者反向 import 本模块（buildBaselineLogs），
// 从那边取 snapshotFields 会成环。auditFieldLabels 零 import，任何求值顺序下都最先就绪
import { snapshotFields } from './auditFieldLabels'

/**
 * 从记录自身状态反推出的一个历史动作。
 *
 * 演示数据的状态字段是写死的终态（如线索种子直接就是「已审核有效 + 已标记无效」），
 * 那些状态转移必然发生过，却没有任何日志——这里把它们按状态反推出来。
 */
export interface DerivedAuditAction {
  /** 操作类型，与 AuditAction 同集合 */
  action: 'create' | 'update' | 'delete' | 'status' | 'assign' | 'action'
  /** 一句话摘要 */
  summary: string
  /** 操作人；缺省沿用 spec.operator/fallbackOperator */
  operator?: string
  /** 真实时间字段（如 signDate/archiveTime）；缺省由引擎在创建~更新之间插值 */
  at?: string
  /** 需要字段级前后对比时给，缺省为空（只显示摘要） */
  changes?: Array<{ field: string; label: string; before: string; after: string }>
}

/** 基线日志的取值规则（由各业务 mock 模块登记） */
export interface AuditBaselineSpec {
  /** 取全量业务记录；惰性调用，保证读到运行时的最新数据 */
  records: () => any[]
  /** 取记录 ID，须与埋点时传的 entityId 口径一致 */
  id: (r: any) => number | string
  /** 取记录名称，须与埋点时传的 entityName 口径一致 */
  name: (r: any) => string
  /** 取创建人；返回空则回退 fallbackOperator */
  operator?: (r: any) => string
  /** 取创建时间；返回空则该记录不派生基线（没有时间的日志没有意义） */
  time?: (r: any) => string
  /** operator 取不到时的兜底，通常是「系统」 */
  fallbackOperator?: string
  /** 一句话摘要；默认「新增<实体名>「<记录名>」」 */
  summary?: (r: any, name: string) => string
  /**
   * 动作类型，默认 create（新增）。少数实体的基线语义不是「新增记录」而是
   * 「在记录上做了某个动作」（如投标结果登记在项目自身字段上），用它改写。
   */
  action?: 'create' | 'action'
  /**
   * 让位判定放宽到「该 entityId 已有任意显式日志就不派生」，默认只按 create 让位。
   *
   * 两种场景需要它：
   * 1. 子记录挂父 id（如商机跟进的 entityId 是商机 id）——手写种子只可能覆盖组内某一条，
   *    只按 create 让位会与种子并存出现语义重复
   * 2. action 型基线——种子里的同一动作记的是 action 而非 create，按 create 判定拦不住
   *
   * 两种场景下该记录抽屉里都已有内容，不属于「空抽屉」要解决的问题。
   */
  yieldOnAnyLog?: boolean
  /**
   * 从记录状态反推「创建之后发生过什么」，按时间先后返回（早的在前）。
   *
   * 只反推记录字段真实支持的结论：线索 validStatus=2 就是被标记过无效、
   * contract.archiveScan='是' 就是做过扫描件归档。静态配置类实体（字段位置、字典项、菜单）
   * 确实只有「新增」一件事，不实现该方法，硬造历史等于伪造数据。
   *
   * 返回链长受 DERIVE_SLOTS 限制（超出会抛错，防 id 段串号）。
   */
  derive?: (r: any) => DerivedAuditAction[]
  /** 取更新时间，供派生动作插值用；缺省读 r.updateTime */
  updateTime?: (r: any) => string
  /**
   * 「新增」快照要排除的字段 key。
   *
   * 基线只能读到记录的**当前**值，而 derive 反推的正是那些字段的变迁过程。
   * 若不排除，会出现「创建时商机状态=跟进中」紧跟着「状态由待跟进调整为跟进中」的自相矛盾。
   * 凡是 derive 链会改写的字段（stage/validStatus/signDate 之类）都要列进来，
   * 它们的历史由派生动作自身承载，不该再出现在创建快照里。
   *
   * 其余字段仍可能被后续编辑改过（快照会显示改后值）——演示数据下可接受：
   * 记录「创建了这样一条数据」的事实比逐字段精确回溯更重要，且绝大多数记录并无编辑日志。
   */
  snapshotExclude?: readonly string[]
  /**
   * 取创建方式（手工新增 / 批量导入 / 线索转化 / 系统自动生成 / 快捷创建 等），
   * 记录自身有来源字段时据此给出；缺省「手工新增」。仅 create 型基线使用
   */
  createMethod?: (r: any) => string
}

/** 创建方式缺省值，与 auditLog.ts 的 CREATE_METHOD_MANUAL 同值（此处不可反向 import，见 ACTION_LABELS 注释） */
const CREATE_METHOD_MANUAL = '手工新增'

const SPECS: Record<string, AuditBaselineSpec> = {}

/**
 * 操作类型中文名。与 auditLog.ts 的同名映射刻意各存一份：
 * auditLog 反向 import 本模块（buildBaselineLogs），从那边取会形成循环依赖。
 * 两处取值集合由 DerivedAuditAction['action'] 与 AuditAction 类型约束保持同步。
 */
const ACTION_LABELS: Record<DerivedAuditAction['action'], string> = {
  create: '新增',
  update: '编辑',
  delete: '删除',
  status: '状态变更',
  assign: '分配',
  action: '其他操作'
}

/**
 * 登记某实体的基线派生规则
 * @param entityType 实体类型，须已在 src/config/auditEntities.ts 登记
 * @param spec 取数与取值规则
 */
export function registerAuditBaseline(entityType: string, spec: AuditBaselineSpec): void {
  // 重复登记会静默顶掉先到的一份（同一实体的数据可能散落在多个 mock 文件），
  // 出现即是编排错误：应在一处合并数据源后登记，而不是各登记一次
  if (SPECS[entityType]) {
    throw new Error(`操作日志基线重复登记：${entityType}，请合并到一处登记`)
  }
  SPECS[entityType] = spec
}

/** 已登记基线的实体类型清单（供守卫脚本与自检使用） */
export function getBaselineEntityTypes(): string[] {
  return Object.keys(SPECS)
}

/** 取某实体的基线规则（供自检遍历业务记录使用） */
export function getBaselineSpec(entityType: string): AuditBaselineSpec | undefined {
  return SPECS[entityType]
}

/**
 * 基线日志 id 的偏移量。
 * 取负数是刻意的：抽屉按 id 倒序排列，负 id 必然排在所有手写种子与运行时日志之后，
 * 而「创建」在时间上确实是最早的一条，两者天然吻合，无需依赖时间字符串排序
 * （种子写 "2026-07-16"、运行时写 toLocaleString 的 "2026/7/16"，字符串序不可比）。
 */
const BASELINE_ID_BASE = -1_000_000

/**
 * 每条业务记录预留的 id 槽位数：1 个「新增」+ 最多 31 个派生动作。
 * 超出即抛错——宁可构建期炸掉，也不要静默串号让两条记录的日志混进同一个抽屉。
 */
export const DERIVE_SLOTS = 32

/**
 * 分配基线日志 id。
 *
 * 抽屉按 id **倒序**展示（大的在前），而链内越晚发生的动作要排越靠前，
 * 所以 slot 越大（越晚）必须拿到**越大**的 id，即偏移越小。
 * 段内 slot 0 是「新增」，取段中最小的 id，落在链尾——与「创建是最早一条」吻合。
 *
 * 段边界：记录 index 的 id 区间为
 *   [BASE - index*SLOTS - (SLOTS-1), BASE - index*SLOTS]
 * 相邻记录段不重叠。跨记录的先后无意义（抽屉只按单个 entityId 过滤）。
 *
 * @param index 记录在 records() 中的序号
 * @param slot 0=新增，1..SLOTS-1 依次为派生动作
 */
function baselineId(index: number, slot = 0): number {
  return BASELINE_ID_BASE - index * DERIVE_SLOTS - (DERIVE_SLOTS - 1 - slot)
}

/**
 * 解析 mock 里的时间字符串。
 * 种子写 "2026-08-01 08:00:00"，运行时写 toLocaleString('zh-CN') 的 "2026/8/1 08:00:00"，
 * 两种都要能解析——统一把 "/" 换成 "-" 再交给 Date。
 * @returns 毫秒时间戳，解析不出返回 NaN
 */
function parseTime(s: string): number {
  if (!s) return NaN
  const t = Date.parse(String(s).replace(/\//g, '-').replace(' ', 'T'))
  return Number.isNaN(t) ? Date.parse(String(s)) : t
}

/** 格式化回 mock 惯用的 "YYYY-MM-DD HH:mm:ss" */
function formatTime(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes()
  )}:${p(d.getSeconds())}`
}

/**
 * 给派生动作分配时间：`at` 有真实值就锚定它，其余在创建~更新之间按序插值。
 *
 * 插值让时间线连贯可信（用户已确认采用此策略）。退化路径：
 * updateTime 缺失或不晚于 createTime 时，按「每个动作 +1 天」递增，
 * 避免整条链挤在同一时刻导致先后不可读。
 *
 * @param actions 派生动作链（按时间先后）
 * @param createMs 记录创建时间
 * @param updateMs 记录最后更新时间
 * @returns 与 actions 等长的时间字符串数组
 */
function assignTimes(actions: DerivedAuditAction[], createMs: number, updateMs: number): string[] {
  const n = actions.length
  const DAY = 86_400_000
  // 终点：更新时间可用且确实晚于创建时间才用它，否则造一个「每动作一天」的窗口
  const hasWindow = !Number.isNaN(updateMs) && updateMs > createMs
  let end = hasWindow ? updateMs : createMs + (n + 1) * DAY
  // 锚定时间可能超出 [create, update] 窗口（如 signDate 晚于 updateTime），
  // 窗口要先撑到能容纳所有锚点，否则后续插值会落在锚点之前造成时间倒流
  actions.forEach((a) => {
    const anchored = parseTime(a.at || '')
    if (!Number.isNaN(anchored) && anchored > end) end = anchored
  })
  const out: string[] = []
  let prev = createMs
  actions.forEach((a, i) => {
    const anchored = parseTime(a.at || '')
    let ms: number
    if (!Number.isNaN(anchored) && anchored > prev) {
      // 有真实时间字段就锚定它
      ms = anchored
    } else {
      // 插值：从**上一个动作**（而非创建时间）到终点之间按剩余动作数均分，
      // 保证锚点之后的插值一定落在锚点之后。剩余窗口为负时退化为「上一步 +1 小时」
      const remain = n - i
      const span = end - prev
      ms = span > 0 ? Math.round(prev + span / remain) : prev + 3_600_000
    }
    prev = ms
    out.push(formatTime(ms))
  })
  return out
}

/**
 * 派生某实体的基线新增日志
 * @param entityType 实体类型
 * @param entityLabel 实体中文名（用于默认摘要文案）
 * @param createdIds 已有 create 日志的记录 ID 集合，这些记录不再派生
 * @param anyLogIds 已有任意日志的记录 ID 集合，仅 yieldOnAnyLog 的 spec 用它让位
 */
export function buildBaselineLogs(
  entityType: string,
  entityLabel: string,
  createdIds: Set<string>,
  anyLogIds: Set<string> = createdIds
): any[] {
  const spec = SPECS[entityType]
  if (!spec) return []
  const excludeIds = spec.yieldOnAnyLog ? anyLogIds : createdIds
  const action = spec.action || 'create'
  // 下面按时间重排，故用 let
  let list: any[]
  try {
    list = spec.records() || []
  } catch {
    // 业务模块尚未初始化完成时（模块加载顺序）静默跳过，下次查询自然恢复
    return []
  }
  const out: any[] = []
  // 按时间倒序重排后再分配 index：抽屉按 id 倒序展示，而 baselineId 随 index 增大而减小，
  // 所以 index 0 必须是**最新**的记录才能排在最前。
  //
  // 不排的话，父 id 聚合型实体（如 biddingDocument 多个文件挂同一个 biddingId）会按
  // 数组下标定序——种子里文件是按上传时间正序存的，于是最早上传的拿到最大 id 排在最前，
  // 抽屉里时间倒流。copy 后再排，不动业务数组本身。
  list = [...list].sort((a, b) => {
    const ta = parseTime(spec.time ? spec.time(a) : a?.createTime)
    const tb = parseTime(spec.time ? spec.time(b) : b?.createTime)
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0
    // 无时间的记录本就不派生（下面 if (!time) return），排序里放末尾即可
    if (Number.isNaN(ta)) return 1
    if (Number.isNaN(tb)) return -1
    return tb - ta
  })
  list.forEach((r, index) => {
    const rid = spec.id(r)
    if (rid === undefined || rid === null) return
    if (excludeIds.has(String(rid))) return
    const time = spec.time ? spec.time(r) : r?.createTime
    if (!time) return
    const name = spec.name(r) || ''
    const operator = (spec.operator ? spec.operator(r) : '') || spec.fallbackOperator || '系统'
    // 新增日志带上「创建了什么数据」的字段快照，与运行时埋点（recordAudit 传 data）形态一致。
    // 只对 create 派生：action 型基线记的是「在记录上做了某个动作」，不是新增，摊字段没有意义。
    const isCreate = action === 'create'
    // 新增日志与运行时埋点同口径：摘要写明创建方式，明细首行固定为「创建方式」
    const method = isCreate
      ? (spec.createMethod && spec.createMethod(r)) || CREATE_METHOD_MANUAL
      : ''
    const changes = isCreate
      ? [
          { field: 'createMethod', label: '创建方式', before: '', after: method },
          ...snapshotFields(entityType, r, 'after', spec.snapshotExclude)
        ]
      : []
    const baseSummary = spec.summary ? spec.summary(r, name) : `创建了${entityLabel}「${name}」`
    out.push({
      id: baselineId(index, 0),
      entityType,
      entityId: rid,
      entityName: name,
      action,
      actionLabel: isCreate ? '新增' : '其他操作',
      operator,
      changes,
      summary: isCreate ? `${baseSummary}（创建方式：${method}）` : baseSummary,
      createTime: time
    })

    // 派生「创建之后发生过什么」：状态字段隐含的历史动作
    if (!spec.derive) return
    let chain: DerivedAuditAction[] = []
    try {
      chain = spec.derive(r) || []
    } catch {
      // 单条记录的派生失败不能拖垮整个抽屉，跳过该条的链、保留其「新增」
      return
    }
    if (!chain.length) return
    if (chain.length > DERIVE_SLOTS - 1) {
      throw new Error(
        `操作日志派生链过长：${entityType} 记录 ${rid} 返回 ${chain.length} 个动作，` +
          `上限 ${DERIVE_SLOTS - 1}（超出会导致 id 段串号）`
      )
    }
    const updateMs = parseTime(spec.updateTime ? spec.updateTime(r) : r?.updateTime)
    const times = assignTimes(chain, parseTime(time), updateMs)
    chain.forEach((act, i) => {
      out.push({
        id: baselineId(index, i + 1),
        entityType,
        entityId: rid,
        entityName: name,
        action: act.action,
        actionLabel: ACTION_LABELS[act.action] || '其他操作',
        operator: act.operator || operator,
        changes: act.changes || [],
        summary: act.summary,
        createTime: times[i]
      })
    })
  })
  return out
}

export default SPECS
