import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDomainNav,
  filterByDomain,
  filterBySmartView,
  getDateKey,
  getDomainKey,
  isTodoOverdue,
  normalizePriority,
  sortTodos,
  type WorkbenchTodo
} from './workbench'

const todos: WorkbenchTodo[] = [
  {
    id: 1,
    type: '商机跟进',
    content: '普通任务',
    project: '项目A',
    deadline: '2026-07-10 18:00',
    assigner: '销售总监',
    overdue: false,
    priority: 'normal',
    path: '/opportunity/list'
  },
  {
    id: 2,
    type: '审批任务',
    content: '高优先级任务',
    project: '项目B',
    deadline: '2026-07-10 12:00',
    assigner: '商务总监',
    overdue: false,
    priority: 'high',
    path: '/bidding/list'
  },
  {
    id: 3,
    type: '审批任务',
    content: '逾期任务',
    project: '项目C',
    deadline: '2026-07-09 09:00',
    assigner: '项目经理',
    overdue: true,
    priority: 'medium',
    path: '/bidding/list'
  },
  {
    id: 4,
    type: '费用处理',
    content: '中优先级任务',
    project: '项目D',
    deadline: '2026-07-11 10:00',
    assigner: '财务经理',
    overdue: false,
    priority: 'medium',
    path: '/bidding/list'
  }
]

test('从截止时间中提取稳定的日期键', () => {
  assert.equal(getDateKey('2026-07-10 18:00'), '2026-07-10')
  assert.equal(getDateKey('非法时间'), '')
})

test('按逾期、优先级、截止时间排序且不改变入参', () => {
  const input = [...todos]
  assert.deepEqual(
    sortTodos(todos).map((todo) => todo.id),
    [3, 2, 4, 1]
  )
  // 不改变原数组顺序
  assert.deepEqual(
    input.map((todo) => todo.id),
    [1, 2, 3, 4]
  )
})

test('根据当前时间动态判断待办是否逾期', () => {
  assert.equal(isTodoOverdue(todos[0], new Date(2026, 6, 10, 18, 1)), true)
  assert.equal(isTodoOverdue(todos[0], new Date(2026, 6, 10, 17, 59)), false)
})

test('优先级归一化：非法值兜底为 normal', () => {
  assert.equal(normalizePriority('high'), 'high')
  assert.equal(normalizePriority('medium'), 'medium')
  assert.equal(normalizePriority('normal'), 'normal')
  assert.equal(normalizePriority('urgent'), 'normal')
  assert.equal(normalizePriority(undefined), 'normal')
  assert.equal(normalizePriority(null), 'normal')
})

test('类型映射到业务域，未登记类型归入其他', () => {
  assert.equal(getDomainKey('商机跟进'), 'opportunity')
  assert.equal(getDomainKey('标书任务'), 'bidding')
  assert.equal(getDomainKey('审批任务'), 'approval')
  assert.equal(getDomainKey('费用处理'), 'finance')
  assert.equal(getDomainKey('未知的新类型'), 'other')
})

test('构建业务域导航树，只保留有待办的域与类型并计数', () => {
  const nav = buildDomainNav(todos)
  const opportunity = nav.find((node) => node.key === 'opportunity')
  const approval = nav.find((node) => node.key === 'approval')
  assert.equal(opportunity?.count, 1)
  assert.equal(approval?.count, 2)
  assert.deepEqual(
    approval?.children.map((child) => child.type),
    ['审批任务']
  )
  // 无待办的业务域不出现
  assert.equal(
    nav.find((node) => node.key === 'warning'),
    undefined
  )
})

test('未登记类型汇入其他业务域', () => {
  const withUnknown: WorkbenchTodo[] = [{ ...todos[0], id: 99, type: '合同续签' }]
  const nav = buildDomainNav(withUnknown)
  const other = nav.find((node) => node.key === 'other')
  assert.equal(other?.count, 1)
  assert.equal(other?.children[0].type, '合同续签')
})

test('按业务域与具体类型筛选待办', () => {
  assert.deepEqual(
    filterByDomain(todos, { domain: 'approval', type: null }).map((todo) => todo.id),
    [3, 2]
  )
  assert.deepEqual(
    filterByDomain(todos, { domain: 'all', type: '费用处理' }).map((todo) => todo.id),
    [4]
  )
  assert.equal(filterByDomain(todos, { domain: 'all', type: null }).length, 4)
})

test('智能视图叠加筛选：今日、逾期、高优先级', () => {
  assert.deepEqual(
    filterBySmartView(todos, 'today', '2026-07-10').map((todo) => todo.id),
    [1, 2]
  )
  assert.deepEqual(
    filterBySmartView(todos, 'overdue', '2026-07-10').map((todo) => todo.id),
    [3]
  )
  assert.deepEqual(
    filterBySmartView(todos, 'high', '2026-07-10').map((todo) => todo.id),
    [2]
  )
  assert.equal(filterBySmartView(todos, 'all', '2026-07-10').length, 4)
})

// ==================== 挂件布局纯函数测试 ====================
import {
  getDefaultLayout,
  validateLayout,
  buildWidgetInstance,
  getAvailableWidgetTypes,
  GRID_COL_NUM,
  VALID_WIDGET_TYPES
} from './composables/useWorkbenchLayout'

test('默认布局包含全部挂件且不超出网格列数', () => {
  const layout = getDefaultLayout()
  assert.equal(layout.length, VALID_WIDGET_TYPES.length)
  for (const item of layout) {
    assert.ok(VALID_WIDGET_TYPES.includes(item.i))
    assert.ok(item.x + item.w <= GRID_COL_NUM)
    assert.ok(item.x >= 0 && item.y >= 0)
  }
})

test('校验布局：非数组或损坏结构回退默认布局', () => {
  assert.deepEqual(validateLayout(null), getDefaultLayout())
  assert.deepEqual(validateLayout('bad'), getDefaultLayout())
  assert.deepEqual(validateLayout(undefined), getDefaultLayout())
})

test('校验布局：过滤非法类型与重复类型', () => {
  const raw = [
    { i: 'stats', x: 0, y: 0, w: 12, h: 2 },
    { i: 'stats', x: 0, y: 2, w: 12, h: 2 }, // 重复
    { i: '不存在的挂件', x: 0, y: 4, w: 4, h: 4 }, // 非法类型
    { i: 'calendar', x: 5, y: 2, w: 4, h: 12 }
  ]
  const result = validateLayout(raw)
  assert.deepEqual(
    result.map((item) => item.i),
    ['stats', 'calendar']
  )
})

test('校验布局：坐标尺寸越界时按元数据 clamp 兜底', () => {
  const raw = [{ i: 'calendar', x: 99, y: -3, w: 99, h: NaN }]
  const [item] = validateLayout(raw)
  assert.equal(item.i, 'calendar')
  // 宽度裁剪到网格列数内，x 保证不越界，y 非法归零，h 回退默认
  assert.ok(item.w <= GRID_COL_NUM)
  assert.ok(item.x >= 0 && item.x + item.w <= GRID_COL_NUM)
  assert.equal(item.y, 0)
  assert.ok(item.h > 0)
})

test('新增挂件落位于当前布局底部', () => {
  const current = [{ i: 'stats' as const, x: 0, y: 0, w: 12, h: 2 }]
  const added = buildWidgetInstance('calendar', current)
  assert.equal(added.i, 'calendar')
  assert.equal(added.y, 2) // 落在 stats 下方
  assert.equal(added.x, 0)
})

test('获取未启用挂件类型', () => {
  const current = [
    { i: 'stats' as const, x: 0, y: 0, w: 12, h: 2 },
    { i: 'calendar' as const, x: 0, y: 2, w: 4, h: 12 }
  ]
  const available = getAvailableWidgetTypes(current)
  assert.ok(!available.includes('stats'))
  assert.ok(!available.includes('calendar'))
  assert.ok(available.includes('todoInbox'))
})
