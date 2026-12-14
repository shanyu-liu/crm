// 招投标立项分配接收人导出配置：导出列由列表编排列派生（字段/顺序/表头与列表一致），与投标单位主体同构。
// 数据源为按当前筛选拉取的全量配置，由页面传入 fetchAll。
import type { Ref } from 'vue'
import type { BiddingAssignReceiver } from '@/api/biddingAssignReceiver'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/**
 * 招投标立项分配接收人导出组合式：导出列跟随列表列。
 * 空数据提示、成功提示、导出日志均由通用导出组合式负责
 * @param fetchAll 拉取当前筛选下的全量配置，由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列（导出默认保留隐藏列，仅 includeHidden: false 时生效）
 */
export function useBiddingAssignReceiverExport(
  fetchAll: () => Promise<BiddingAssignReceiver[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value)
  const { exporting, handleExport } = useExcelExport<BiddingAssignReceiver>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '招投标立项分配接收人'
  })
  return { exporting, handleExport }
}
