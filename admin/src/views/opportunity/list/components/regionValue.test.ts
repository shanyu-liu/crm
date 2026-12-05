import assert from 'node:assert/strict'
import test from 'node:test'
import { parseOpportunityRegion, serializeOpportunityRegion } from './regionValue'

test('opportunity region values round-trip through the clue cascader path format', () => {
  const path = parseOpportunityRegion('江苏省/南京市')
  assert.deepEqual(path, ['江苏省', '南京市'])
  assert.equal(serializeOpportunityRegion(path), '江苏省/南京市')
})

test('empty and legacy single-value regions remain editable', () => {
  assert.deepEqual(parseOpportunityRegion(''), [])
  assert.deepEqual(parseOpportunityRegion('华东'), ['华东'])
})
