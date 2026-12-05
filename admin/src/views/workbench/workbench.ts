import type { ApprovalTask, BizTarget, BizTargetType } from '@/api/approvalCenter'

/** 工作台待办数据 */
export interface WorkbenchTodo {
  id: number
  status?: 1 | 2 | 3 | 4
  displayStatus?: string
  readOnly?: boolean
  type: string
  content: string
  project: string
  customerName?: string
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
  copiedToMe?: boolean
  /** 来源业务类型（如 'visit' 表示拜访待办，支持就地填写反馈） */
  sourceType?: string
  /** 来源业务主记录 ID */
  sourceId?: number
  /** 来源业务子项 ID */
  sourceTodoId?: number
  /** 处理人姓名，用于详情展示 */
  assigneeName?: string
  /** 处理人工号，与 assigneeName 成对展示 */
  assigneeCode?: string
  /** 创建时间，用于合成处理记录时间轴 */
  createTime?: string
}

/** 工作台客户单位列：只展示明确关联的客户名称，不用项目名称回填 */
export function getTodoCustomerUnitName(customerName?: string | null) {
  return customerName?.trim() || '-'
}

/**
 * 「查看详情」去向：target 存在时工作台内直接弹出业务详情抽屉；
 * 没有对应详情抽屉的来源（材料、报备等）退化为跳 path 业务页面
 */
export interface BizLink {
  target?: BizTarget | null
  path?: string
  /** 打开业务详情时预先选中的页签（如招投标的开标复盘） */
  tab?: string
}

/** 审批详情只允许打开业务对象抽屉，不能把业务模块路由作为详情目标。 */
export function resolveApprovalBizLink(
  task: Pick<ApprovalTask, 'bizTarget' | 'path'>
): BizLink | null {
  return task.bizTarget ? { target: task.bizTarget } : null
}

/** 待办来源类型 → 工作台可弹出的业务详情抽屉（拜访待办另有「查看拜访」专用入口） */
const TODO_SOURCE_TARGET: Record<string, BizTargetType> = {
  // 拜访待办直接打开对应拜访记录抽屉
  visit: 'visit',
  bidding: 'bidding',
  opportunity: 'opportunity',
  biddingFeeInvoice: 'biddingFee',
  biddingFeeRefund: 'biddingFee',
  biddingFeeOverdue: 'biddingFee',
  contract: 'contract',
  contractFiling: 'contract',
  blankDraftApproval: 'blankDraft',
  contractSign: 'contract',
  contractSigning: 'contract',
  customer: 'customer',
  creditLicense: 'creditLicense',
  biddingOpen: 'bidding',
  biddingChallenge: 'bidding',
  biddingReviewImprovement: 'bidding',
  // 计划时间类待办：标书没有独立详情抽屉，sourceId 存所属招投标项目
  opportunityFollow: 'opportunity',
  clueFollow: 'clue',
  bidDocMaking: 'bidding',
  bidDocReview: 'bidding',
  licenseBorrow: 'creditLicense'
}

/**
 * 待办 → 关联业务对象：按来源类型 + 来源主键定位，供「查看详情」直接弹出业务详情抽屉；
 * 无关联（或来源无详情抽屉）返回 null，由调用方退化处理
 */
export function resolveTodoTarget(
  todo: Pick<WorkbenchTodo, 'sourceType' | 'sourceId'>
): BizTarget | null {
  const type = todo.sourceType ? TODO_SOURCE_TARGET[todo.sourceType] : undefined
  const id = Number(todo.sourceId)
  return type && Number.isFinite(id) && id > 0 ? { type, id } : null
}

/** 待办来源类型 → 详情抽屉里需要直接定位的页签（未登记的来源落在抽屉默认页签） */
const TODO_SOURCE_TAB: Record<string, string> = {
  biddingChallenge: 'review',
  biddingReviewImprovement: 'review',
  // 回款待办的内容是回款日延期，直接落在费用详情的「延期记录」页签
  biddingFeeRefund: 'extension'
}

/** 待办详情链接：除业务对象外，补充需要直接定位的业务页签。 */
export function resolveTodoLink(
  todo: Pick<WorkbenchTodo, 'sourceType' | 'sourceId' | 'path'>
): BizLink | null {
  const target = resolveTodoTarget(todo)
  if (target) {
    return {
      target,
      path: todo.path,
      tab: todo.sourceType ? TODO_SOURCE_TAB[todo.sourceType] : undefined
    }
  }
  return todo.path ? { path: todo.path } : null
}

/** 从截止时间提取日期键 */
export function getDateKey(deadline: string) {
  return deadline.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? ''
}

/** 日期 → YYYY-MM-DD */
export function formatDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 按逾期 → 截止时间排序（不改变入参数组）；逾期优先、其次按截止时间升序 */
export function sortTodos(todos: WorkbenchTodo[]) {
  return [...todos].sort((left, right) => {
    const overdueDiff = Number(right.overdue) - Number(left.overdue)
    if (overdueDiff) return overdueDiff
    return left.deadline.localeCompare(right.deadline)
  })
}

/** 根据当前时间判断待办是否逾期 */
export function isTodoOverdue(
  todo: Pick<WorkbenchTodo, 'deadline'> & Partial<Pick<WorkbenchTodo, 'status'>>,
  now: Date
) {
  // 工作台只把待处理状态计入逾期；已完成、已忽略、已作废均立即退出逾期视图。
  if (todo.status != null && todo.status !== 1) return false
  // 兼容带秒的截止时间（nowDateTime、跟进时间等来源都带秒）：秒不参与逾期判定，可选匹配后丢弃
  const match = todo.deadline.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2})(?::\d{2})?)?$/)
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

const BID_BOND_CATEGORY = '投标保证金'
const PERFORMANCE_BOND_CATEGORY = '履约保证金'
const BLANK_DRAFT_APPROVAL_CATEGORY = '无合同报备'

/** 「到期预警」按来源细分的小类；来源未登记的归「其他预警」 */
const EXPIRY_CATEGORY_BY_SOURCE: Record<string, string> = {
  creditLicense: '证照到期',
  biddingOpen: '开标提醒',
  biddingFeeRefund: '费用回款',
  blankDraftApproval: BLANK_DRAFT_APPROVAL_CATEGORY,
  bidDocMaking: '标书制作',
  bidDocReview: '标书审核',
  licenseBorrow: '借阅到期'
}
const EXPIRY_OTHER = '其他预警'

/** 「跟进提醒」按来源细分的小类：商机与线索各归各的大类 */
const FOLLOW_CATEGORY_BY_SOURCE: Record<string, string> = {
  opportunityFollow: '商机跟进',
  clueFollow: '线索跟进'
}

/** 待办所属小类：到期预警、跟进提醒按来源细分，其余类型即小类本身 */
export function getTodoCategory(todo: Pick<WorkbenchTodo, 'type' | 'sourceType' | 'content'>) {
  if (todo.type === '跟进提醒') return FOLLOW_CATEGORY_BY_SOURCE[todo.sourceType ?? ''] ?? todo.type
  if (todo.type !== '到期预警') return todo.type
  // 两种保证金的单笔超期提醒共用来源，提醒内容以费用类型开头。
  if (todo.sourceType === 'biddingFeeOverdue') {
    return todo.content.startsWith(PERFORMANCE_BOND_CATEGORY)
      ? PERFORMANCE_BOND_CATEGORY
      : BID_BOND_CATEGORY
  }
  return EXPIRY_CATEGORY_BY_SOURCE[todo.sourceType ?? ''] ?? EXPIRY_OTHER
}

/** 小类展示顺序：已知小类按此排，未登记的追加在后 */
export const TODO_TYPE_ORDER = [
  '拜访待办',
  '线索跟进',
  '商机跟进',
  '二次分配',
  '费用处理',
  '标书制作',
  '标书审核',
  '质疑回复',
  '改进措施',
  '证照到期',
  '借阅到期',
  '开标提醒',
  '费用回款',
  BID_BOND_CATEGORY,
  PERFORMANCE_BOND_CATEGORY,
  BLANK_DRAFT_APPROVAL_CATEGORY
]

/** 按小类统计待办数量（已知小类即使为 0 也保留，未登记的有数据才出现） */
export function buildTypeCounts(todos: WorkbenchTodo[]) {
  const counts = new Map<string, number>(TODO_TYPE_ORDER.map((type) => [type, 0]))
  for (const todo of todos) {
    if (todo.type === '合同归档' || todo.sourceType === 'contractArchive') continue
    const category = getTodoCategory(todo)
    counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  return [...counts].map(([type, count]) => ({ key: type, label: type, count }))
}

/** 待办大类（key 带 group: 前缀与小类区分）；未入组的小类作为一级项单独展示 */
export const TODO_TYPE_GROUPS: Array<{ key: string; label: string; types: string[] }> = [
  { key: 'group:customer', label: '客户', types: ['拜访待办'] },
  { key: 'group:clue', label: '线索', types: ['线索跟进'] },
  { key: 'group:sales', label: '商机', types: ['商机跟进', '二次分配'] },
  {
    key: 'group:bidding',
    label: '招投标',
    types: ['费用处理', '标书制作', '标书审核', '质疑回复', '改进措施']
  },
  {
    key: 'group:expiry',
    label: '到期预警',
    types: [
      '证照到期',
      '借阅到期',
      '开标提醒',
      '费用回款',
      BID_BOND_CATEGORY,
      PERFORMANCE_BOND_CATEGORY,
      BLANK_DRAFT_APPROVAL_CATEGORY,
      EXPIRY_OTHER
    ]
  }
]

/** 导航项（分组带 children） */
export interface TodoTypeNavItem {
  key: string
  label: string
  count: number
  children?: TodoTypeNavItem[]
}

/** 按大类组装待办类型导航：大类计数为组内小类之和，组外小类按原顺序跟在其后 */
export function buildTypeNavItems(todos: WorkbenchTodo[]): TodoTypeNavItem[] {
  const counts = buildTypeCounts(todos)
  const byKey = new Map(counts.map((item) => [item.key, item]))
  const grouped = new Set(TODO_TYPE_GROUPS.flatMap((g) => g.types))
  const groups = TODO_TYPE_GROUPS.map((group) => {
    // 兜底小类「其他预警」只在有数据时出现
    const children = group.types
      .map((type) => byKey.get(type) ?? { key: type, label: type, count: 0 })
      .filter((child) => child.key !== EXPIRY_OTHER || child.count > 0)
    const count = children.reduce((sum, c) => sum + c.count, 0)
    return { key: group.key, label: group.label, count, children }
  })
  return [...groups, ...counts.filter((item) => !grouped.has(item.key))]
}

/** 导航选中值 → 匹配的小类集合（大类展开为组内小类），与 getTodoCategory 比对 */
export function resolveTodoTypes(key: string): string[] {
  return TODO_TYPE_GROUPS.find((g) => g.key === key)?.types ?? [key]
}

/** Element Plus 标签色类型 */
type ElTagType = 'primary' | 'success' | 'warning' | 'danger' | 'info'

/** 业务类型 → 标签色类型映射，未登记类型回退 info */
const typeTagMap: Record<string, ElTagType> = {
  拜访待办: 'success',
  到期预警: 'danger',
  费用处理: 'success',
  二次分配: 'danger',
  跟进提醒: 'warning'
}

/** 取业务类型对应的标签色类型 */
export function getTypeTagType(type: string): ElTagType {
  return typeTagMap[type] ?? 'info'
}

/** 快捷视图：全部 / 今天 / 逾期 */
export type SmartView = 'all' | 'today' | 'overdue'

/** 按快捷视图过滤待办，结果保持原顺序 */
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

/** 与登录用户的关系维度：我负责 / 我指派 / 抄送我 / 全部 */
export type TodoRelation = 'assignee' | 'assigner' | 'cc' | 'all'

/**
 * 按「与我的关系」过滤待办。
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
      return todos.filter((todo) => todo.copiedToMe ?? Boolean(todo.ccIds?.includes(currentUserId)))
    default:
      return todos
  }
}

/**
 * 截止时间的相对说明：逾期显示「逾期 N 天」（不足一天为「已逾期」），
 * 今天到期为「今天到期」，其余为「剩 N 天」；截止时间无法解析时返回空串
 */
export function describeDeadline(
  todo: Pick<WorkbenchTodo, 'deadline' | 'overdue'>,
  todayKey: string
): string {
  const key = getDateKey(todo.deadline)
  if (!key) return ''
  const days = Math.round(
    (new Date(key + 'T00:00:00').getTime() - new Date(todayKey + 'T00:00:00').getTime()) /
      86_400_000
  )
  if (todo.overdue) return days < 0 ? `逾期 ${-days} 天` : '已逾期'
  // 逾期标志由上游另算，跨零点未刷新时可能滞后：截止日已过仍按逾期说明，不出现「剩 -N 天」
  if (days < 0) return `逾期 ${-days} 天`
  return days === 0 ? '今天到期' : `剩 ${days} 天`
}
