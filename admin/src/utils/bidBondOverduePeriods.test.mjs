import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  bondPeriodContaining,
  completedBondPeriods,
  summarizeBondBalances
} from './bidBondOverduePeriods.ts'

test('按延期审批日期归入自然月和自然季度', () => {
  assert.equal(bondPeriodContaining('2026-10-01', 'month').key, '2026-10')
  const quarter = bondPeriodContaining('2026-10-01', 'quarter')
  assert.equal(quarter.key, '2026-Q4')
  assert.equal(quarter.end, '2026-12-31')
})

test('自然月和季度跨年正确，季度末月的月报与季报截止日相同', () => {
  const { month, quarter } = completedBondPeriods('2027-01-01')
  assert.deepEqual(month, {
    key: '2026-12',
    kind: 'month',
    end: '2026-12-31'
  })
  assert.deepEqual(quarter, { ...month, key: '2026-Q4', kind: 'quarter' })
})

test('按超期天数边界汇总笔数和金额，使用分累计', () => {
  assert.deepEqual(
    summarizeBondBalances([
      { overdueDays: 30, balance: 0.1 },
      { overdueDays: 31, balance: 0.2 },
      { overdueDays: 90, balance: 0.3 },
      { overdueDays: 91, balance: 0.4 }
    ]),
    { count: 4, balance: 1, within30: 0.1, within90: 0.5, over90: 0.4 }
  )
})
