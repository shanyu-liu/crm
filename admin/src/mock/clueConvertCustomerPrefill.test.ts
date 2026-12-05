import assert from 'node:assert/strict'
import test from 'node:test'

import { EXPANSION_CLUE_CUSTOMER_IDS } from './clue.seed'

test('线索扩充客户映射覆盖截图对应的 505 号客户档案', () => {
  assert.equal(EXPANSION_CLUE_CUSTOMER_IDS[505], 105)
})
