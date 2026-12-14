import assert from 'node:assert/strict'
import test from 'node:test'

import {
  assertOpportunityConvertUnlocked,
  isBiddingAssignEligible,
  opportunityConvertStateOf,
  resolveOpportunityOwnerOnCreate
} from './opportunityDomain'

test('商机创建负责人始终取当前创建人，不读取自动分配规则', () => {
  assert.deepEqual(
    resolveOpportunityOwnerOnCreate({ ownerId: 205, ownerName: '张伟' }, 1, '超级管理员'),
    { ownerId: 1, ownerName: '超级管理员', assignStatus: 2 }
  )
})

test('创建人无人员档案时商机无负责人，分配状态为待分配', () => {
  assert.deepEqual(resolveOpportunityOwnerOnCreate({}, null, '市场专员'), {
    ownerId: null,
    ownerName: '',
    assignStatus: 1
  })
})

test('商机转化状态按已转招投标、审批中、已驳回、已撤回和未发起派生', () => {
  assert.equal(opportunityConvertStateOf({ stage: 4 }), 'converted')
  assert.equal(opportunityConvertStateOf({ stage: 3, convertApprovalStatus: '审批中' }), 'pending')
  assert.equal(opportunityConvertStateOf({ stage: 3, convertApprovalStatus: '已驳回' }), 'rejected')
  assert.equal(
    opportunityConvertStateOf({ stage: 3, convertApprovalStatus: '已撤回' }),
    'withdrawn'
  )
  assert.equal(opportunityConvertStateOf({ stage: 3 }), 'none')
})

test('转招投标审批中锁定商机编辑、状态调整和负责人分配', () => {
  const opportunity = { convertApprovalStatus: '审批中' }

  assert.throws(() => assertOpportunityConvertUnlocked(opportunity, '编辑'), /审批中，不可编辑/)
  assert.throws(
    () => assertOpportunityConvertUnlocked(opportunity, '调整状态'),
    /审批中，不可调整状态/
  )
  assert.throws(() => assertOpportunityConvertUnlocked(opportunity, '分配'), /审批中，不可分配/)
})

test('仅已通过转化并标记待分配的商机进入招投标分配队列', () => {
  assert.equal(isBiddingAssignEligible({ stage: 3, biddingAssignStatus: undefined }), false)
  assert.equal(isBiddingAssignEligible({ stage: 3, biddingAssignStatus: '待分配' }), false)
  assert.equal(isBiddingAssignEligible({ stage: 4, biddingAssignStatus: '待分配' }), true)
  assert.equal(isBiddingAssignEligible({ stage: 4, biddingAssignStatus: '已分配' }), true)
  assert.equal(isBiddingAssignEligible({ stage: 4, biddingAssignStatus: '已立项' }), true)
})
