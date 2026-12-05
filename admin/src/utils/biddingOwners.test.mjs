import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getDeliveryOwnerIds,
  resolveDeliveryOwners,
  splitBiddingOwnerNames
} from './biddingOwners.ts'

test('市场负责人名单兼容单人记录，并按保存顺序回显', () => {
  assert.deepEqual(splitBiddingOwnerNames('赵六'), ['赵六'])
  assert.deepEqual(splitBiddingOwnerNames('赵六、钱七'), ['赵六', '钱七'])
  assert.deepEqual(splitBiddingOwnerNames(''), [])
})

test('交付负责人读取旧项目的单人 ID，并尊重显式清空的多人名单', () => {
  assert.deepEqual(getDeliveryOwnerIds({ deliveryOwnerId: 6 }), [6])
  assert.deepEqual(getDeliveryOwnerIds({ deliveryOwnerId: 6, deliveryOwnerIds: [] }), [])
})

test('交付负责人保存全部 ID 和姓名，并兼容旧的首位负责人 ID', () => {
  const names = new Map([
    [6, '赵六'],
    [7, '钱七']
  ])
  const findName = (id) => names.get(id) || ''
  assert.deepEqual(resolveDeliveryOwners({ deliveryOwnerIds: [7, 6, 7] }, findName), {
    deliveryOwnerIds: [7, 6],
    deliveryOwnerId: 7,
    deliveryOwnerName: '钱七、赵六'
  })
  assert.deepEqual(resolveDeliveryOwners({ deliveryOwnerIds: [] }, findName), {
    deliveryOwnerIds: [],
    deliveryOwnerId: null,
    deliveryOwnerName: ''
  })
  assert.throws(() => resolveDeliveryOwners({ deliveryOwnerIds: [6, 99] }, findName), /不存在/)
})
