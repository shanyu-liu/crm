import assert from 'node:assert/strict'
import test from 'node:test'
import type { Customer } from '@/api/customer'
import { formatCustomerRegion, customerRegionPath } from './customerRegion'

test('customer所在地只显示省市，详细地址不混入地区文案', () => {
  const customer: Pick<Customer, 'province' | 'city' | 'address'> = {
    province: '北京市',
    city: '北京市',
    address: '朝阳区北大街22号'
  }

  assert.equal(
    formatCustomerRegion(customer),
    '北京市'
  )
})

test('编辑回显去除直辖市重复的省市段', () => {
  assert.deepEqual(customerRegionPath('北京市', '北京市'), ['北京市'])
})

test('普通省市路径保持完整', () => {
  assert.equal(formatCustomerRegion({ province: '浙江省', city: '杭州市' }), '浙江省 / 杭州市')
  assert.deepEqual(customerRegionPath('浙江省', '杭州市'), ['浙江省', '杭州市'])
})
