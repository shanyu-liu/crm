// 字典项列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 数据源为当前选中分类下已加载的字典项，由页面传入 fetchAll。
import { ref, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { DictItem, PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns, type ExportTagMaps } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/**
 * 字典项导出组合式：主表列跟随列表列（列表无 #col 插槽，状态列文案取页面 tagMaps）。
 * @param fetchAll 拉取当前分类全量字典项，由页面传入
 * @param fileName 导出文件名（含分类名，由页面动态计算）
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param tagMaps 列表 tag 列文案映射（与列表 :tag-maps 同源；可传 ref/getter，导出时取最新值）
 * @param hiddenCodes 列表当前隐藏的列（字典项列表无列设置，缺省为空）
 */
export function useDictItemExport(
  fetchAll: () => Promise<DictItem[]>,
  fileName: () => string,
  listColumns: Ref<PlacementFieldItem[]>,
  tagMaps: MaybeRefOrGetter<ExportTagMaps>,
  hiddenCodes: Ref<string[]> = ref([])
) {
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value, {}, toValue(tagMaps))
  const { exporting, progressText, handleExport } = useExcelExport<DictItem>({
    fetchAll,
    columns: buildExportColumns,
    fileName
  })
  return { exporting, progressText, handleExport }
}
