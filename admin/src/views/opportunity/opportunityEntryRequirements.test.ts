import assert from 'node:assert/strict'
import test from 'node:test'
import { mockFieldPlacements } from '../../mock/dict/fieldPlacements'
import { OPPORTUNITY_ENTRY_HIDDEN_CODES } from './opportunityFormConfig'

test('商机字段顺序、区域必填、附件和详情编排符合录入要求', () => {
  const placements = mockFieldPlacements.filter(
    (field) =>
      field.menu === 'opportunity' &&
      field.subPage === 'opportunity_detail' &&
      field.subModule === 'basic_info'
  )
  assert.equal(placements.find((field) => field.dictCode === 'businessRegion')?.required, 1)
  // 编排编码带实体前缀，隐藏列表按数据键（记录属性名），两边口径不同
  const placementCodeOf: Record<string, string> = {
    contactAddress: 'opportunityContactAddress',
    detail: 'opportunityDetail'
  }
  for (const code of ['customerGrade', 'contactAddress', 'detail', 'attachments']) {
    const placementCode = placementCodeOf[code] ?? code
    assert.ok(
      placements.some((field) => field.dictCode === placementCode),
      `${code} should be configured`
    )
    assert.ok(!OPPORTUNITY_ENTRY_HIDDEN_CODES.includes(code as never), `${code} should be visible`)
  }
  assert.equal(
    placements.some((field) => field.dictCode === 'ownerDeptName'),
    false
  )
  assert.equal(placements.find((field) => field.dictCode === 'leadLevel')?.orderNum, 1.5)
})
