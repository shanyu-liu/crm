import { parsePersonIdParam, samePersonId } from './personFilter'

export interface RegionMarketManagerListParams {
  province?: string
  city?: string
  managerId?: number | string
  /** 创建人档案编号（D82），非法值按未选处理 */
  creatorId?: number | string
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
    creatorId?: number | null
    createTime: string
  }
>(rows: T[], params: RegionMarketManagerListParams = {}) {
  const positiveInteger = (value: number | string | undefined, fallback: number) => {
    const parsed = Number(value)
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
  }
  const page = positiveInteger(params.page, 1)
  const pageSize = Math.min(100, positiveInteger(params.pageSize, 10))
  // 按市筛选时与客户匹配同口径（3.5.8.3-5）：该市有单独配置只列市级映射；
  // 没有单独配置则列出该省的省级映射，并标记为沿用省级，便于看到实际分给谁
  const cityInheritsProvince =
    !!params.province &&
    !!params.city &&
    !rows.some((row) => row.province === params.province && row.city === params.city)
  const matchCity = (row: T) =>
    !params.city || (cityInheritsProvince ? !row.city : row.city === params.city)
  // 非法编号（如 'abc'）按未选处理
  const wantedCreator = parsePersonIdParam(params.creatorId)
  const filtered = rows.filter((row) => {
    const day = String(row.createTime || '').slice(0, 10)
    return (
      (!params.province || row.province === params.province) &&
      matchCity(row) &&
      (params.managerId === undefined ||
        params.managerId === '' ||
        row.managerId === Number(params.managerId)) &&
      // 创建人按档案编号精确匹配（D82），同名两人可区分；编号为空的记录不命中，不按姓名兜底
      (wantedCreator == null || samePersonId(row.creatorId, wantedCreator)) &&
      (!params.startTime || day >= params.startTime) &&
      (!params.endTime || day <= params.endTime)
    )
  })
  const start = (page - 1) * pageSize
  return {
    list: filtered
      .slice(start, start + pageSize)
      .map((row) => (cityInheritsProvince ? { ...row, inheritedFromProvince: true } : row)),
    pagination: { page, pageSize, total: filtered.length }
  }
}
