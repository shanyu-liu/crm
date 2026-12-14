import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { resolveRegionMarketImportRow } from './importRows'

describe('resolveRegionMarketImportRow', () => {
  it('allows multiple managers per scope and rejects a duplicate manager in that scope', () => {
    const occupied = new Set<string>()
    const managers = [
      { id: 3, name: '李四', status: 1 },
      { id: 4, name: '王五', status: 1 }
    ]
    const first = { 配置范围: '市级', 省份: '河北省', 城市: '石家庄市', 市场人员: '李四' }
    assert.deepEqual(resolveRegionMarketImportRow(first, managers, occupied), {
      province: '河北省',
      city: '石家庄市',
      managerId: 3
    })
    assert.deepEqual(
      resolveRegionMarketImportRow({ ...first, 市场人员: '王五' }, managers, occupied),
      {
        province: '河北省',
        city: '石家庄市',
        managerId: 4
      }
    )
    assert.throws(() => resolveRegionMarketImportRow(first, managers, occupied), /该区域已配置/)
  })

  it('accepts a province-level mapping with no city', () => {
    assert.deepEqual(
      resolveRegionMarketImportRow(
        { 配置范围: '省级', 省份: '河北省', 城市: '', 市场人员: '李四' },
        [{ id: 3, name: '李四', status: 1 }],
        new Set()
      ),
      { province: '河北省', city: '', managerId: 3 }
    )
  })

  it('rejects an invalid region and an ambiguous or inactive manager', () => {
    assert.throws(
      () =>
        resolveRegionMarketImportRow(
          { 配置范围: '市级', 省份: '河北省', 城市: '北京市', 市场人员: '李四' },
          [{ id: 3, name: '李四', status: 1 }],
          new Set()
        ),
      /城市不属于所选省份/
    )
    assert.throws(
      () =>
        resolveRegionMarketImportRow(
          { 配置范围: '市级', 省份: '北京市', 城市: '北京市', 市场人员: '李四' },
          [
            { id: 3, name: '李四', status: 1 },
            { id: 4, name: '李四', status: 1 }
          ],
          new Set()
        ),
      /存在同名人员，请改填「姓名（工号）」或工号/
    )
  })

  it('distinguishes same-name managers by employee code', () => {
    const managers = [
      { id: 3, name: '李四', code: 'GH-202601-0003-1', status: 1 },
      { id: 4, name: '李四', code: 'GH-202601-0004-2', status: 1 }
    ]
    const row = { 配置范围: '省级', 省份: '河北省', 城市: '' }
    assert.equal(
      resolveRegionMarketImportRow(
        { ...row, 市场人员: '李四（GH-202601-0004-2）' },
        managers,
        new Set()
      ).managerId,
      4
    )
    assert.equal(
      resolveRegionMarketImportRow({ ...row, 市场人员: 'gh-202601-0003-1' }, managers, new Set())
        .managerId,
      3
    )
    assert.throws(
      () =>
        resolveRegionMarketImportRow(
          { ...row, 市场人员: '王五（GH-202601-0003-1）' },
          managers,
          new Set()
        ),
      /姓名与工号不一致/
    )
  })
})
