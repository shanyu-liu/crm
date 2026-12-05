// 角色列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 数据源为角色列表，由页面传入 fetchAll（复用页面内的筛选逻辑）。
import type { Ref } from 'vue'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/**
 * 角色导出组合式：主表列跟随列表列（列表全为纯文本列，无需格式化器）。
 * @param fetchAll 拉取全量角色列表，由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 */
export function useRoleExport(
  fetchAll: () => Promise<Record<string, unknown>[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value)
  const { exporting, progressText, handleExport } = useExcelExport<Record<string, unknown>>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '角色列表'
  })
  return { exporting, progressText, handleExport }
}
