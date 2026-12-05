import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  OPPORTUNITY_ENTRY_HIDDEN_CODES,
  OPPORTUNITY_OWNER_SUMMARY_CODES
} from './opportunityFormConfig'

test('商机新增和转商机填写表单隐藏招投标反写及不存在的行业线字段', () => {
  assert.deepEqual(OPPORTUNITY_ENTRY_HIDDEN_CODES, [
    'relatedTenderUrl',
    'industryLine',
    'ownerDeptName'
  ])
})

test('负责人所属部门与负责人只读信息同组展示', () => {
  assert.deepEqual(OPPORTUNITY_OWNER_SUMMARY_CODES, ['ownerName', 'ownerDeptName', 'ownerCode'])
})
