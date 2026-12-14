import type { CustomerAssignee } from '@/api/customer'

export interface RegionManagerMapping {
  province: string
  city: string
  managerId: number
  managerName: string
  /** 映射人员当前是否在职；false 表示已停用，不再带出为本应归属人 */
  managerActive?: boolean
}

/**
 * 按客户所在地匹配映射的市场人员（市级优先，无市级映射时用省级），同一人员只算一次。
 * 已停用人员跳过：服务端拒绝把停用人员新加入协同人员，带出会让该地区的新客户无法保存
 * （与 mock matchRegionMarketManagerMock 同口径：先按区域取映射，再过滤停用人员）
 */
export function resolveRegionMarketManagers(
  mappings: RegionManagerMapping[],
  region: string[] = []
) {
  const province = region[0]
  if (!province) return []
  const municipality = ['北京市', '天津市', '上海市', '重庆市'].includes(province)
  const city = region[1] || (municipality ? province : '')
  const cityMappings = city
    ? mappings.filter((item) => item.province === province && item.city === city)
    : []
  const matched = cityMappings.length
    ? cityMappings
    : mappings.filter((item) => item.province === province && !item.city)
  const active = matched.filter((item) => item.managerActive !== false)
  return [...new Map(active.map((item) => [item.managerId, item])).values()]
}

export function mergeMappedAssignees(
  assignees: CustomerAssignee[],
  mappedManagerIds: number[],
  ownerId?: number | null
): CustomerAssignee[] {
  const next = (assignees || []).map((item) => {
    const copy = { ...item }
    delete copy.isExpectedOwner
    return copy
  })
  const managerIds = [...new Set(mappedManagerIds)].filter((id) => id && id !== ownerId)
  for (const managerId of managerIds) {
    const existing = next.find((item) => item.type === 'user' && item.id === managerId)
    if (existing) existing.isExpectedOwner = true
    else next.push({ type: 'user', id: managerId, isExpectedOwner: true })
  }
  return next
}
