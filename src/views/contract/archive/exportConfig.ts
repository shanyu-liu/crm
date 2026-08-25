// 合同归档记录导出配置：配置驱动主表列(跟随「合同管理/归档记录信息」编排增删)。
// 审批历史一对多明细单独成 Sheet，通过合同编号+合同名称关联主表。
import { ref } from 'vue'
import { getApprovalHistory, type ArchiveRecord } from '@/api/contractFlow'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：文本类空值兜底
const exportFormatters: ExportFormatterMap = {
  customerName: (v) => (v ? String(v) : '-'),
  applyNote: (v) => (v ? String(v) : '-'),
  archiveNote: (v) => (v ? String(v) : '-'),
  archiveNo: (v) => (v ? String(v) : '-'),
  location: (v) => (v ? String(v) : '-')
}
// 固定前置列：合同编号(不参与编排)
const archiveLeadColumns: ExportColumn[] = [{ prop: 'contractCode', label: '合同编号' }]
// 明细表统一的主记录关联列：合同编号 + 合同名称
const archiveParentColumns: ExportColumn[] = [
  { prop: 'contractCode', label: '合同编号' },
  { prop: 'contractName', label: '合同名称' }
]

// 审批历史明细 Sheet：按合同编号+合同名称关联，拉该合同的审批历史
function buildArchiveDetailSheets() {
  return [
    {
      name: '审批历史',
      fetch: async (row: ArchiveRecord) => {
        const { data } = await getApprovalHistory(row.contractId)
        return (data || []) as unknown as Record<string, unknown>[]
      },
      parentColumns: archiveParentColumns,
      columns: [
        { prop: 'seq', label: '序号' },
        { prop: 'node', label: '审批节点' },
        { prop: 'approver', label: '审批人' },
        { prop: 'result', label: '审批结果' },
        { prop: 'comment', label: '审批意见' },
        { prop: 'approveTime', label: '审批时间' }
      ]
    }
  ]
}

/**
 * 归档记录导出组合式：配置驱动主体列 + 固定前置列 + 审批历史明细。
 * @param fetchAll 拉取当前筛选下的全量归档记录，由页面传入
 */
export function useArchiveExport(fetchAll: () => Promise<ArchiveRecord[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...archiveLeadColumns,
    ...exportMainColumns.value
  ]
  const { exporting, progressText, handleExport } = useExcelExport<ArchiveRecord>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '合同归档记录',
    mainSheetName: '归档记录',
    detailSheets: buildArchiveDetailSheets()
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'contract', subPage: 'contract_archive', subModule: 'archive_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
