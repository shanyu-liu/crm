import { getManagerOptions } from '@/api/customer'
import { getRegionMarketManagers, saveRegionMarketManager } from '@/api/regionMarketManager'
import { fetchAllPages } from '@/utils/http/pagination'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'
import { resolveRegionMarketImportRow, type ImportManager } from './importRows'

const fields: ImportFieldDef[] = [
  {
    prop: 'scope',
    label: '配置范围',
    required: true,
    type: 'text',
    width: 14,
    hint: '省级或市级'
  },
  {
    prop: 'province',
    label: '省份',
    required: true,
    type: 'text',
    width: 22,
    hint: '填写省份或直辖市全称'
  },
  {
    prop: 'city',
    label: '城市',
    required: false,
    type: 'text',
    width: 22,
    hint: '市级配置必填；省级配置留空'
  },
  {
    prop: 'managerName',
    label: '市场人员',
    required: true,
    type: 'text',
    width: 20,
    hint: '填写已启用人员的工号、姓名（工号）或姓名；同名人员须带工号'
  }
]

let managers: ImportManager[] = []
let occupied = new Set<string>()

export async function preloadRegionMarketImport(rows: ParsedRow[]) {
  const [userRows, mappingRows] = await Promise.all([
    fetchAllPages((page) => getManagerOptions(undefined, page)),
    fetchAllPages((page) => getRegionMarketManagers(page))
  ])
  managers = userRows
  occupied = new Set(mappingRows.map((row) => `${row.province}/${row.city}/${row.managerId}`))
  // 上传文件内的重复区域也在确认前报错，不等提交时才逐条失败
  void rows
}

export const REGION_MARKET_IMPORT_FIELDS = fields

export function enrichRegionMarketImportRow(payload: Record<string, unknown>, raw: ParsedRow) {
  try {
    const resolved = resolveRegionMarketImportRow(raw, managers, occupied)
    payload.province = resolved.province
    payload.city = resolved.city
    payload.managerId = resolved.managerId
    return []
  } catch (error) {
    return [error instanceof Error ? error.message : '区域或市场人员无效']
  }
}

export function submitRegionMarketImportRow(payload: Record<string, unknown>) {
  return saveRegionMarketManager(payload as { province: string; city: string; managerId: number })
}
