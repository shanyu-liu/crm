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
        createTime: '2026-10-01 09:00:00'
      },
      {
        id: 2,
        province: '河北省',
        city: '唐山市',
        managerId: 4,
        creatorName: '张三',
        createTime: '2026-10-02 09:00:00'
      },
      {
        id: 3,
        province: '北京市',
        city: '北京市',
        managerId: 3,
        creatorName: '李四',
        createTime: '2026-10-03 09:00:00'
      }
    ]
    assert.deepEqual(
      filterAndPaginateRegionMarketManagers(rows, {
        province: '河北省',
        creatorName: '张',
        startTime: '2026-10-01',
        endTime: '2026-10-02',
        page: 1,
        pageSize: 1
      }),
      {
        list: [rows[0]],
        pagination: { page: 1, pageSize: 1, total: 2 }
      }
    )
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
})
