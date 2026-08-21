// 合同列表导出配置：配置驱动主表列(跟随编排增删) + 一对多子明细 Sheet 定义
// 抽离自 index.vue，避免组件超出单文件 500 行硬性规则
import { ref } from 'vue'
import { getContractList, getPaymentList, getInvoiceList, type Contract } from '@/api/contract'
import { getApprovalHistory } from '@/api/contractFlow'
import { useExcelExport } from '@/composables/useExcelExport'
import { DRAFT_MODE_MAP } from './constants'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 合同列表筛选表单（与列表页 filterForm 同构） */
export interface ContractFilterForm {
  code: string
  name: string
  customerName: string
  status: string
  draftMode: string
  signStatus: string
  /** 负责人姓名（模糊匹配） */
  ownerName?: string
  /** 签订日期区间 [起, 止] */
  dateRange?: [string, string]
}

/** 合同类型枚举（与详情保持一致） */
// 起拟方式映射统一由 constants.ts 提供，此处仅在导出列 formatter 中使用
export const CONTRACT_TYPE_MAP: Record<number, string> = {
  1: '框架合同',
  2: '商务合同',
  3: '战略合同',
  4: '常规合同',
  5: '子合同',
  6: '备忘录',
  7: '终止合同'
}

// 明细表统一的主记录关联列：合同ID + 合同名称
const contractParentColumns = [
  { prop: 'id', label: '合同ID' },
  { prop: 'name', label: '合同名称' }
]

// 导出格式化器：按 dictCode 注入（枚举/布尔转文案、关联对象取名、周期拼接），与详情页取值口径一致
const exportFormatters: ExportFormatterMap = {
  contractType: (v) => CONTRACT_TYPE_MAP[v as number] || '-',
  customerId: (_v, row) => (row.customerName as string) ?? '',
  // 签订主体列取冗余存储的主体名称（编排字段为 signSubjectId）
  signSubjectId: (_v, row) => (row.signSubjectName as string) ?? '',
  biddingId: (_v, row) => (row.biddingName as string) ?? '',
  legalReview: (v) => (v ? '是' : '否'),
  grossProfitRate: (_v, row) => {
    // 预估毛利率 = 预估毛利 / 合同金额，缺任一项返回 '-'
    const amount = Number(row.amount)
    const gross = Number(row.grossProfit)
    if (!amount || Number.isNaN(gross)) return '-'
    return `${((gross / amount) * 100).toFixed(2)}%`
  },
  dateRange: (_v, row) => {
    // 编排单字段「合同周期」在导出拆解为：签订 / 生效 / 到期，无值以 '-' 占位
    const sign = (row.signDate as string) || '-'
    const eff = (row.effectiveDate as string) || '-'
    const exp = (row.expiryDate as string) || '-'
    return `签订${sign} ｜ 生效${eff} ｜ 到期${exp}`
  }
}
// 固定前置列：系统字段(不参与编排)
const contractLeadColumns: ExportColumn[] = [
  { prop: 'id', label: '合同ID' },
  { prop: 'code', label: '合同编号' }
]
// 固定尾部列：起拟/状态/归档/负责人/账户/主体/时间等(均不属于 basic_info 编排)
const contractTailColumns: ExportColumn[] = [
  { prop: 'draftMode', label: '起拟方式', formatter: (v) => DRAFT_MODE_MAP[v as string] || '-' },
  { prop: 'signStatus', label: '签订状态' },
  { prop: 'contractRelation', label: '合同关系' },
  { prop: 'status', label: '合同状态' },
  { prop: 'archiveStatus', label: '归档状态' },
  { prop: 'ownerName', label: '负责人' },
  { prop: 'paymentAccount', label: '收款账户' },
  { prop: 'subject', label: '合同标的' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/** 一对多子明细 Sheet：收款计划 / 发票 / 审批历史，均以合同自身 id 为主键拉取 */
export const contractDetailSheets = [
  {
    name: '收款计划',
    fetch: async (row: { id: number }) => {
      const { data } = await getPaymentList(row.id)
      return (data || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: contractParentColumns,
    columns: [
      { prop: 'planAmount', label: '计划收款金额(万元)' },
      { prop: 'planDate', label: '计划收款日期' },
      { prop: 'actualAmount', label: '实际收款金额(万元)' },
      { prop: 'actualDate', label: '实际收款日期' },
      { prop: 'status', label: '收款状态' },
      { prop: 'remark', label: '备注' }
    ]
  },
  {
    name: '发票',
    fetch: async (row: { id: number }) => {
      const { data } = await getInvoiceList(row.id)
      return (data || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: contractParentColumns,
    columns: [
      { prop: 'invoiceNo', label: '发票号码' },
      { prop: 'amount', label: '开票金额(万元)' },
      { prop: 'invoiceDate', label: '开票日期' },
      { prop: 'taxRate', label: '税率(%)' },
      { prop: 'status', label: '开票状态' },
      { prop: 'remark', label: '备注' }
    ]
  },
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
 * 合同导出组合式：封装导出格式化、动态主体列拉取与 Excel 编排
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @returns exporting/progressText/handleExport 及 loadExportColumns（onMounted 调用）
 */
export function useContractExport(filterForm: ContractFilterForm, isVoid?: () => boolean) {
  // 配置驱动的主体列：跟随「页面字段编排 / 合同详情 / 基本信息」增删，onMounted 拉取
  const exportMainColumns = ref<ExportColumn[]>([])
  // 完整导出列 getter：前置 + 动态主体 + 尾部（导出时惰性求值，配置变更即生效）
  const buildExportColumns = (): ExportColumn[] => [
    ...contractLeadColumns,
    ...exportMainColumns.value,
    ...contractTailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Contract>({
    fetchAll: async () => {
      const voided = isVoid ? isVoid() : false
      const { data } = await getContractList({
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        // 作废 Tab 固定按「已作废」导出，进行中 Tab 沿用筛选状态
        status: voided ? '已作废' : filterForm.status || undefined,
        draftMode: filterForm.draftMode || undefined,
        signStatus: filterForm.signStatus || undefined,
        ownerName: filterForm.ownerName || undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: () => (isVoid && isVoid() ? '合同列表-已作废' : '合同列表'),
    mainSheetName: '合同',
    detailSheets: contractDetailSheets
  })

  // 拉取配置驱动的导出主体列(跟随基本信息编排增删),失败则主体列为空、仅导出前后固定列
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'contract', subPage: 'contract_detail', subModule: 'basic_info' },
      exportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
