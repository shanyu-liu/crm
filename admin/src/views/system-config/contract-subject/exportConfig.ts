// 合同主体列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 数据源为按当前筛选拉取的全量主体，由页面传入 fetchAll。
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { ContractSubject } from '@/api/contractSubject'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns, type ExportTagMaps } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/**
 * 合同主体导出组合式：主表列跟随列表列（列表无 #col 插槽，状态列文案取页面 tagMaps）。
 * @param fetchAll 拉取当前筛选下的全量主体，由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @param tagMaps 列表 tag 列文案映射（与列表 :tag-maps 同源；可传 computed，导出时取最新的字典文案）
 */
export function useContractSubjectExport(
  fetchAll: () => Promise<ContractSubject[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>,
  tagMaps: MaybeRefOrGetter<ExportTagMaps>
) {
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value, {}, toValue(tagMaps))
  const { exporting, progressText, handleExport } = useExcelExport<ContractSubject>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '合同主体列表'
  })
  return { exporting, progressText, handleExport }
}
