import assert from 'node:assert/strict'
import test from 'node:test'
import { QUICK_BID_RESULT } from '../constants'

test('快捷创建投标结果固定为已中标', () => {
  assert.equal(QUICK_BID_RESULT, '已中标')
})
