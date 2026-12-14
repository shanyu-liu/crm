import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { filterAndPaginateRegionMarketManagers } from './regionMarketManagerPagination'

describe('filterAndPaginateRegionMarketManagers', () => {
  it('filters by location, manager, creator and date before returning requested page', () => {
    const rows = [
      {
        id: 1,
        province: '河北省',
        city: '石家庄市',
        managerId: 3,
        creatorName: '张三',
        creatorId: 11,
        createTime: '2026-10-01 09:00:00'
      },
      {
        id: 2,
        province: '河北省',
        city: '唐山市',
        managerId: 4,
        // 同名不同人：档案编号不同（D82）
        creatorName: '张三',
        creatorId: 12,
        createTime: '2026-10-02 09:00:00'
      },
      {
        id: 3,
        province: '北京市',
        city: '北京市',
        managerId: 3,
        creatorName: '李四',
        creatorId: 13,
        createTime: '2026-10-03 09:00:00'
      },
      {
        id: 4,
        province: '河北省',
        city: '石家庄市',
        managerId: 3,
        // 缺档案编号的历史记录（重名未回填）
        creatorName: '张三',
        creatorId: null,
        createTime: '2026-10-02 09:00:00'
      }
    ]
    const totalOf = (creatorId: number | string) =>
      filterAndPaginateRegionMarketManagers(rows, { creatorId, page: 1, pageSize: 10 }).pagination
        .total
    assert.deepEqual(
      filterAndPaginateRegionMarketManagers(rows, {
        province: '河北省',
        creatorId: 11,
        startTime: '2026-10-01',
        endTime: '2026-10-02',
        page: 1,
        pageSize: 1
      }),
      {
        list: [rows[0]],
        pagination: { page: 1, pageSize: 1, total: 1 }
      }
    )
    // 反例 1：同名两人只查出所选那一人
    assert.deepEqual(
      filterAndPaginateRegionMarketManagers(rows, { creatorId: 12, page: 1, pageSize: 10 }).list,
      [rows[1]]
    )
    // 反例 2：非法编号 'abc' 按未选处理，返回全部
    assert.equal(totalOf('abc'), rows.length)
    // 反例 3：不存在的编号查无结果
    assert.equal(totalOf(999999), 0)
    // 反例 4：编号为空的记录不按姓名兜底，任何编号都不命中
    for (const creatorId of [11, 12, 13]) {
      const list = filterAndPaginateRegionMarketManagers(rows, {
        creatorId,
        page: 1,
        pageSize: 10
      }).list
      assert.ok(!list.some((row) => row.id === 4))
    }
  })

  it('applies city and manager filters and caps page size at the backend limit', () => {
    const rows = Array.from({ length: 125 }, (_, index) => ({
      id: index + 1,
      province: '河北省',
      city: index % 2 ? '唐山市' : '石家庄市',
      managerId: index % 2 ? 4 : 3,
      creatorName: '管理员',
      createTime: '2026-10-01 09:00:00'
    }))
    const result = filterAndPaginateRegionMarketManagers(rows, {
      province: '河北省',
      city: '石家庄市',
      managerId: '3',
      page: 2,
      pageSize: 1000
    })
    assert.equal(result.pagination.page, 2)
    assert.equal(result.pagination.pageSize, 100)
    assert.equal(result.pagination.total, 63)
    assert.equal(result.list.length, 0)
  })

  // 3.5.8.3-5：市的映射优先，没有单独配置的市沿用省级映射
  it('lists province-level mappings marked as inherited when the city has no own mapping', () => {
    const rows = [
      {
        id: 1,
        province: '吉林省',
        city: '长春市',
        managerId: 3,
        creatorName: '管理员',
        createTime: '2026-10-01 09:00:00'
      },
      {
        id: 2,
        province: '吉林省',
        city: '',
        managerId: 4,
        creatorName: '管理员',
        createTime: '2026-10-02 09:00:00'
      }
    ]
    const own = filterAndPaginateRegionMarketManagers(rows, { province: '吉林省', city: '长春市' })
    assert.deepEqual(own.list, [rows[0]])
    const inherited = filterAndPaginateRegionMarketManagers(rows, {
      province: '吉林省',
      city: '吉林市'
    })
    assert.deepEqual(inherited.list, [{ ...rows[1], inheritedFromProvince: true }])
    assert.equal(inherited.pagination.total, 1)
  })
})
