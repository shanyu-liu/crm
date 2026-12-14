// 投标费用导出配置：主表列与费用列表列一模一样（字段/顺序/表头），由列表列派生；
// 延期记录明细 Sheet 不属于列表，保持独立列定义。从 index.vue 抽离控制文件行数
import type { Ref } from 'vue'
import {
  getFeeList,
  getExtensionList,
  getRepayList,
  getOverdueFeedbackList,
  overdueFeedbackStatusText,
  type BiddingFee,
  type FeeListParams
} from '@/api/biddingFee'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import {
  listToExportColumns,
  type ExportFormatterMap
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { fetchAllPages } from '@/utils/http/pagination'
import { mergeExportColumns } from '@/utils/exportColumnMerge'

/** 费用列表筛选表单（与 index.vue feeFilter 同构） */
export interface FeeFilterForm {
  /** 费用申请ID（业务编号，模糊匹配） */
  code: string
  biddingName: string
  feeType: string
  applyStatus: string
  payoutStatus: string
  applyDeptId: number | null
  industryLine: string
  /** 发起人：所选人员的人员档案编号（D83，未选为 null） */
  applicantId: number | null
  payerUnit: string
  payeeAccount: string
  voidStatus: string
  /** 拆分类型：未拆分 / 已拆分 / 拆分生成 */
  splitType: string
  /** 日期区间 [起, 止]（YYYY-MM-DD） */
  applyRange: [string, string] | null
  approveRange: [string, string] | null
  refundRange: [string, string] | null
}

/** 空筛选表单（初始化 / 重置共用） */
export function emptyFeeFilter(): FeeFilterForm {
  return {
    code: '',
    biddingName: '',
    feeType: '',
    applyStatus: '',
    payoutStatus: '',
    applyDeptId: null,
    industryLine: '',
    applicantId: null,
    payerUnit: '',
    payeeAccount: '',
    voidStatus: '',
    splitType: '',
    applyRange: null,
    approveRange: null,
    refundRange: null
  }
}

/** 筛选表单 → 列表查询参数（列表与导出共用，保证导出与所见一致） */
export function toFeeListParams(f: FeeFilterForm): FeeListParams {
  const s = (v: string) => v?.trim() || undefined
  return {
    code: s(f.code),
    biddingName: s(f.biddingName),
    feeType: f.feeType || undefined,
    applyStatus: f.applyStatus || undefined,
    payoutStatus: f.payoutStatus || undefined,
    applyDeptId: f.applyDeptId ?? undefined,
    industryLine: f.industryLine || undefined,
    applicantId: f.applicantId ?? undefined,
    payerUnit: s(f.payerUnit),
    payeeAccount: s(f.payeeAccount),
    voidStatus: f.voidStatus || undefined,
    splitType: f.splitType || undefined,
    applyStart: f.applyRange?.[0] || undefined,
    applyEnd: f.applyRange?.[1] || undefined,
    approveStart: f.approveRange?.[0] || undefined,
    approveEnd: f.approveRange?.[1] || undefined,
    refundStart: f.refundRange?.[0] || undefined,
    refundEnd: f.refundRange?.[1] || undefined
  }
}

// 「是否作废」文案：与列表 VoidStatusTag 同口径（正常/缺省→否、已作废→是、作废审批中原样）
const VOID_TEXT: Record<string, string> = { 正常: '否', 作废审批中: '作废审批中', 已作废: '是' }

/** 费用导出格式化器：对齐列表 #col 插槽的显示口径（申请/出款状态文案即原值，无需配置） */
const feeFormatters: ExportFormatterMap = {
  // #col:voidStatus：VoidStatusTag 把派生状态转成「是否作废」展示值
  voidStatus: (v) => VOID_TEXT[String(v || '正常')] ?? VOID_TEXT.正常,
  attachments: (v) =>
    Array.isArray(v)
      ? v
          .map((attachment) => {
            const file = attachment as { name?: string; size?: number }
            return file.name ? `${file.name}${file.size == null ? '' : ` (${file.size} KB)`}` : ''
          })
          .filter(Boolean)
          .join('、')
      : ''
}
// 延期记录明细的主记录关联列：费用申请ID + 费用类型
const feeParentColumns = [
  { prop: 'code', label: '费用申请ID' },
  { prop: 'feeType', label: '费用类型' }
]

/**
 * 费用导出组合式：主表列跟随费用列表列 + 延期子明细
 * @param filterForm 当前费用筛选表单(reactive)
 * @param listColumns 费用列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 费用列表当前隐藏的列
 */
export function useFeeExport(
  filterForm: FeeFilterForm,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>
) {
  // 主表导出列 = 费用列表当前显示的列（字段/顺序/表头与列表一致，编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    mergeExportColumns(listToExportColumns(listColumns.value, hiddenCodes.value, feeFormatters), [
      { prop: 'remark', label: '备注' },
      { prop: 'attachments', label: '附件文件名', formatter: feeFormatters.attachments }
    ])

  const { exporting, progressText, handleExport } = useExcelExport<BiddingFee>({
    fetchAll: () => fetchAllPages((p) => getFeeList({ ...toFeeListParams(filterForm), ...p })),
    columns: buildExportColumns,
    fileName: '投标费用列表',
    mainSheetName: '投标费用',
    detailSheets: [
      {
        name: '收款账户',
        fetch: async (row) => (row.accounts || []) as unknown as Record<string, unknown>[],
        parentColumns: feeParentColumns,
        columns: [
          { prop: 'accountName', label: '帐户名' },
          { prop: 'bankName', label: '总行' },
          { prop: 'branchName', label: '开户行' },
          { prop: 'accountNo', label: '银行账号' },
          { prop: 'amount', label: '金额(元)' },
          { prop: 'payeeType', label: '收款对象' },
          { prop: 'isBasicAccount', label: '是否基本户' },
          { prop: 'payRemark', label: '打款备注' }
        ]
      },
      {
        name: '拆分记录',
        fetch: async (row) => (row.splitFees || []) as unknown as Record<string, unknown>[],
        parentColumns: feeParentColumns,
        columns: [
          { prop: 'code', label: '拆分费用申请ID' },
          { prop: 'feeType', label: '费用类型' },
          { prop: 'amount', label: '金额(元)' },
          { prop: 'applyStatus', label: '申请状态' },
          { prop: 'createTime', label: '创建时间' }
        ]
      },
      {
        name: '延期记录',
        fetch: async (row) => {
          const { data } = await getExtensionList(row.id as number)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: feeParentColumns,
        columns: [
          { prop: 'newDueDate', label: '申请延期后到期日' },
          { prop: 'reason', label: '延期原因' },
          // 表头与费用详情「延期记录」页签的「状态」列同名
          { prop: 'status', label: '状态' },
          { prop: 'reviewer', label: '审核人' },
          { prop: 'reviewTime', label: '审核时间' },
          { prop: 'reviewComment', label: '审核意见' },
          { prop: 'applicant', label: '申请人' },
          { prop: 'applyTime', label: '申请时间' },
          { prop: 'contractName', label: '关联合同' },
          { prop: 'noContractReason', label: '无法关联合同原因' },
          {
            prop: 'attachments',
            label: '附件文件名',
            formatter: feeFormatters.attachments
          }
        ]
      },
      {
        name: '还款记录',
        fetch: async (row) => {
          const { data } = await getRepayList(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: feeParentColumns,
        columns: [
          { prop: 'code', label: '还款单号' },
          { prop: 'amount', label: '还款金额(元)' },
          { prop: 'unconfirmedSnapshot', label: '申请时未确认金额(元)' },
          { prop: 'remark', label: '备注' },
          { prop: 'status', label: '状态' },
          { prop: 'reviewer', label: '审核人' },
          { prop: 'reviewTime', label: '审核时间' },
          { prop: 'reviewComment', label: '审核意见' },
          { prop: 'applicant', label: '申请人' },
          { prop: 'applyTime', label: '申请时间' },
          { prop: 'attachments', label: '附件文件名', formatter: feeFormatters.attachments }
        ]
      },
      {
        name: '超期反馈',
        fetch: async (row) => {
          const { data } = await getOverdueFeedbackList(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: feeParentColumns,
        columns: [
          { prop: 'code', label: '反馈单号' },
          { prop: 'dueDateSnapshot', label: '提交时预计回款时间' },
          { prop: 'overdueDaysSnapshot', label: '提交时超期天数' },
          { prop: 'unconfirmedSnapshot', label: '提交时未确认金额(元)' },
          { prop: 'reason', label: '未还原因' },
          { prop: 'nextRemindTime', label: '下次提醒时间' },
          { prop: 'status', label: '状态', formatter: (v) => overdueFeedbackStatusText(v) },
          { prop: 'reviewer', label: '审核人' },
          { prop: 'reviewTime', label: '审核时间' },
          { prop: 'reviewComment', label: '审核意见' },
          { prop: 'applicant', label: '申请人' },
          { prop: 'applyTime', label: '申请时间' },
          { prop: 'attachments', label: '附件文件名', formatter: feeFormatters.attachments }
        ]
      }
    ]
  })

  return { exporting, progressText, handleExport }
}
