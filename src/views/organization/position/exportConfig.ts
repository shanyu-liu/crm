// 职位列表导出配置：配置驱动主表列(跟随「组织管理/职位信息」编排增删)。
import { ref } from 'vue'
import { getPositionList } from '@/api/organization'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 职位列表筛选表单（与列表页 filterForm 同构） */
export interface PositionFilterForm {
  keyword: string
  status?: number | ''
  dateRange?: [string, string]
}

// 导出格式化器：描述空值兜底
const exportFormatters: ExportFormatterMap = {
  description: (v) => (v ? String(v) : '-')
}
// 固定前置列：岗位ID(不参与编排)
// 创建/更新时间已纳入列表列编排(position_basic)，随主体列导出，不再单列固定尾部列(避免重复)
const positionLeadColumns: ExportColumn[] = [{ prop: 'id', label: '岗位ID' }]

/**
 * 职位导出组合式：配置驱动主体列 + 固定前后列。
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 */
export function usePositionExport(filterForm: PositionFilterForm) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...positionLeadColumns,
    ...exportMainColumns.value
  ]
  const { exporting, progressText, handleExport } = useExcelExport<Record<string, unknown>>({
    fetchAll: async () => {
      const { data } = await getPositionList({
        keyword: filterForm.keyword || undefined,
        status: filterForm.status === '' || filterForm.status === undefined ? undefined : Number(filterForm.status),
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '岗位列表'
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'organization', subPage: 'org_position', subModule: 'position_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
