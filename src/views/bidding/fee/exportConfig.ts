// 投标费用导出配置：费用(fee_form)/用印(seal_form)两个 Tab 各一套
// 配置驱动主体列(跟随字段编排增删) + 固定前后系统列，从 index.vue 抽离控制文件行数
import { ref } from 'vue'
import { getFeeList, getSealList, getExtensionList, type BiddingFee } from '@/api/biddingFee'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 费用列表筛选表单（与 index.vue feeFilter 同构） */
export interface FeeFilterForm {
  biddingName: string
  feeType: string
  status: string
}

// 文件字段统一格式化：有值显示「已上传」，空显示「未上传」
const fileText = (v: unknown) => (v ? '已上传' : '未上传')

/* ============ 费用 Tab（fee_form） ============ */

/** 费用导出格式化器：关联项目取名、缴纳凭证转上传态 */
const feeFormatters: ExportFormatterMap = {
  biddingId: (_v, row) => (row.biddingName as string) ?? '',
  payVoucher: fileText
}
// 固定前置列：费用编号 + 关联合同(非编排系统字段)
const feeLeadColumns: ExportColumn[] = [
  { prop: 'code', label: '费用编号' },
  { prop: 'contractName', label: '关联合同' }
]
// 固定尾部列：到期/回款/凭证/申请人/时间(均不属于 fee_form 编排)
const feeTailColumns: ExportColumn[] = [
  { prop: 'originalDueDate', label: '原到期日期' },
  { prop: 'currentDueDate', label: '当前到期日' },
  { prop: 'refundDate', label: '回款日期' },
  { prop: 'refundAmount', label: '回款金额(元)' },
  { prop: 'refundVoucher', label: '回款凭证', formatter: fileText },
  { prop: 'overdueNote', label: '超期未核销记录' },
  { prop: 'applicant', label: '申请人' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]
// 展期记录明细的主记录关联列：费用编号 + 费用类型
const feeParentColumns = [
  { prop: 'code', label: '费用编号' },
  { prop: 'feeType', label: '费用类型' }
]

/**
 * 费用导出组合式：配置驱动主体列(跟随 fee_form 编排增删) + 固定前后列 + 展期子明细
 * @param filterForm 当前费用筛选表单(reactive)
 */
export function useFeeExport(filterForm: FeeFilterForm) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...feeLeadColumns,
    ...exportMainColumns.value,
    ...feeTailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<BiddingFee>({
    fetchAll: async () => {
      const { data } = await getFeeList({
        biddingName: filterForm.biddingName || undefined,
        feeType: filterForm.feeType || undefined,
        status: filterForm.status || undefined,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '投标费用列表',
    mainSheetName: '投标费用',
    detailSheets: [
      {
        name: '展期记录',
        fetch: async (row) => {
          const { data } = await getExtensionList(row.id as number)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: feeParentColumns,
        columns: [
          { prop: 'newDueDate', label: '申请延期后到期日' },
          { prop: 'reason', label: '延期原因' },
          { prop: 'status', label: '申请状态' },
          { prop: 'reviewer', label: '审核人' },
          { prop: 'reviewTime', label: '审核时间' },
          { prop: 'reviewComment', label: '审核意见' },
          { prop: 'applicant', label: '申请人' },
          { prop: 'applyTime', label: '申请时间' }
        ]
      }
    ]
  })

  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'bidding', subPage: 'bidding_fee', subModule: 'fee_form' },
      feeFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}

/* ============ 用印 Tab（seal_form） ============ */

/** 用印导出格式化器：关联项目取名、附件转上传态 */
const sealFormatters: ExportFormatterMap = {
  biddingId: (_v, row) => (row.biddingName as string) ?? '',
  attachment: fileText
}
// 固定前置列：用印ID(非编排系统字段)
const sealLeadColumns: ExportColumn[] = [{ prop: 'id', label: '用印ID' }]
// 固定尾部列：审批状态/申请人/申请时间(均不属于 seal_form 编排)
const sealTailColumns: ExportColumn[] = [
  { prop: 'status', label: '审批状态' },
  { prop: 'applicant', label: '申请人' },
  { prop: 'applyTime', label: '申请时间' }
]

/**
 * 用印导出组合式：配置驱动主体列(跟随 seal_form 编排增删) + 固定前后列
 * @param getStatus 取当前审批状态筛选值
 */
export function useSealExport(getStatus: () => string) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...sealLeadColumns,
    ...exportMainColumns.value,
    ...sealTailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport({
    fetchAll: async () => {
      const { data } = await getSealList({
        status: getStatus() || undefined,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '用印申请列表'
  })

  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'bidding', subPage: 'bidding_fee', subModule: 'seal_form' },
      sealFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
