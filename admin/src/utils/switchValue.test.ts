import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { normalizeBinarySwitchValue } from './switchValue'

describe('normalizeBinarySwitchValue', () => {
  it('normalizes numeric and string status values to 0 or 1', () => {
    assert.equal(normalizeBinarySwitchValue(1), 1)
    assert.equal(normalizeBinarySwitchValue('1'), 1)
    assert.equal(normalizeBinarySwitchValue(true), 1)
    assert.equal(normalizeBinarySwitchValue(0), 0)
    assert.equal(normalizeBinarySwitchValue('0'), 0)
    assert.equal(normalizeBinarySwitchValue(false), 0)
  })

  it('falls back to the inactive value for missing or invalid data', () => {
    assert.equal(normalizeBinarySwitchValue(undefined), 0)
    assert.equal(normalizeBinarySwitchValue(null), 0)
    assert.equal(normalizeBinarySwitchValue('enabled'), 0)
  })
})
