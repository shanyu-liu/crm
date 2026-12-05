import assert from 'node:assert/strict'
import test from 'node:test'
import { buildBiddingChoices, NO_BIDDING_VALUE } from './contractBiddingOptions'

test('contract bidding choices put none first without changing default empty value', () => {
  const choices = buildBiddingChoices([{ id: 1, name: '项目一' }], null)

  assert.deepEqual(choices, [
    { id: NO_BIDDING_VALUE, name: '无' },
    { id: 1, name: '项目一' }
  ])
})

test('editing a legacy contract keeps its missing original bidding project', () => {
  const choices = buildBiddingChoices([{ id: 1, name: '项目一' }], 2, '历史项目')

  assert.deepEqual(choices, [
    { id: NO_BIDDING_VALUE, name: '无' },
    { id: 2, name: '历史项目' },
    { id: 1, name: '项目一' }
  ])
})
