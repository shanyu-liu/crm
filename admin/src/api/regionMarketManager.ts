import request from '@/utils/http'

export interface RegionMarketManager {
  id: number
  province: string
  city: string
  managerId: number
  managerName: string
  creatorName: string
  createTime: string
}

export interface RegionMarketManagerListParams {
  province?: string
  city?: string
  managerId?: number
  creatorName?: string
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
