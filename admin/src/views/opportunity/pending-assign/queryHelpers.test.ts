import assert from 'node:assert/strict'
import test from 'node:test'
import type { PendingAssignFilterForm } from './exportConfig'
import { buildPendingAssignQuery } from './queryHelpers'

/** 构造一份全部条件留空的筛选表单，用例按需覆盖 */
function emptyForm(): PendingAssignFilterForm {
  return {
    code: '',
    name: '',
    customerName: '',
    regionPath: [],
    stage: undefined,
    source: undefined,
    leadLevel: undefined,
    businessType: undefined,
    creatorId: undefined,
    ownerIds: [],
    assignStatus: undefined,
    createTimeRange: undefined
  }
}

test('商机分配：所在区域有值时原样透传，为空或缺失时视为不限', () => {
  // Arrange：只填所在区域，其余条件留空
  const form: PendingAssignFilterForm = { ...emptyForm(), regionPath: ['广东省', '深圳市'] }
  // 旧会话里可能没有该字段，模拟缺失场景
  const legacyForm = { ...form, regionPath: undefined } as unknown as PendingAssignFilterForm

  // Act
  const withRegion = buildPendingAssignQuery(form)
  const emptyRegion = buildPendingAssignQuery({ ...form, regionPath: [] })
  const missingRegion = buildPendingAssignQuery(legacyForm)

  // Assert
  assert.deepEqual(withRegion.regionPath, ['广东省', '深圳市'])
  assert.equal(emptyRegion.regionPath, undefined)
  assert.equal(missingRegion.regionPath, undefined)
})

test('商机分配：负责人多选与创建时间等条件按原口径组装，且不含分页参数', () => {
  // Arrange
  const form: PendingAssignFilterForm = {
    ...emptyForm(),
    name: '探针',
    ownerIds: [3, 5],
    assignStatus: 1,
    createTimeRange: ['2026-01-01', '2026-12-31']
  }

  // Act
  const query = buildPendingAssignQuery(form)

  // Assert
  assert.equal(query.name, '探针')
  assert.equal(query.code, undefined)
  assert.deepEqual(query.ownerIds, [3, 5])
  assert.equal(buildPendingAssignQuery({ ...form, ownerIds: [] }).ownerIds, undefined)
  assert.equal(query.assignStatus, 1)
  assert.equal(query.startTime, '2026-01-01')
  assert.equal(query.endTime, '2026-12-31')
  assert.equal('page' in query, false)
})
