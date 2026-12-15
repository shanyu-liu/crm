// 合同归档记录导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 归档不走审批，已无审批历史明细 Sheet；扫描件附件是候选列，设为显示时按文件名用顿号连接导出
import type { Ref } from 'vue'
import type { ArchiveRecord } from '@/api/contractFlow'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { formatDisplayValue } from '@/utils/displayValue'

/**
 * 归档记录导出组合式：主表列跟随列表列。
 * @param fetchAll 拉取当前筛选下的全量归档记录，由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 */
export function useArchiveExport(
  fetchAll: () => Promise<ArchiveRecord[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 主表导出列 = 列表当前显示的列（字段/顺序/表头与列表一致，编排调整自动跟随）；
  // 字段配置中设为不显示的列不导出（SRS 3.5.6.3 导出功能），故显式关闭 includeHidden
  // 扫描件附件存的是文件名数组：与列表单元格同口径用顿号连接，不按原值导出成 JSON 文本
  const formatters = {
    // 复用列表的显示口径：元素为对象时取 name/fileName，空项过滤掉；非数组导出空串
    attachments: (v: unknown) =>
      Array.isArray(v)
        ? v
            .map(formatDisplayValue)
            .filter((s) => s !== '-')
            .join('、')
        : ''
  }
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(
      listColumns.value,
      hiddenCodes.value,
      formatters,
      {},
      {
        includeHidden: false
      }
    )
  const { exporting, progressText, handleExport } = useExcelExport<ArchiveRecord>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '合同归档记录',
    mainSheetName: '归档记录'
  })
  return { exporting, progressText, handleExport }
}
