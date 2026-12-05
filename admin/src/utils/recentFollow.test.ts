import assert from 'node:assert/strict'
import test from 'node:test'

import { getLatestFollowTime, matchesFollowTimeRange } from './recentFollow'

test('取跟进记录中最新的跟进时间，忽略空时间', () => {
  assert.equal(
    getLatestFollowTime([
      { createTime: '2026-08-06 14:20:00' },
      { createTime: '2026-08-08 09:00:00' },
      { createTime: '' }
    ]),
    '2026-08-08 09:00:00'
  )
  assert.equal(getLatestFollowTime([]), null)
})

test('按最近跟进时间范围筛选，空值不命中范围', () => {
  assert.equal(matchesFollowTimeRange('2026-08-08 09:00:00', '2026-08-08', '2026-08-08'), true)
  assert.equal(matchesFollowTimeRange(null, '2026-08-01', '2026-08-31'), false)
})
