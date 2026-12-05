import type { ExportColumn } from './exportExcel'

/**
 * 合并动态列表列与详情固定列，保留动态列的顺序和格式化器。
 * 同一 prop 只保留一列，避免列表编排字段和详情补充字段重复。
 */
export function mergeExportColumns(
  primary: ExportColumn[],
  additional: ExportColumn[]
): ExportColumn[] {
  const seen = new Set<string>()
  const result: ExportColumn[] = []
  for (const column of [...primary, ...additional]) {
    if (!column.prop || seen.has(column.prop)) continue
    seen.add(column.prop)
    result.push(column)
  }
  return result
}
