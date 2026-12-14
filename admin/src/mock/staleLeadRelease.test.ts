import assert from 'node:assert/strict'
import test from 'node:test'

import { getStaleLeadReleaseIds } from './staleLeadRelease'

test('以最后一次跟进创建时间计时，并在达到配置天数时释放', () => {
  const ids = getStaleLeadReleaseIds({
    records: [
      { id: 1, ownerId: 9, createTime: '2026-01-01 00:00:00' },
      { id: 2, ownerId: 9, createTime: '2026-01-01 00:00:00' }
    ],
    follows: [
      { recordId: 1, createTime: '2026-11-01 12:00:00' },
      { recordId: 1, createTime: '2026-11-07 12:00:00' }
    ],
    enabled: true,
    days: 2,
    now: new Date('2026-11-09T12:00:00')
  })

  assert.deepEqual(ids, [1, 2])
})

test('关闭规则、未超时或不符合公海准入条件的记录不会释放', () => {
  const records = [
    { id: 1, ownerId: 9, createTime: '2026-11-01 00:00:00' },
    { id: 2, ownerId: 9, createTime: '2026-11-08 00:00:00' },
    { id: 3, ownerId: null, createTime: '2026-11-01 00:00:00' },
    { id: 4, ownerId: 9, createTime: '2026-11-01 00:00:00', eligible: false }
  ]
  const base = {
    records,
    follows: [],
    days: 2,
    now: new Date('2026-11-09T00:00:00'),
    isEligible: (record: (typeof records)[number]) => record.eligible !== false
  }

  assert.deepEqual(getStaleLeadReleaseIds({ ...base, enabled: false }), [])
  assert.deepEqual(getStaleLeadReleaseIds({ ...base, enabled: true }), [1])
})

test('认领时间晚于跟进/创建时间时以认领时间为计时起点', () => {
  const ids = getStaleLeadReleaseIds({
    records: [
      { id: 1, ownerId: 9, createTime: '2026-01-01 00:00:00', claimTime: '2026-11-08 12:00:00' },
      { id: 2, ownerId: 9, createTime: '2026-01-01 00:00:00', claimTime: '2026-11-01 00:00:00' }
    ],
    follows: [{ recordId: 2, createTime: '2026-11-08 12:00:00' }],
    enabled: true,
    days: 2,
    now: new Date('2026-11-09T12:00:00')
  })

  assert.deepEqual(ids, [])
})

test('最后一次跟进覆盖创建时间，时钟未满阈值时不释放', () => {
  assert.deepEqual(
    getStaleLeadReleaseIds({
      records: [{ id: 5, ownerId: 7, createTime: '2026-01-01 00:00:00' }],
      follows: [{ recordId: 5, createTime: '2026-11-08 12:00:00' }],
      enabled: true,
      days: 1,
      now: new Date('2026-11-09T11:59:59')
    }),
    []
  )
})
