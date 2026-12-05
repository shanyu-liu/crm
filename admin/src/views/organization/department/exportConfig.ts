// 部门列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 数据源为树形拍平结果，由页面传入 fetchAll（复用页面内的过滤/拍平逻辑）。
import type { Ref } from 'vue'
import type { Department } from '@/api/department'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns, type ExportTagMaps } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/**
 * 部门导出组合式：主表列跟随列表列（列表无 #col 插槽，tag 列文案取页面 tagMaps）。
 * @param fetchAll 拉取全量部门（树拍平后的扁平数组），由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @param tagMaps 列表 tag 列文案映射（与列表 :tag-maps 同源）
 */
export function useDepartmentExport(
  fetchAll: () => Promise<Department[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>,
  tagMaps: ExportTagMaps
) {
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value, {}, tagMaps)
  const { exporting, progressText, handleExport } = useExcelExport<Department>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '部门列表'
  })
  return { exporting, progressText, handleExport }
}
