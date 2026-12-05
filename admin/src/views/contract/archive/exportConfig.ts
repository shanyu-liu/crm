// 合同归档记录导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 审批历史一对多明细单独成 Sheet，通过合同编号+合同名称关联主表。
import type { Ref } from 'vue'
import { getApprovalHistory, type ArchiveRecord } from '@/api/contractFlow'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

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
 * 归档记录导出组合式：主表列跟随列表列 + 审批历史明细。
 * 列表插槽 #col:status 仅着色、文案即原值，故无需 formatter。
 * @param fetchAll 拉取当前筛选下的全量归档记录，由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 */
export function useArchiveExport(
  fetchAll: () => Promise<ArchiveRecord[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 主表导出列 = 列表当前显示的列（字段/顺序/表头与列表一致，编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value)
  const { exporting, progressText, handleExport } = useExcelExport<ArchiveRecord>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '合同归档记录',
    mainSheetName: '归档记录',
    detailSheets: buildArchiveDetailSheets()
  })
  return { exporting, progressText, handleExport }
}
