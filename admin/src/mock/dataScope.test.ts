import test from 'node:test'
import assert from 'node:assert/strict'
import { canAccessUserData, filterByUserDataScope } from './dataScope'

test('本人、上级、跨级上级和超管的数据范围一致用于读写', () => {
  const isSubordinate = (superiorId: number | string, userId: number | string) =>
    Number(superiorId) === 10 && [20, 30].includes(Number(userId))
  const cases: Array<[{ id: number; isSuperAdmin?: boolean }, number, boolean]> = [
    [{ id: 10 }, 10, true],
    [{ id: 10 }, 20, true],
    [{ id: 10 }, 30, true],
    [{ id: 10 }, 40, false],
    [{ id: 20 }, 10, false],
    [{ id: 99, isSuperAdmin: true }, 40, true]
  ]

  for (const [actor, ownerId, expected] of cases) {
    assert.equal(canAccessUserData(actor, ownerId, isSubordinate), expected)
  }
})

test('按负责人过滤数据使用统一范围', () => {
  const records = [{ ownerId: 10 }, { ownerId: 20 }, { ownerId: 40 }]
  const isSubordinate = (superiorId: number | string, userId: number | string) =>
    Number(superiorId) === 10 && Number(userId) === 20
  assert.deepEqual(
    filterByUserDataScope(records, (row) => row.ownerId, { id: 10 }, isSubordinate),
    records.slice(0, 2)
  )
})
