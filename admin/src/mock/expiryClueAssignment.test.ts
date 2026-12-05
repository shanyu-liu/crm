import test from 'node:test'
import assert from 'node:assert/strict'
import { getExpiryClueRuleMock, saveExpiryClueRuleMock } from './contractExpiryClue'
import { getBiddingLossClueRuleMock, saveBiddingLossClueRuleMock } from './biddingLossClue'

test('合同到期规则支持按市场负责人分配开关持久化', () => {
  const before = getExpiryClueRuleMock().assignByMarketOwner
  saveExpiryClueRuleMock({ assignByMarketOwner: !before })
  assert.equal(getExpiryClueRuleMock().assignByMarketOwner, !before)
  saveExpiryClueRuleMock({ assignByMarketOwner: before })
})

test('招投标未中标规则支持按市场负责人分配开关持久化', () => {
  const before = getBiddingLossClueRuleMock().assignByMarketOwner
  saveBiddingLossClueRuleMock({ assignByMarketOwner: !before })
  assert.equal(getBiddingLossClueRuleMock().assignByMarketOwner, !before)
  saveBiddingLossClueRuleMock({ assignByMarketOwner: before })
})
