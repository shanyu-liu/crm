import assert from 'node:assert/strict'
import test from 'node:test'
import { getApprovalSummaryText } from './approvalSummary'

test('移除摘要中重复的客户单位名称并保留后续说明', () => {
  assert.equal(
    getApprovalSummaryText(
      '客户单位：南方电网广东电网公司；命中 2 条重复商机',
      '南方电网广东电网公司'
    ),
    '命中 2 条重复商机'
  )
})

test('纯客户单位摘要被移除，其他摘要保持可见', () => {
  assert.equal(getApprovalSummaryText('南方电网广东电网公司', '南方电网广东电网公司'), '')
  assert.equal(
    getApprovalSummaryText('招标文件费 600 元', '南方电网广东电网公司'),
    '招标文件费 600 元'
  )
})

test('只清理完整客户名称，不误删相似名称摘要', () => {
  assert.equal(
    getApprovalSummaryText('客户单位：南方电网公司补充说明', '南方电网'),
    '客户单位：南方电网公司补充说明'
  )
})
