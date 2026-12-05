export interface RegionMarketManagerListParams {
  province?: string
  city?: string
  managerId?: number | string
  creatorName?: string
  startTime?: string
  endTime?: string
  page?: number | string
  pageSize?: number | string
}

export function filterAndPaginateRegionMarketManagers<
  T extends {
    province: string
    city: string
    managerId: number
    creatorName: string
    createTime: string
  }
>(rows: T[], params: RegionMarketManagerListParams = {}) {
  const positiveInteger = (value: number | string | undefined, fallback: number) => {
    const parsed = Number(value)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
  }
  const page = positiveInteger(params.page, 1)
  const pageSize = Math.min(100, positiveInteger(params.pageSize, 10))
  const filtered = rows.filter((row) => {
    const day = String(row.createTime || '').slice(0, 10)
    return (
      (!params.province || row.province === params.province) &&
      (!params.city || row.city === params.city) &&
      (params.managerId === undefined ||
        params.managerId === '' ||
        row.managerId === Number(params.managerId)) &&
      (!params.creatorName || row.creatorName.includes(params.creatorName)) &&
      (!params.startTime || day >= params.startTime) &&
      (!params.endTime || day <= params.endTime)
    )
  })
  const start = (page - 1) * pageSize
  return {
    list: filtered.slice(start, start + pageSize),
    pagination: { page, pageSize, total: filtered.length }
  }
}
