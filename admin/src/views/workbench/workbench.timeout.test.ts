import test from 'node:test'
import assert from 'node:assert/strict'
import { isTodoOverdue } from './workbench'

test('已完成的工作台待办即使截止时间已过也不再显示逾期', () => {
  const due = { deadline: '2026-11-10 11:59', status: 2 }
  assert.equal(isTodoOverdue(due as any, new Date(2026, 10, 10, 12, 0)), false)
})

test('工作台按截止分钟计算逾期临界点', () => {
  const due = { deadline: '2026-11-10 12:00', status: 1 }
  assert.equal(isTodoOverdue(due as any, new Date(2026, 10, 10, 12, 0)), false)
  assert.equal(isTodoOverdue(due as any, new Date(2026, 10, 10, 12, 1)), true)
})
