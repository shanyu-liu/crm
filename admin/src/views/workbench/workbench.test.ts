import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildTypeCounts,
  buildTypeNavItems,
  describeDeadline,
  filterBySmartView,
  getTodoCategory,
  resolveTodoTypes,
  getDateKey,
  isTodoOverdue,
  sortTodos,
  resolveTodoLink,
  resolveApprovalBizLink,
  type WorkbenchTodo
} from './workbench'

// 测试待办数据：排序仅依赖 overdue 与 deadline
const todos: WorkbenchTodo[] = [
  {
    id: 1,
    type: '拜访待办',
    content: '普通任务',
    project: '项目A',
    deadline: '2026-07-10 18:00',
    assigner: '销售总监',
    overdue: false,
    path: '/opportunity/list'
  },
  {
    id: 2,
    type: '费用处理',
    content: '较早截止任务',
    project: '项目B',
    deadline: '2026-07-10 12:00',
    assigner: '商务总监',
    overdue: false,
    path: '/bidding/list'
  },
  {
    id: 3,
    type: '费用处理',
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
    deadline: '2026-07-14 10:00',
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
  assert.deepEqual(
    sortTodos(todos).map((todo) => todo.id),
    [3, 2, 1, 4]
  )
  assert.deepEqual(
    input.map((todo) => todo.id),
    [1, 2, 3, 4]
  )
})

test('根据当前时间动态判断待办是否逾期', () => {
  assert.equal(isTodoOverdue(todos[0], new Date(2026, 6, 10, 18, 1)), true)
  assert.equal(isTodoOverdue(todos[0], new Date(2026, 6, 10, 17, 59)), false)
})

test('逾期判定：截止时间带秒也能识别', () => {
  const withSeconds = { ...todos[0], deadline: '2026-07-10 18:00:00' }
  assert.equal(isTodoOverdue(withSeconds, new Date(2026, 6, 10, 18, 1)), true)
  assert.equal(isTodoOverdue(withSeconds, new Date(2026, 6, 10, 17, 59)), false)
})

test('类型计数：已知类型为 0 也保留，未登记类型追加', () => {
  const counts = buildTypeCounts([...todos, { ...todos[0], id: 9, type: '合同续签' }])
  const byKey = Object.fromEntries(counts.map((item) => [item.key, item.count]))
  assert.equal(byKey['费用处理'], 3)
  // 已删除的无来源类型不再出现在计数里
  assert.equal(byKey['标书任务'], undefined)
  // 到期预警按来源细分，计数落在小类上
  assert.equal(byKey['证照到期'], 0)
  assert.equal(byKey['到期预警'], undefined)
  assert.equal(byKey['合同续签'], 1)
  assert.equal(counts[counts.length - 1].key, '合同续签')
  assert.equal(byKey['审批任务'], undefined)
})

test('待办类型导航按分组汇总，组外类型单独成项', () => {
  const items = buildTypeNavItems([...todos, { ...todos[0], id: 9, type: '合同续签' }])
  const bidding = items.find((item) => item.key === 'group:bidding')
  assert.equal(bidding?.count, 3)
  assert.deepEqual(
    bidding?.children?.map((c) => c.key),
    ['费用处理', '质疑回复', '改进措施']
  )
  const keys = items.map((item) => item.key)
  assert.deepEqual(keys.slice(0, 5), [
    'group:customer',
    'group:clue',
    'group:sales',
    'group:bidding',
    'group:expiry'
  ])
  // 兜底小类「其他预警」无数据时不出现
  const expiry = items.find((item) => item.key === 'group:expiry')
  assert.deepEqual(
    expiry?.children?.map((c) => c.key),
    ['证照到期', '借阅到期', '开标提醒', '费用回款', '投标保证金', '履约保证金', '无合同报备']
  )
  assert.equal(keys[keys.length - 1], '合同续签')
  assert.deepEqual(resolveTodoTypes('group:customer'), ['拜访待办'])
  assert.deepEqual(resolveTodoTypes('group:sales'), ['商机跟进', '二次分配'])
  assert.deepEqual(resolveTodoTypes('费用处理'), ['费用处理'])
})

test('改进措施待办详情打开所属招投标项目的开标复盘页签', () => {
  assert.deepEqual(
    resolveTodoLink({
      sourceType: 'biddingReviewImprovement',
      sourceId: 42,
      path: '/bidding/list'
    }),
    { target: { type: 'bidding', id: 42 }, path: '/bidding/list', tab: 'review' }
  )
})

test('费用回款待办详情打开费用详情的延期记录页签', () => {
  assert.deepEqual(
    resolveTodoLink({
      sourceType: 'biddingFeeRefund',
      sourceId: 13,
      path: '/bidding/fee'
    }),
    { target: { type: 'biddingFee', id: 13 }, path: '/bidding/fee', tab: 'extension' }
  )
})

test('审批业务详情只打开业务抽屉，不把页面路由当成业务详情', () => {
  assert.deepEqual(
    resolveApprovalBizLink({
      bizTarget: { type: 'customer', id: 12 },
      path: '/customer/archive'
    }),
    { target: { type: 'customer', id: 12 } }
  )
  assert.equal(resolveApprovalBizLink({ path: '/contract/blank-draft-approval' }), null)
})

test('无合同报备待办详情打开报备详情抽屉，而不是合同详情', () => {
  assert.deepEqual(
    resolveTodoLink({
      sourceType: 'blankDraftApproval',
      sourceId: 5,
      path: '/contract/blank-draft-approval'
    }),
    {
      target: { type: 'blankDraft', id: 5 },
      path: '/contract/blank-draft-approval',
      tab: undefined
    }
  )
})

test('到期预警按来源细分小类，未登记来源归其他预警', () => {
  const at = (sourceType?: string) => getTodoCategory({ type: '到期预警', sourceType, content: '' })
  assert.equal(at('creditLicense'), '证照到期')
  assert.equal(at('biddingOpen'), '开标提醒')
  assert.equal(at('biddingFeeRefund'), '费用回款')
  assert.equal(at('blankDraftApproval'), '无合同报备')
  // 标书制作/审核计划提醒已下线，残留来源归其他预警
  assert.equal(at('bidDocMaking'), '其他预警')
  assert.equal(at('bidDocReview'), '其他预警')
  assert.equal(at('licenseBorrow'), '借阅到期')
  assert.equal(at(undefined), '其他预警')
  // 跟进提醒按来源分到线索 / 商机两个大类
  const follow = (sourceType?: string) =>
    getTodoCategory({ type: '跟进提醒', sourceType, content: '' })
  assert.equal(follow('opportunityFollow'), '商机跟进')
  assert.equal(follow('clueFollow'), '线索跟进')
  const countsWithoutArchive = buildTypeCounts([
    { ...todos[0], id: 10, type: '合同归档', sourceType: 'contractArchive' }
  ])
  assert.equal(
    countsWithoutArchive.some((item) => item.key === '合同归档'),
    false
  )
  const items = buildTypeNavItems([{ ...todos[0], id: 9, type: '到期预警' }])
  const expiry = items.find((item) => item.key === 'group:expiry')
  assert.equal(expiry?.children?.find((c) => c.key === '其他预警')?.count, 1)
})

test('工作台按保证金类型统计和筛选单笔超期提醒', () => {
  const alerts = [
    { id: 5, sourceType: 'biddingFeeOverdue', content: '投标保证金「FY-1」已超期，请跟进' },
    { id: 6, sourceType: 'biddingFeeOverdue', content: '履约保证金「FY-2」预计回款，已超期' }
  ].map((alert) => ({ ...todos[0], type: '到期预警', ...alert }))

  const expiry = buildTypeNavItems(alerts).find((item) => item.key === 'group:expiry')
  assert.equal(expiry?.count, 2)
  assert.deepEqual(
    expiry?.children?.filter((item) => item.count > 0),
    [
      { key: '投标保证金', label: '投标保证金', count: 1 },
      { key: '履约保证金', label: '履约保证金', count: 1 }
    ]
  )

  const matchingIds = (key: string) => {
    const types = resolveTodoTypes(key)
    return alerts.filter((todo) => types.includes(getTodoCategory(todo))).map((todo) => todo.id)
  }
  assert.deepEqual(matchingIds('投标保证金'), [5])
  assert.deepEqual(matchingIds('履约保证金'), [6])
  assert.deepEqual(matchingIds('group:expiry'), [5, 6])
})

test('截止时间相对说明：逾期天数、今天到期、剩余天数', () => {
  const at = (deadline: string, overdue: boolean) =>
    describeDeadline({ deadline, overdue }, '2026-07-10')
  assert.equal(at('2026-07-07 18:00', true), '逾期 3 天')
  // 当天已过截止时刻：逾期不足一天
  assert.equal(at('2026-07-10 09:00', true), '已逾期')
  assert.equal(at('2026-07-10 18:00', false), '今天到期')
  // 跨月
  assert.equal(at('2026-08-01 18:00', false), '剩 22 天')
  assert.equal(at('非法时间', false), '')
  // 逾期标志滞后（跨零点未刷新）：截止日已过不显示负的剩余天数
  assert.equal(at('2026-07-09 18:00', false), '逾期 1 天')
})

test('快捷视图：今天、逾期、全部', () => {
  const ids = (view: Parameters<typeof filterBySmartView>[1]) =>
    filterBySmartView(todos, view, '2026-07-10').map((todo) => todo.id)
  assert.deepEqual(ids('today'), [1, 2])
  assert.deepEqual(ids('overdue'), [3])
  assert.equal(ids('all').length, 4)
})
