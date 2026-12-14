import request from '@/utils/http'

export interface RegionMarketManager {
  id: number
  province: string
  city: string
  managerId: number
  managerName: string
  /** 映射人员当前是否在职（停用人员不再带出为本应归属人） */
  managerActive?: boolean
  /** 按市筛选且该市没有单独配置时，列出的省级映射标记为沿用省级 */
  inheritedFromProvince?: boolean
  creatorName: string
  /** 创建人人员档案编号（D82），非人员创建人为 null */
  creatorId?: number | null
  createTime: string
}

export interface RegionMarketManagerListParams {
  province?: string
  city?: string
  managerId?: number
  /** 创建人人员档案编号（精确匹配，D82） */
  creatorId?: number
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}

export interface RegionMarketManagerListResult {
  list: RegionMarketManager[]
  pagination: { page: number; pageSize: number; total: number }
}

export function getRegionMarketManagers(params: RegionMarketManagerListParams = {}) {
  return request.get<RegionMarketManagerListResult>({
    url: '/admin/crm/region-market-manager/list',
    params
  })
}

export function saveRegionMarketManager(data: Partial<RegionMarketManager>) {
  return request.post<RegionMarketManager>({ url: '/admin/crm/region-market-manager/save', data })
}

export function deleteRegionMarketManager(id: number) {
  return request.del({ url: `/admin/crm/region-market-manager/delete/${id}` })
}
