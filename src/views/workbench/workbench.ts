/** 工作台待办优先级 */
export type TodoPriority = 'high' | 'medium' | 'normal'

/** 工作台待办数据 */
export interface WorkbenchTodo {
  id: number
  type: string
  content: string
  project: string
  deadline: string
  assigner: string
  overdue: boolean
  priority: TodoPriority
  path: string
}

const priorityWeight: Record<TodoPriority, number> = {
  high: 3,
  medium: 2,
  normal: 1
}

/** 优先级归一化：外部数据非法值兜底为 normal，避免渲染/排序异常 */
export function normalizePriority(priority: unknown): TodoPriority {
  return priority === 'high' || priority === 'medium' || priority === 'normal' ? priority : 'normal'
}

/** 从截止时间提取日期键 */
export function getDateKey(deadline: string) {
  return deadline.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? ''
}

/** 按逾期 → 优先级 → 截止时间排序（不改变入参数组） */
export function sortTodos(todos: WorkbenchTodo[]) {
  return [...todos].sort((left, right) => {
    const overdueDiff = Number(right.overdue) - Number(left.overdue)
    if (overdueDiff) return overdueDiff
    const priorityDiff = priorityWeight[right.priority] - priorityWeight[left.priority]
    if (priorityDiff) return priorityDiff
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

/** 业务域标识 */
export type DomainKey = 'opportunity' | 'bidding' | 'approval' | 'finance' | 'warning' | 'other'

/** 业务域定义（顺序即导航展示顺序） */
export interface DomainConfig {
  key: DomainKey
  label: string
  /** 归属该业务域的待办类型集合 */
  types: string[]
}

/**
 * 业务域配置：类型 → 业务域的映射集中在此维护。
 * 未来新增待办类型，只需在对应业务域的 types 中追加一项即可，
 * 未登记的类型会自动归入「其他」，撑住几十种类型的扩展。
 */
export const DOMAIN_CONFIGS: DomainConfig[] = [
  { key: 'opportunity', label: '商机', types: ['商机跟进'] },
  { key: 'bidding', label: '招投标', types: ['投标文件审核', '二次分配', '标书任务'] },
  { key: 'approval', label: '审批', types: ['审批任务'] },
  { key: 'finance', label: '财务', types: ['费用处理'] },
  { key: 'warning', label: '预警', types: ['到期预警'] }
]

/** 兜底业务域：未登记类型归入此处 */
export const OTHER_DOMAIN: Pick<DomainConfig, 'key' | 'label'> = {
  key: 'other',
  label: '其他'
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
    if (count) nodes.push({ ...domain, count, children })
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

/** 优先级显示映射（标签文案与色类型） */
export const priorityDisplay: Record<
  TodoPriority,
  { label: string; tagType: 'danger' | 'warning' | 'info' }
> = {
  high: { label: '高优先级', tagType: 'danger' },
  medium: { label: '中优先级', tagType: 'warning' },
  normal: { label: '普通', tagType: 'info' }
}

/** 业务类型 → 标签色类型映射，未登记类型回退 info */
const typeTagMap: Record<string, ElTagType> = {
  商机跟进: 'warning',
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
export type SmartView = 'all' | 'today' | 'overdue' | 'high'

/** 按智能视图过滤待办（在导航筛选结果之上叠加），结果保持原顺序 */
export function filterBySmartView(todos: WorkbenchTodo[], view: SmartView, todayKey: string) {
  switch (view) {
    case 'today':
      return todos.filter((todo) => getDateKey(todo.deadline) === todayKey)
    case 'overdue':
      return todos.filter((todo) => todo.overdue)
    case 'high':
      return todos.filter((todo) => todo.priority === 'high')
    default:
      return todos
  }
}
