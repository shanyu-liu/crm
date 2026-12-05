export interface CustomerRegionEntity {
  province?: string | null
  city?: string | null
}

export function customerRegionPath(province?: string | null, city?: string | null): string[] {
  if (!province) return city ? [city] : []
  if (!city || city === province) return [province]
  return [province, city]
}

export function formatCustomerRegion(entity: CustomerRegionEntity): string {
  return customerRegionPath(entity.province, entity.city).join(' / ')
}
