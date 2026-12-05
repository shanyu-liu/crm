import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  getContractArchiveLabels,
  getContractStatusDisplay,
  matchesContractStatusFilter
} from './contractRules'

test('归档状态独立列分别展示扫描件与原件归档', () => {
  assert.deepEqual(
    getContractArchiveLabels({ archiveScan: '是', archiveOriginal: '否' }),
    ['扫描件已归档']
  )
  assert.deepEqual(
    getContractArchiveLabels({ archiveScan: '否', archiveOriginal: '是' }),
    ['原件已归档']
  )
  assert.deepEqual(
    getContractArchiveLabels({ archiveScan: '是', archiveOriginal: '是' }),
    ['扫描件已归档', '原件已归档']
  )
})

test('扫描件历史状态仍展示扫描件归档，未归档合同显示未归档', () => {
  assert.deepEqual(getContractArchiveLabels({ status: '扫描件已归档' }), ['扫描件已归档'])
  assert.deepEqual(getContractArchiveLabels({ status: '审批通过' }), [])
})

test('合同状态把扫描件归档映射回审批通过', () => {
  assert.equal(getContractStatusDisplay('扫描件已归档'), '审批通过')
  assert.equal(getContractStatusDisplay('审批中'), '审批中')
})

test('筛选审批通过时包含已归档扫描件的合同', () => {
  assert.equal(matchesContractStatusFilter('扫描件已归档', '审批通过'), true)
  assert.equal(matchesContractStatusFilter('审批通过', '审批通过'), true)
  assert.equal(matchesContractStatusFilter('审批中', '审批通过'), false)
})
