import assert from 'node:assert/strict'
import test from 'node:test'
import {
  hasOpportunitySourceClue,
  sourceClueDisplay,
  hasOpportunitySourceRef
} from './opportunityTrace'

test('来源为线索转化但只有来源线索名称时也应展示来源线索', () => {
  const detail = { source: 5, sourceClueName: '北京数字政务服务中心' }

  assert.equal(hasOpportunitySourceClue(detail), true)
  assert.equal(sourceClueDisplay(detail), '北京数字政务服务中心')
})

test('来源线索优先展示名称并保留编号兜底', () => {
  assert.equal(
    sourceClueDisplay({ source: 5, sourceClueCode: 'XS-202611-0004-A' }),
    'XS-202611-0004-A'
  )
  assert.equal(sourceClueDisplay({ source: 5, sourceClueId: 4 }), '线索 #4')
})

test('存在溯源类型和名称时应展示溯源实体', () => {
  assert.equal(hasOpportunitySourceRef({ sourceRefType: 3, sourceRefName: '原合同' }), true)
  assert.equal(hasOpportunitySourceRef({ sourceRefType: 3 }), false)
})
