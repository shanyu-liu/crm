import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { formatCustomerLocation, groupRegionMarketManagers } from './regionDisplay'

describe('formatCustomerLocation', () => {
  it('combines province and city with a hyphen for the customer location column', () => {
    assert.equal(formatCustomerLocation('河北省', '石家庄市'), '河北省-石家庄市')
  })
})

describe('groupRegionMarketManagers', () => {
  it('groups all city mappings by province without losing their row order', () => {
    const rows = [
      { id: 1, province: '河北省', city: '石家庄市' },
      { id: 2, province: '江苏省', city: '南京市' },
      { id: 3, province: '河北省', city: '唐山市' }
    ]

    assert.deepEqual(groupRegionMarketManagers(rows), [
      { province: '河北省', rows: [rows[0], rows[2]] },
      { province: '江苏省', rows: [rows[1]] }
    ])
  })
})
