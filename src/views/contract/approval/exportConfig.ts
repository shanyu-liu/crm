// 合同待审批列表导出配置：配置驱动主表列(跟随「合同管理/待审批信息」编排增删)。
// 审批历史一对多明细单独成 Sheet，通过合同编号+合同名称关联主表。
import { ref } from 'vue'
import { getApprovalHistory, type ApprovalTask } from '@/api/contractFlow'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

// 导出格式化器：金额千分位，文本类空值兜底
const exportFormatters: ExportFormatterMap = {
  amount: (v) => (v == null ? '-' : Number(v).toLocaleString()),
  customerName: (v) => (v ? String(v) : '-'),
  currentNode: (v) => (v ? String(v) : '-')
}
// 固定前置列：合同ID(不参与编排)
const approvalLeadColumns: ExportColumn[] = [{ prop: 'id', label: '合同ID' }]
// 明细表统一的主记录关联列：合同编号 + 合同名称
const approvalParentColumns: ExportColumn[] = [
  { prop: 'contractCode', label: '合同编号' },
  { prop: 'contractName', label: '合同名称' }
]

// 审批历史明细 Sheet：按合同编号+名称关联，拉该合同的审批历史
function buildApprovalDetailSheets() {
  return [
    {
      name: '审批历史',
      fetch: async (row: ApprovalTask) => {
        const { data } = await getApprovalHistory(row.contractId)
        return (data || []) as unknown as Record<string, unknown>[]
      },
      parentColumns: approvalParentColumns,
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
 * 待审批导出组合式：配置驱动主体列 + 固定前置列 + 审批历史明细。
 * @param fetchAll 拉取当前筛选下的全量待审批，由页面传入
 */
export function useApprovalExport(fetchAll: () => Promise<ApprovalTask[]>) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...approvalLeadColumns,
    ...exportMainColumns.value
  ]
  const { exporting, progressText, handleExport } = useExcelExport<ApprovalTask>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '合同待审批列表',
    mainSheetName: '待审批',
    detailSheets: buildApprovalDetailSheets()
  })
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'contract', subPage: 'contract_approval', subModule: 'approval_basic' },
      exportFormatters
    )
  }
  return { exporting, progressText, handleExport, loadExportColumns }
}
