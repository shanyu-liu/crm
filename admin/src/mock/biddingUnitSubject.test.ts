import assert from 'node:assert/strict'
import test from 'node:test'

import {
  addBiddingUnitSubjectMock,
  getBiddingUnitSubjectListMock,
  updateBiddingUnitSubjectStatusMock
} from './biddingUnitSubject'

test('投标单位主体列表支持只查询启用记录', () => {
  const result = getBiddingUnitSubjectListMock({ status: 1, page: 1, pageSize: 100 })
  assert.ok(result.list.length > 0)
  assert.ok(result.list.every((item) => item.status === 1))
})

test('新增并停用投标单位主体后不再出现在启用候选中', () => {
  const created = addBiddingUnitSubjectMock({
    subjectName: '测试投标单位主体',
    dataCode: 'TEST_BIDDER',
    status: 1
  })
  assert.equal(created.status, 1)
  updateBiddingUnitSubjectStatusMock(created.id, 0)
  const enabled = getBiddingUnitSubjectListMock({ status: 1, page: 1, pageSize: 9999 })
  assert.equal(
    enabled.list.some((item) => item.id === created.id),
    false
  )
})
