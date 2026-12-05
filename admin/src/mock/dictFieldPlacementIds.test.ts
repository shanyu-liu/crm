import assert from 'node:assert/strict'
import test from 'node:test'

import { mockFieldPlacements } from './dict/fieldPlacements'

test('字段位置绑定 ID 在所有页面间全局唯一', () => {
  const ids = mockFieldPlacements.map(({ id }) => id)

  assert.equal(new Set(ids).size, ids.length)
})

test('开标质疑列表包含创建人和创建时间', () => {
  const challengeFields = mockFieldPlacements.filter(
    (field) => field.subModule === 'challenge_column'
  )
  assert.ok(challengeFields.some((field) => field.dictCode === 'creatorName'))
  assert.ok(challengeFields.some((field) => field.dictCode === 'createTime'))
})

test('竞对信息列表的创建人和创建时间相邻显示', () => {
  const competitorFields = mockFieldPlacements.filter(
    (field) => field.subModule === 'competitor_column'
  )
  const creator = competitorFields.find((field) => field.dictCode === 'creatorName')
  const createdAt = competitorFields.find((field) => field.dictCode === 'createTime')

  assert.ok(creator)
  assert.ok(createdAt)
  assert.equal(createdAt.orderNum, creator.orderNum + 1)
})
