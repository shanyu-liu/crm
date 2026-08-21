import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDomainNav,
  filterByDomain,
  filterBySmartView,
  getDateKey,
  getDomainKey,
  isTodoOverdue,
  sortTodos,
  type WorkbenchTodo
} from './workbench'

// 测试待办数据：无优先级概念，排序仅依赖 overdue 与 deadline
const todos: WorkbenchTodo[] = [
  {
    id: 1,
    type: '商机跟进',
    content: '普通任务',
    project: '项目A',
    deadline: '2026-07-10 18:00',
    assigner: '销售总监',
    overdue: false,
    path: '/opportunity/list'
  },
  {
    id: 2,
    type: '审批任务',
    content: '较早截止任务',
    project: '项目B',
    deadline: '2026-07-10 12:00',
    assigner: '商务总监',
    overdue: false,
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
    path: '/bidding/list'
  },
  {
    id: 4,
    type: '费用处理',
    content: '较晚截止任务',
    project: '项目D',
    deadline: '2026-07-11 10:00',
    assigner: '财务经理',
    overdue: false,
    path: '/bidding/list'
  }
]
test('从截止时间中提取稳定的日期键', () => {
  assert.equal(getDateKey('2026-07-10 18:00'), '2026-07-10')
  assert.equal(getDateKey('非法时间'), '')
})

test('按逾期优先、其次截止时间升序排序，且不改变入参', () => {
  const input = [...todos]
  // 逾期项(id3)置顶，其余按 deadline 升序：id2(12:00) < id1(18:00) < id4(次日)
  assert.deepEqual(
    sortTodos(todos).map((todo) => todo.id),
    [3, 2, 1, 4]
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

test('按业务域与具体类型筛选待办（结果已按逾期/截止排序）', () => {
  // 审批任务含 id2/id3，逾期的 id3 置顶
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

test('智能视图叠加筛选：今日、逾期、全部', () => {
  assert.deepEqual(
    filterBySmartView(todos, 'today', '2026-07-10').map((todo) => todo.id),
    [1, 2]
  )
  assert.deepEqual(
    filterBySmartView(todos, 'overdue', '2026-07-10').map((todo) => todo.id),
    [3]
  )
  assert.equal(filterBySmartView(todos, 'all', '2026-07-10').length, 4)
})
// ==================== 时间分组与概览统计测试 ====================
import { groupTodosByTime, buildDomainOverview } from './workbench'

test('按时间分组：逾期优先，其次今日到期，其余归更晚', () => {
  // id3 逾期 → 已逾期；id1/id2 截止 2026-07-10 → 今日；id4 次日 → 更晚
  const groups = groupTodosByTime(sortTodos(todos), '2026-07-10')
  assert.deepEqual(
    groups.map((group) => group.bucket),
    ['overdue', 'today', 'later']
  )
  assert.deepEqual(
    groups.find((group) => group.bucket === 'overdue')?.todos.map((todo) => todo.id),
    [3]
  )
  assert.deepEqual(
    groups.find((group) => group.bucket === 'today')?.todos.map((todo) => todo.id),
    [2, 1]
  )
  assert.deepEqual(
    groups.find((group) => group.bucket === 'later')?.todos.map((todo) => todo.id),
    [4]
  )
})

test('时间分组：空组不返回', () => {
  const onlyLater: WorkbenchTodo[] = [{ ...todos[3] }]
  const groups = groupTodosByTime(onlyLater, '2026-07-10')
  assert.equal(groups.length, 1)
  assert.equal(groups[0].bucket, 'later')
})

test('业务域概览统计：待处理/今日到期/已逾期', () => {
  const overview = buildDomainOverview(todos, '2026-07-10')
  assert.equal(overview.pending, 4)
  assert.equal(overview.today, 2) // id1/id2
  assert.equal(overview.overdue, 1) // id3
})



