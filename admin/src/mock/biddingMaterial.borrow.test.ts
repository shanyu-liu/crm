import assert from 'node:assert/strict'
import test from 'node:test'
import { getBorrowListMock } from './biddingMaterial'

test('证照借阅审批摘要使用证照名称，不显示 undefined', () => {
  const records = getBorrowListMock({ pageSize: 1000 }).list
  const generated = records.filter((record: any) => record.id >= 10)

  assert.ok(generated.length > 0)
  assert.ok(generated.every((record: any) => record.licenseName))
  assert.ok(generated.every((record: any) => !record.purpose.includes('undefined')))
})
