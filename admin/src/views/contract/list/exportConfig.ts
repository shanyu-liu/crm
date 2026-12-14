// 合同列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生 + 一对多子明细 Sheet 定义
// 抽离自 index.vue，避免组件超出单文件 500 行硬性规则
import type { Ref } from 'vue'
import { getContractList, type Contract } from '@/api/contract'
import { getApprovalHistory } from '@/api/contractFlow'
import type { PlacementFieldItem } from '@/api/dictionary'
import { fetchAllPages } from '@/utils/http/pagination'
import { useExcelExport } from '@/composables/useExcelExport'
import {
  listToExportColumns,
  type ExportFormatterMap
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { mergeExportColumns } from '@/utils/exportColumnMerge'
import {
  calcGrossProfitRate,
  contractDueDate,
  getContractStatusDisplay
} from '@/config/contractRules'

// 筛选表单与查询参数映射抽到零依赖的 filterQuery.ts（探针可直接实跑），此处转出保持原导入路径可用
import { buildContractQuery, type ContractFilterForm } from './filterQuery'
export {
  buildContractQuery,
  createContractFilterForm,
  type ContractFilterForm
} from './filterQuery'

// 明细表统一的主记录关联列：合同编号 + 合同名称
const contractParentColumns = [
  { prop: 'code', label: '合同编号' },
  { prop: 'name', label: '合同名称' }
]

// 导出格式化器：对齐列表 #col 插槽的显示口径（导出供探针核对同一份口径）
export const contractExportFormatters: ExportFormatterMap = {
  // #col:status：状态显示名同列表（扫描件已归档导出为「审批通过」），后附在审标记，导出拼为「状态（在审流程）」
  status: (v, row) => {
    const status = getContractStatusDisplay(String(v ?? ''))
    return row.pendingAction ? `${status}（${row.pendingAction as string}）` : status
  },
  // 毛利率：记录不存该值，与详情 #detail:grossProfitRate 同口径按 毛利/总金额 计算
  grossProfitRate: (_, row) =>
    calcGrossProfitRate(row.amount as number | null, row.grossProfit as number | null) || '-',
  // #col:expiryDate：到期日期取有效到期日（顺延审批通过后为顺延到期日期），与列表、筛选同口径
  expiryDate: (_, row) => contractDueDate(row as Partial<Contract>) || '-'
}

/** 一对多子明细 Sheet：审批历史，以合同自身 id 为主键拉取 */
export const contractDetailSheets = [
  {
    name: '审批历史',
    fetch: async (row: { id: number }) => {
      const { data } = await getApprovalHistory(row.id)
      return (data || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: contractParentColumns,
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

/**
 * 合同导出组合式：封装导出格式化与 Excel 编排，主表列跟随列表列
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @returns exporting/progressText/handleExport
 */
export function useContractExport(
  filterForm: ContractFilterForm,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 主表导出列 = 列表当前显示的列（字段/顺序/表头与列表一致，编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    mergeExportColumns(
      listToExportColumns(listColumns.value, hiddenCodes.value, contractExportFormatters),
      [
        { prop: 'code', label: '合同编号' },
        { prop: 'createTime', label: '创建时间' },
        { prop: 'updateTime', label: '更新时间' },
        { prop: 'customerCode', label: '客户编号' },
        { prop: 'signSubjectCode', label: '我方主体编号' },
        { prop: 'biddingCode', label: '招投标项目编号' }
      ]
    )

  const { exporting, progressText, handleExport } = useExcelExport<Contract>({
    fetchAll: () =>
      fetchAllPages((p) => getContractList({ ...buildContractQuery(filterForm), ...p })),
    columns: buildExportColumns,
    fileName: '合同列表',
    mainSheetName: '合同',
    detailSheets: contractDetailSheets
  })

  return { exporting, progressText, handleExport }
}
