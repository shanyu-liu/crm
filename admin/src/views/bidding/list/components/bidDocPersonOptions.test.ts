import assert from 'node:assert/strict'
import test from 'node:test'
import { buildBidDocPersonOptions } from './bidDocPersonOptions'

test('builds active organization users and preserves unmatched historical names as disabled options', () => {
  const options = buildBidDocPersonOptions(
    [
      { id: 1, name: '在职人员' },
      { id: 2, name: '已有姓名' }
    ],
    ['已有姓名', '历史人员', '历史人员']
  )

  assert.deepEqual(options, [
    { label: '在职人员', value: '在职人员', disabled: false },
    { label: '已有姓名', value: '已有姓名', disabled: false },
    { label: '历史人员（历史人员）', value: '历史人员', disabled: true }
  ])
})
