// 投标单位主体列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生（3.5.8.5-6，与合同主体同构）。
// 数据源为按当前筛选拉取的全量主体，由页面传入 fetchAll。
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { BiddingUnitSubject } from '@/api/biddingUnitSubject'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns, type ExportTagMaps } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/**
 * 投标单位主体导出组合式：主表列跟随列表列（列表无 #col 插槽，启用状态文案取页面 tagMaps）。
 * 空数据提示、成功提示、导出日志均由通用导出组合式负责；导出默认保留字段配置中隐藏的列。
 * @param fetchAll 拉取当前筛选下的全量主体，由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列（导出默认保留隐藏列，仅在 listToExportColumns 传 includeHidden: false 时生效）
 * @param tagMaps 列表 tag 列文案映射（与列表 :tag-maps 同源；传 computed 时导出取最新的字典文案）
 */
export function useBiddingUnitSubjectExport(
  fetchAll: () => Promise<BiddingUnitSubject[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>,
  tagMaps: MaybeRefOrGetter<ExportTagMaps>
) {
  // 主表导出列 = 列表的编排列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value, {}, toValue(tagMaps))
  const { exporting, handleExport } = useExcelExport<BiddingUnitSubject>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '投标单位主体列表'
  })
  return { exporting, handleExport }
}
