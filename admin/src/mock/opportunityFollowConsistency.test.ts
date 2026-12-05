import assert from 'node:assert/strict'
import test from 'node:test'
import { hasOpportunityFollowPlan } from './opportunityDomain'

test('商机跟进提醒计划必须关联到已有跟进记录', () => {
  const follow = { opportunityId: 21, nextFollowTime: '2026-07-09 09:00:00' }

  assert.equal(hasOpportunityFollowPlan(21, follow.nextFollowTime, [follow]), true)
  assert.equal(hasOpportunityFollowPlan(21, follow.nextFollowTime, []), false)
  assert.equal(
    hasOpportunityFollowPlan(21, follow.nextFollowTime, [{ ...follow, opportunityId: 22 }]),
    false
  )
  assert.equal(hasOpportunityFollowPlan(21, '2026-07-10 09:00:00', [follow]), false)
})

test('历史计划不能在最新跟进未设置计划时继续触发提醒', () => {
  const follows = [
    {
      id: 1,
      opportunityId: 21,
      followType: '电话',
      nextFollowTime: '2026-07-09 09:00:00',
      createTime: '2026-07-01 09:00:00'
    },
    {
      id: 2,
      opportunityId: 21,
      followType: '拜访',
      nextFollowTime: null,
      createTime: '2026-07-09 09:00:00'
    }
  ]

  assert.equal(hasOpportunityFollowPlan(21, '2026-07-09 09:00:00', follows), false)
})

test('状态调整记录不覆盖最近一次实际跟进计划', () => {
  const follows = [
    {
      id: 1,
      opportunityId: 21,
      followType: '电话',
      nextFollowTime: '2026-07-12 09:00:00',
      createTime: '2026-07-10 09:00:00'
    },
    {
      id: 2,
      opportunityId: 21,
      followType: '状态调整',
      nextFollowTime: null,
      createTime: '2026-07-11 09:00:00'
    }
  ]

  assert.equal(hasOpportunityFollowPlan(21, '2026-07-12 09:00:00', follows), true)
})
