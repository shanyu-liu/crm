import assert from 'node:assert/strict'
import test from 'node:test'
import {
  approvalWithdrawalKey,
  getApprovalWithdrawalMock,
  markApprovalWithdrawnMock
} from './withdrawState'

test('撤回状态按审批来源和申请单主键保存，并记录操作人', () => {
  const key = approvalWithdrawalKey('customer', 901)
  assert.equal(getApprovalWithdrawalMock(key), undefined)

  const record = markApprovalWithdrawnMock(key, { id: 7, name: '张三' })
  assert.equal(record.key, key)
  assert.deepEqual(record.operator, { id: 7, name: '张三' })
  assert.equal(getApprovalWithdrawalMock(key)?.operator.name, '张三')
})
