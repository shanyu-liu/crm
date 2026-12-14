import test from 'node:test'
import assert from 'node:assert/strict'
import {
  filterByTimeout,
  getVisitTodoDeadline,
  hasOverdueVisitTodos,
  isTaskOverdue
} from './taskDeadline'

const now = new Date(2026, 10, 10, 12, 0)

test('拜访待办采用精确到分钟的截止时间，完成后不再超时', () => {
  const todos = [
    { dueDate: '2026-11-10 11:59', status: 'pending' },
    { dueDate: '2026-11-10 12:01', status: 'pending' },
    { dueDate: '2026-11-10 09:00', status: 'done' }
  ]
  assert.equal(hasOverdueVisitTodos(todos, now), true)
  assert.equal(hasOverdueVisitTodos(todos.slice(1), now), false)
  assert.equal(getVisitTodoDeadline(todos[0].dueDate), '2026-11-10 11:59')
})

test('只有日期的拜访待办截止时间按当天23:59计算', () => {
  assert.equal(getVisitTodoDeadline('2026-11-10'), '2026-11-10 23:59')
})

test('自带时刻的拜访待办截止时间保持原样', () => {
  assert.equal(getVisitTodoDeadline('2026-11-10 11:59'), '2026-11-10 11:59')
})

test('只有日期的拜访待办：当天18:30不超时，次日00:00超时', () => {
  assert.equal(isTaskOverdue('2026-11-10', 'pending', new Date(2026, 10, 10, 18, 30)), false)
  assert.equal(isTaskOverdue('2026-11-10', 'pending', new Date(2026, 10, 11, 0, 0)), true)
})

test('超时列表筛选可按是和否过滤', () => {
  const items = [{ overdue: true }, { overdue: false }, { overdue: true }]
  assert.equal(filterByTimeout(items, 'all', (x) => x.overdue).length, 3)
  assert.deepEqual(
    filterByTimeout(items, 'yes', (x) => x.overdue),
    [items[0], items[2]]
  )
  assert.deepEqual(
    filterByTimeout(items, 'no', (x) => x.overdue),
    [items[1]]
  )
})
