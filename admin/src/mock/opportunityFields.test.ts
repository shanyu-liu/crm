import assert from 'node:assert/strict'
import { test } from 'node:test'
import { opportunityFields } from './dict/fields/opportunity'
import { mockFieldPlacements } from './dict/fieldPlacements'
import { getOpportunityBiddingLink } from '../views/opportunity/components/opportunityBiddingLink'

test('商机基本信息编排移除所属部门和商机获取日期', () => {
  const codes = opportunityFields.map((field) => field.dictCode)
  const opportunityPlacements = mockFieldPlacements.filter(
    (field) => field.menu === 'opportunity' && field.subPage === 'opportunity_detail'
  )
  assert.equal(codes.includes('deptId'), false)
  assert.equal(codes.includes('leadObtainDate'), false)
  assert.equal(
    opportunityPlacements.some((field) => field.dictCode === 'deptId'),
    false
  )
  assert.equal(
    opportunityPlacements.some((field) => field.dictCode === 'leadObtainDate'),
    false
  )
})

test('负责人所属部门不作为商机录入字段，线索详情仍可查看', async () => {
  const { clueFields } = await import('./dict/fields/clue')
  assert.ok(!opportunityFields.some((field) => field.dictCode === 'ownerDeptName'))
  const { OPPORTUNITY_ENTRY_HIDDEN_CODES } =
    await import('../views/opportunity/opportunityFormConfig')
  assert.ok(OPPORTUNITY_ENTRY_HIDDEN_CODES.includes('ownerDeptName'))
  assert.ok(clueFields.some((field) => field.dictCode === 'ownerDeptName'))
  assert.ok(
    mockFieldPlacements.some(
      (field) =>
        field.menu === 'clue' &&
        field.subPage === 'clue_list' &&
        field.subModule === 'clue_detail' &&
        field.dictCode === 'ownerDeptName'
    )
  )
})

test('线索基本信息位置包含非必填附件字段', async () => {
  const { clueFields } = await import('./dict/fields/clue')
  assert.ok(clueFields.some((field) => field.dictCode === 'attachments'))
  assert.ok(
    mockFieldPlacements.some(
      (field) =>
        field.menu === 'clue' &&
        field.subPage === 'clue_list' &&
        field.subModule === 'clue_basic' &&
        field.dictCode === 'attachments' &&
        field.required === 0
    )
  )
})

test('商机详情的关联字段显示为招投标项目', () => {
  const field = opportunityFields.find((item) => item.dictCode === 'relatedTenderUrl')
  assert.equal(field?.dictName, '招投标项目')
  const listField = mockFieldPlacements.find(
    (item) =>
      item.menu === 'bidding' &&
      item.subPage === 'bidding_assign' &&
      item.dictCode === 'relatedTenderUrl'
  )
  assert.equal(listField?.columnLabel, '招投标项目')
})

test('招投标项目字段使用关联项目名称和 ID，没有关联时不生成链接', () => {
  assert.deepEqual(
    getOpportunityBiddingLink({ biddingId: 42, biddingName: '滨江改造项目', biddingCode: 'ZB-42' }),
    { id: 42, label: '滨江改造项目' }
  )
  assert.equal(getOpportunityBiddingLink({ biddingId: null, biddingName: null }), null)
})
