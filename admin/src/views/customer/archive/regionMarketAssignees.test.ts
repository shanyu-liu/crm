import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mergeMappedAssignees, resolveRegionMarketManagers } from './regionMarketAssignees'

describe('resolveRegionMarketManagers', () => {
  const mappings = [
    { province: '河北省', city: '', managerId: 1, managerName: '省级甲' },
    { province: '河北省', city: '', managerId: 2, managerName: '省级乙' },
    { province: '河北省', city: '石家庄市', managerId: 3, managerName: '市级甲' },
    { province: '河北省', city: '石家庄市', managerId: 4, managerName: '市级乙' }
  ]

  it('prefers all city managers over province managers', () => {
    assert.deepEqual(
      resolveRegionMarketManagers(mappings, ['河北省', '石家庄市']).map((item) => item.managerId),
      [3, 4]
    )
  })

  it('falls back to all province managers when city mappings are missing', () => {
    assert.deepEqual(
      resolveRegionMarketManagers(mappings, ['河北省', '唐山市']).map((item) => item.managerId),
      [1, 2]
    )
  })

  it('matches municipality city mappings for one-level region values', () => {
    assert.deepEqual(
      resolveRegionMarketManagers(
        [
          { province: '北京市', city: '', managerId: 1, managerName: '省级' },
          { province: '北京市', city: '北京市', managerId: 2, managerName: '市级' }
        ],
        ['北京市']
      ).map((item) => item.managerId),
      [2]
    )
  })
})

describe('mergeMappedAssignees', () => {
  it('adds all mapped managers and protects the existing rows when already selected', () => {
    assert.deepEqual(mergeMappedAssignees([{ type: 'user', id: 7 }], [7, 8]), [
      { type: 'user', id: 7, isExpectedOwner: true },
      { type: 'user', id: 8, isExpectedOwner: true }
    ])
  })

  it('does not duplicate mapped managers already in the collaborative owners', () => {
    assert.deepEqual(
      mergeMappedAssignees(
        [
          { type: 'user', id: 7 },
          { type: 'dept', id: 3 }
        ],
        [7, 8]
      ),
      [
        { type: 'user', id: 7, isExpectedOwner: true },
        { type: 'dept', id: 3 },
        { type: 'user', id: 8, isExpectedOwner: true }
      ]
    )
  })

  it('removes stale expected-owner tags and preserves manual assignees when there is no mapping', () => {
    assert.deepEqual(
      mergeMappedAssignees(
        [
          { type: 'user', id: 7, isExpectedOwner: true },
          { type: 'dept', id: 3 }
        ],
        []
      ),
      [
        { type: 'user', id: 7 },
        { type: 'dept', id: 3 }
      ]
    )
  })
})
