export function formatCustomerLocation(province: string, city: string): string {
  return `${province}-${city}`
}

export function groupRegionMarketManagers<T extends { province: string }>(rows: T[]) {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const provinceRows = groups.get(row.province) || []
    provinceRows.push(row)
    groups.set(row.province, provinceRows)
  }
  return Array.from(groups, ([province, provinceRows]) => ({ province, rows: provinceRows }))
}

