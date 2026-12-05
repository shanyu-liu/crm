// 职位列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
import type { Ref } from 'vue'
import { getPositionList } from '@/api/organization'
import { fetchAllPages } from '@/utils/http/pagination'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 职位列表筛选表单（与列表页 filterForm 同构） */
export interface PositionFilterForm {
  keyword: string
  status?: number | ''
  dateRange?: [string, string]
}

/**
 * 职位导出组合式：主表列跟随列表列（列表全为纯文本列，无需格式化器）。
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 */
export function usePositionExport(
  filterForm: PositionFilterForm,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value)
  const { exporting, progressText, handleExport } = useExcelExport<Record<string, unknown>>({
    fetchAll: () =>
      fetchAllPages((p) =>
        getPositionList({
          keyword: filterForm.keyword || undefined,
          status:
            filterForm.status === '' || filterForm.status === undefined
              ? undefined
              : Number(filterForm.status),
          startTime: filterForm.dateRange?.[0],
          endTime: filterForm.dateRange?.[1],
          ...p
        })
      ),
    columns: buildExportColumns,
    fileName: '岗位列表'
  })
  return { exporting, progressText, handleExport }
}
