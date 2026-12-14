import assert from 'node:assert/strict'
import test from 'node:test'
import { buildOpportunityQuery, type OpportunityFilterForm } from './listHelpers'

test('列表与导出共用查询参数：转化状态等筛选条件不漏传', () => {
  const form: OpportunityFilterForm = {
    code: '',
    name: '探针',
    customerName: '',
    regionPath: [],
    stage: 1,
    source: undefined,
    convertStatus: 'pending',
    leadLevel: 'A',
    ownerIds: [3, 5],
    creatorId: undefined,
    dateRange: ['2026-01-01', '2026-12-31'],
    recentFollowDateRange: []
  }
  const query = buildOpportunityQuery(form)
  assert.equal(query.convertStatus, 'pending')
  assert.equal(query.name, '探针')
  assert.equal(query.code, undefined)
  assert.equal(query.startTime, '2026-01-01')
  assert.equal(query.endTime, '2026-12-31')
  assert.equal(query.recentFollowStartTime, undefined)
  assert.equal('page' in query, false)
  // 负责人多选：数组原样透传；空数组视为不限，转为 undefined
  assert.deepEqual(query.ownerIds, [3, 5])
  assert.equal(buildOpportunityQuery({ ...form, ownerIds: [] }).ownerIds, undefined)
})

test('所在区域有值时原样透传，为空或缺失时视为不限', () => {
  // Arrange：只填所在区域，其余条件留空
  const form: OpportunityFilterForm = {
    code: '',
    name: '',
    customerName: '',
    regionPath: ['广东省', '深圳市'],
    stage: undefined,
    source: undefined,
    convertStatus: undefined,
    leadLevel: undefined,
    ownerIds: [],
    creatorId: undefined,
    dateRange: [],
    recentFollowDateRange: []
  }
  // 旧会话里可能没有该字段，模拟缺失场景
  const legacyForm = { ...form, regionPath: undefined } as unknown as OpportunityFilterForm

  // Act
  const withRegion = buildOpportunityQuery(form)
  const emptyRegion = buildOpportunityQuery({ ...form, regionPath: [] })
  const missingRegion = buildOpportunityQuery(legacyForm)

  // Assert
  assert.deepEqual(withRegion.regionPath, ['广东省', '深圳市'])
  assert.equal(emptyRegion.regionPath, undefined)
  assert.equal(missingRegion.regionPath, undefined)
})
