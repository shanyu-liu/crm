import assert from 'node:assert/strict'
import test from 'node:test'
import { getCostEstimationAction } from './costEstimationAction'

test('审批中保留置灰的重新测算按钮并提供悬停提示', () => {
  assert.deepEqual(
    getCostEstimationAction({ readonly: false, hasPendingApproval: true, fileCount: 3 }),
    {
      visible: true,
      disabled: true,
      label: '重新测算',
      tooltip: '成本测算审批还没结束，审批完成后再重新测算成本'
    }
  )
})

test('无审批时按钮可用且根据版本数显示对应文案', () => {
  assert.deepEqual(
    getCostEstimationAction({ readonly: false, hasPendingApproval: false, fileCount: 0 }),
    { visible: true, disabled: false, label: '发起测算', tooltip: '' }
  )
  assert.deepEqual(
    getCostEstimationAction({ readonly: false, hasPendingApproval: false, fileCount: 1 }),
    { visible: true, disabled: false, label: '重新测算', tooltip: '' }
  )
})

test('只读详情不展示成本测算操作按钮', () => {
  assert.deepEqual(
    getCostEstimationAction({ readonly: true, hasPendingApproval: true, fileCount: 1 }),
    { visible: false, disabled: true, label: '重新测算', tooltip: '' }
  )
})
