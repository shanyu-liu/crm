/** 工作台待办数据 */
export interface WorkbenchTodo {
  id: number
  type: string
  content: string
  project: string
  deadline: string
  assigner: string
  overdue: boolean
  path: string
  /** 处理人 ID（分配给谁），用于按「与我的关系」筛选 */
  assigneeId?: number | null
  /** 派发人 ID，用于筛选「我派发的」 */
  assignerId?: number | null
  /** 抄送人 ID 列表，用于筛选「抄送我的」 */
  ccIds?: number[]
  /** 来源业务类型（如 'visit' 表示拜访待办，支持就地填写反馈） */
  sourceType?: string
  /** 来源业务主记录 ID */
  sourceId?: number
  /** 来源业务子项 ID */
  sourceTodoId?: number
  /** 处理人姓名，用于详情展示 */
  assigneeName?: string
  /** 创建时间，用于合成处理记录时间轴 */
  createTime?: string
}

/** 从截止时间提取日期键 */
export function getDateKey(deadline: string) {
  return deadline.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? ''
}

/** 按逾期 → 截止时间排序（不改变入参数组）；无优先级概念，逾期优先、其次按截止时间升序 */
export function sortTodos(todos: WorkbenchTodo[]) {
  return [...todos].sort((left, right) => {
    const overdueDiff = Number(right.overdue) - Number(left.overdue)
    if (overdueDiff) return overdueDiff
    return left.deadline.localeCompare(right.deadline)
  })
}

/** 根据当前时间判断待办是否逾期 */
export function isTodoOverdue(todo: Pick<WorkbenchTodo, 'deadline'>, now: Date) {
  const match = todo.deadline.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2}))?$/)
  if (!match) return false
  const [, year, month, day, hour = '00', minute = '00'] = match
  const deadline = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute)
  )
  return now.getTime() > deadline.getTime()
}

/**
 * 业务域标识。
 * 以字符串字面量联合列出已知域，同时保留 (string & {}) 逃生口，
 * 使未来社保/公积金/商保等新模块只需追加一份贡献配置即可扩展，无需改动此类型。
 */
export type DomainKey =
  | 'opportunity'
  | 'clue'
  | 'bidding'
  | 'approval'
  | 'finance'
  | 'warning'
  | 'other'
  // eslint-disable-next-line @typescript-eslint/ban-types
  | (string & {})

/** 业务域定义（顺序即导航展示顺序） */
export interface DomainConfig {
  key: DomainKey
  label: string
  /** 归属该业务域的待办类型集合 */
  types: string[]
  /** 导航圆点颜色（CSS 值），用于左侧业务域导航区分 */
  color?: string
}

/**
 * 业务域配置：类型 → 业务域的映射集中在此维护。
 * 未来新增待办类型，只需在对应业务域的 types 中追加一项即可，
 * 未登记的类型会自动归入「其他」，撑住几十种类型的扩展。
 */
export const DOMAIN_CONFIGS: DomainConfig[] = [
  { key: 'opportunity', label: '商机', types: ['商机跟进'], color: 'var(--el-color-warning)' },
  { key: 'clue', label: '线索', types: ['线索分配', '拜访待办'], color: '#8e44ad' },
  {
    key: 'bidding',
    label: '招投标',
    types: ['投标文件审核', '二次分配', '标书任务'],
    color: 'var(--el-color-primary)'
  },
  { key: 'approval', label: '审批', types: ['审批任务'], color: 'var(--el-color-success)' },
  { key: 'finance', label: '财务', types: ['费用处理'], color: 'var(--el-color-primary-light-3)' },
  { key: 'warning', label: '预警', types: ['到期预警'], color: 'var(--el-color-danger)' }
]

/** 兜底业务域：未登记类型归入此处 */
export const OTHER_DOMAIN: Pick<DomainConfig, 'key' | 'label' | 'color'> = {
  key: 'other',
  label: '其他',
  color: 'var(--el-text-color-secondary)'
}

/** 类型 → 业务域 key 的查找表（模块级构建一次） */
const typeToDomain = new Map<string, DomainKey>()
for (const domain of DOMAIN_CONFIGS) {
  for (const type of domain.types) {
    typeToDomain.set(type, domain.key)
  }
}

/** 取待办类型对应的业务域 key，未登记归入 other */
export function getDomainKey(type: string): DomainKey {
  return typeToDomain.get(type) ?? OTHER_DOMAIN.key
}

/** 导航选择：全部 / 某业务域 / 某具体类型 */
export interface DomainSelection {
  /** 选中的业务域 key，'all' 表示全部待办 */
  domain: DomainKey | 'all'
  /** 选中的具体类型，null 表示整个业务域 */
  type: string | null
}

/** 业务域导航节点（含实际出现的类型子项与计数） */
export interface DomainNavNode {
  key: DomainKey
  label: string
  count: number
  /** 导航圆点颜色 */
  color?: string
  children: Array<{ type: string; count: number }>
}

/**
 * 按业务域归组待办，生成左侧导航树。
 * 只保留实际存在待办的业务域与类型，未登记类型汇入「其他」。
 */
export function buildDomainNav(todos: WorkbenchTodo[]): DomainNavNode[] {
  // 统计每种类型的数量
  const typeCount = new Map<string, number>()
  for (const todo of todos) {
    typeCount.set(todo.type, (typeCount.get(todo.type) ?? 0) + 1)
  }

  const nodes: DomainNavNode[] = []
  const claimedTypes = new Set<string>()

  // 已登记业务域
  for (const domain of DOMAIN_CONFIGS) {
    const children: Array<{ type: string; count: number }> = []
    let count = 0
    for (const type of domain.types) {
      const typeTotal = typeCount.get(type)
      if (!typeTotal) continue
      claimedTypes.add(type)
      children.push({ type, count: typeTotal })
      count += typeTotal
    }
    if (count) nodes.push({ key: domain.key, label: domain.label, color: domain.color, count, children })
  }

  // 未登记类型归入「其他」
  const otherChildren: Array<{ type: string; count: number }> = []
  let otherCount = 0
  for (const [type, count] of typeCount) {
    if (claimedTypes.has(type)) continue
    otherChildren.push({ type, count })
    otherCount += count
  }
  if (otherCount) {
    nodes.push({ ...OTHER_DOMAIN, count: otherCount, children: otherChildren })
  }

  return nodes
}

/** 按导航选择过滤待办（业务域 / 具体类型 / 全部），结果已排序 */
export function filterByDomain(todos: WorkbenchTodo[], selection: DomainSelection) {
  const filtered = todos.filter((todo) => {
    if (selection.type) return todo.type === selection.type
    if (selection.domain === 'all') return true
    return getDomainKey(todo.type) === selection.domain
  })
  return sortTodos(filtered)
}

/** Element Plus 标签色类型 */
type ElTagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

/** 业务类型 → 标签色类型映射，未登记类型回退 info */
const typeTagMap: Record<string, ElTagType> = {
  商机跟进: 'warning',
  拜访待办: 'success',
  线索分配: 'info',
  审批任务: 'primary',
  到期预警: 'danger',
  费用处理: 'success',
  标书任务: 'primary',
  投标文件审核: 'primary',
  二次分配: 'danger'
}

/** 取业务类型对应的标签色类型 */
export function getTypeTagType(type: string): ElTagType {
  return typeTagMap[type] ?? 'info'
}

/** 智能视图标识 */
export type SmartView = 'all' | 'today' | 'overdue'

/** 按智能视图过滤待办（在导航筛选结果之上叠加），结果保持原顺序 */
export function filterBySmartView(todos: WorkbenchTodo[], view: SmartView, todayKey: string) {
  switch (view) {
    case 'today':
      return todos.filter((todo) => getDateKey(todo.deadline) === todayKey)
    case 'overdue':
      return todos.filter((todo) => todo.overdue)
    default:
      return todos
  }
}

/** 与登录用户的关系维度：待我处理 / 我派发 / 抄送我 / 全部 */
export type TodoRelation = 'assignee' | 'assigner' | 'cc' | 'all'

/**
 * 按「与我的关系」过滤待办。
 * - assignee：处理人是我（assigneeId===当前用户）
 * - assigner：派发人是我（assignerId===当前用户）
 * - cc：抄送包含我（ccIds 含当前用户）
 * - all：不过滤
 * currentUserId 缺失时（未登录/无 id）除 all 外一律返回空，避免误露他人待办。
 */
export function filterByRelation(
  todos: WorkbenchTodo[],
  relation: TodoRelation,
  currentUserId: number | null | undefined
) {
  if (relation === 'all') return todos
  if (currentUserId == null) return []
  switch (relation) {
    case 'assignee':
      return todos.filter((todo) => todo.assigneeId === currentUserId)
    case 'assigner':
      return todos.filter((todo) => todo.assignerId === currentUserId)
    case 'cc':
      return todos.filter((todo) => Array.isArray(todo.ccIds) && todo.ccIds.includes(currentUserId))
    default:
      return todos
  }
}

/** 时间分组标识：已逾期 / 今日到期 / 更晚 */
export type TimeBucket = 'overdue' | 'today' | 'later'

/** 时间分组结果（顺序即展示顺序，空组不返回） */
export interface TimeGroup {
  bucket: TimeBucket
  label: string
  todos: WorkbenchTodo[]
}

/**
 * 按时间分组待办：逾期 → 今日到期 → 更晚，组内保持传入顺序（通常已排序）。
 * 逾期优先于今日判定：已逾期项即使截止日为今日也归入「已逾期」。
 */
export function groupTodosByTime(todos: WorkbenchTodo[], todayKey: string): TimeGroup[] {
  const overdue: WorkbenchTodo[] = []
  const today: WorkbenchTodo[] = []
  const later: WorkbenchTodo[] = []
  for (const todo of todos) {
    if (todo.overdue) overdue.push(todo)
    else if (getDateKey(todo.deadline) === todayKey) today.push(todo)
    else later.push(todo)
  }
  const groups: TimeGroup[] = [
    { bucket: 'overdue', label: '已逾期', todos: overdue },
    { bucket: 'today', label: '今日到期', todos: today },
    { bucket: 'later', label: '更晚', todos: later }
  ]
  return groups.filter((group) => group.todos.length > 0)
}

/** 业务域概览统计：待处理 / 今日到期 / 已逾期 */
export interface DomainOverview {
  pending: number
  today: number
  overdue: number
}

/** 统计一批待办的概览指标（供导航底部概览区展示） */
export function buildDomainOverview(todos: WorkbenchTodo[], todayKey: string): DomainOverview {
  let today = 0
  let overdue = 0
  for (const todo of todos) {
    if (todo.overdue) overdue++
    else if (getDateKey(todo.deadline) === todayKey) today++
  }
  return { pending: todos.length, today, overdue }
}
