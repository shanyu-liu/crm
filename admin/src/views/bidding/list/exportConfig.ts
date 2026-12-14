// 招投标列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生 + 一对多子明细 Sheet 定义
// 从 index.vue 抽离，控制页面文件行数（fetch 依赖各接口）
import type { Ref } from 'vue'
import {
  getBiddingList,
  getDocumentList,
  getCompetitorList,
  getBiddingCostEstimations,
  type Bidding,
  type BiddingListParams
} from '@/api/bidding'
import { getReviewList, getChallengeList } from '@/api/biddingReview'
import { fetchAllPages } from '@/utils/http/pagination'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import {
  listToExportColumns,
  type ExportFormatterMap
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { mergeExportColumns } from '@/utils/exportColumnMerge'
import { statusTagMap, initApprovalTagMap, VOIDED_STATUS_LABEL, voidedTag } from './constants'
import { formatRegionText } from '@/utils/constants/chinaRegion'

/** 是否作废导出文案：与页面 VoidStatusTag 同口径（正常→否、已作废→是、审批中原样） */
const VOID_TEXT: Record<string, string> = { 正常: '否', 已作废: '是' }
const voidText = (v: unknown) => VOID_TEXT[String(v || '正常')] ?? String(v)
/** 质疑回复状态导出文案：与页面 ReviewTab 同口径（待审核即尚未登记回复，显示「未回复」） */
const challengeReplyStatusText = (v: unknown) => (v === '待审核' ? '未回复' : String(v ?? ''))
const formatAttachmentNames = (value: unknown) =>
  Array.isArray(value)
    ? value
        .map((item) => (item as { name?: string }).name)
        .filter(Boolean)
        .join('、')
    : ''

/** 招投标列表筛选表单（与列表页 filterForm 同构） */
export interface BiddingFilterForm {
  /** 项目编号（模糊匹配） */
  code: string
  name: string
  /** 所属客户名称（模糊匹配） */
  customerName: string
  /** 投标负责人人员档案编号（精确匹配） */
  ownerId: number | null
  /** 交付负责人人员档案编号（精确匹配） */
  deliveryOwnerId: number | null
  /** 市场负责人人员档案编号（精确匹配） */
  marketOwnerId: number | null
  /** 投标结果筛选值（请求时作为 bidResult 传给接口） */
  status: string | undefined
  /** 项目状态（立项审批） */
  approvalStatus: string
  createType: string
  /** 创建方式（常规创建/快捷创建） */
  createMode: string
  /** 标的性质（新标/续标） */
  bidType: string
  deadlineRange: [string, string] | undefined
}

/**
 * 招投标列表筛选初始值：页面初始化与重置共用，新增筛选项只改这一处
 * @returns 全部条件为空的筛选表单
 */
export function createBiddingFilterForm(): BiddingFilterForm {
  return {
    code: '',
    name: '',
    customerName: '',
    ownerId: null,
    deliveryOwnerId: null,
    marketOwnerId: null,
    status: undefined,
    approvalStatus: '',
    createType: '',
    createMode: '',
    bidType: '',
    deadlineRange: undefined
  }
}

/**
 * 招投标列表查询参数（列表查询与导出拉全量共用，避免导出漏传筛选条件）
 * @param filterForm 当前筛选表单
 * @param voided 是否「已作废」Tab：只拉已作废项目；进行中 Tab 不传，服务端默认排除已作废
 * @returns 不含分页的查询参数
 */
export function buildBiddingQuery(
  filterForm: BiddingFilterForm,
  voided: boolean
): Omit<BiddingListParams, 'page' | 'pageSize'> {
  return {
    code: filterForm.code || undefined,
    name: filterForm.name || undefined,
    customerName: filterForm.customerName || undefined,
    // 人员筛选按人员档案编号精确匹配（D1），未选时不传
    ownerId: filterForm.ownerId ?? undefined,
    deliveryOwnerId: filterForm.deliveryOwnerId ?? undefined,
    marketOwnerId: filterForm.marketOwnerId ?? undefined,
    voided: voided ? true : undefined,
    bidResult: filterForm.status || undefined,
    // 项目状态筛选必须同步传给导出，否则界面筛出 5 条导出拿全量
    approvalStatus: filterForm.approvalStatus || undefined,
    createType: filterForm.createType || undefined,
    createMode: filterForm.createMode || undefined,
    bidType: filterForm.bidType || undefined,
    bidDeadlineStart: filterForm.deadlineRange?.[0] || undefined,
    bidDeadlineEnd: filterForm.deadlineRange?.[1] || undefined
  }
}

// 导出格式化器：对齐列表 #col 插槽的显示口径（tag 列文案由 tagMaps 自动转换）
const exportFormatters: ExportFormatterMap = {
  bidResult: (v) => (v as string) || '—',
  approvalStatus: (v, row) => (row.voided ? VOIDED_STATUS_LABEL : (v as string) || '—'),
  // #col:budget：0 也视为空显示「-」，非空导出原数值
  budget: (v) => (v ? (v as number) : '-'),
  // #col:bidDeadline：截止时间可能为空，显示「-」
  bidDeadline: (v) => (v as string) || '-',
  // #col:region：省市数组导出为「省/市」
  region: (v) => formatRegionText(v)
}
// tag 列文案映射：与列表 :tag-maps 同源
const exportTagMaps = {
  bidResult: statusTagMap,
  approvalStatus: { ...initApprovalTagMap, [VOIDED_STATUS_LABEL]: voidedTag }
}

// 明细表统一的主记录关联列：项目编号 + 项目名称
export const biddingParentColumns: ExportColumn[] = [
  { prop: 'code', label: '项目编号' },
  { prop: 'name', label: '项目名称' }
]
/** 一对多子明细 Sheet 定义（fetch 按项目 ID 拉取，分页接口取 data.list） */
export const biddingDetailSheets = [
  {
    name: '项目附件',
    fetch: async (row: Bidding) => (row.attachments || []) as unknown as Record<string, unknown>[],
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'name', label: '文件名' },
      { prop: 'size', label: '大小(KB)' }
    ]
  },
  {
    name: '开标结果',
    fetch: async (row: Bidding) => (row.openResults || []) as unknown as Record<string, unknown>[],
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'winSection', label: '中标标段' },
      { prop: 'winRank', label: '我司排名' },
      { prop: 'projectStartTime', label: '项目开始时间' },
      { prop: 'projectEndTime', label: '项目结束时间' },
      { prop: 'ourQuote', label: '我司投标报价(万元)' },
      { prop: 'score', label: '我司最终得分' },
      { prop: 'winnerUnit', label: '中标单位' },
      { prop: 'winAmount', label: '中标金额(万元)' },
      { prop: 'actualWinAmount', label: '实际中标金额(万元)' },
      { prop: 'resultStatus', label: '开标结果状态' },
      { prop: 'failReason', label: '废标/未中标原因' },
      {
        prop: 'publishLinks',
        label: '公示链接/说明',
        formatter: (value: unknown) => (Array.isArray(value) ? value.join('、') : '')
      },
      { prop: 'publishAttachments', label: '公示附件文件名', formatter: formatAttachmentNames },
      {
        prop: 'openSummaryAttachments',
        label: '开标一览表附件文件名',
        formatter: formatAttachmentNames
      },
      { prop: 'resultAttachments', label: '其他附件文件名', formatter: formatAttachmentNames },
      { prop: 'recordTime', label: '录入时间' },
      { prop: 'creatorName', label: '创建人' },
      { prop: 'updateTime', label: '更新时间' },
      { prop: 'remark', label: '备注' }
    ]
  },
  {
    name: '成本测算',
    fetch: async (row: { id: number }) => {
      const { data } = await getBiddingCostEstimations(row.id)
      return (data || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'version', label: '版本号' },
      { prop: 'fileName', label: '文件名' },
      { prop: 'fileSize', label: '大小(KB)' },
      { prop: 'remark', label: '版本说明' },
      {
        prop: 'approvalStatus',
        label: '审批状态',
        formatter: (v: unknown) => String(v || '历史版本')
      },
      { prop: 'currentNode', label: '当前审批节点' },
      { prop: 'uploader', label: '上传人' },
      { prop: 'uploadTime', label: '上传时间' }
    ]
  },
  {
    name: '招标文件',
    fetch: async (row: { id: number }) => {
      const { data } = await getDocumentList(row.id)
      return (data || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'docType', label: '文件类型' },
      { prop: 'fileName', label: '文件名' },
      { prop: 'fileSize', label: '文件大小(KB)' },
      { prop: 'description', label: '说明' },
      { prop: 'bidDeadline', label: '投标截止时间' },
      { prop: 'announceTime', label: '公告发布时间' },
      { prop: 'uploader', label: '上传人' },
      { prop: 'uploadTime', label: '上传时间' },
      // 作废保留留痕：导出带上是否作废，避免已作废文件混在有效文件里看不出
      { prop: 'voidStatus', label: '是否作废', formatter: voidText }
    ]
  },
  {
    name: '竞对',
    fetch: async (row: { id: number }) => {
      const { data } = await getCompetitorList(row.id)
      return (data || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'company', label: '竞对单位' },
      { prop: 'quote', label: '报价(万元)' },
      { prop: 'score', label: '得分' },
      { prop: 'rank', label: '排名' },
      { prop: 'isWin', label: '是否中标', formatter: (v: unknown) => (v ? '是' : '否') },
      { prop: 'remark', label: '备注' },
      { prop: 'voidStatus', label: '是否作废', formatter: voidText }
    ]
  },
  {
    name: '评审',
    // getReviewList 为分页接口，按 biddingId 过滤后翻页拉全量
    fetch: async (row: { id: number }) => {
      const list = await fetchAllPages((p) => getReviewList({ biddingId: row.id, ...p }))
      return list as unknown as Record<string, unknown>[]
    },
    parentColumns: biddingParentColumns,
    // 列与复盘表单（ReviewForm）对齐：表单没有的开始日期/实际完成日期/项目基本情况不导出
    columns: [
      { prop: 'name', label: '复盘项目名称' },
      { prop: 'reviewType', label: '复盘类型' },
      { prop: 'owner', label: '复盘负责人' },
      { prop: 'reviewer', label: '评审人' },
      { prop: 'reviewComment', label: '评审意见' },
      { prop: 'coreReason', label: '核心原因' },
      { prop: 'advantage', label: '优势分析' },
      { prop: 'weakness', label: '问题与不足' },
      { prop: 'experience', label: '经验沉淀' },
      { prop: 'attachments', label: '复盘附件文件名', formatter: formatAttachmentNames },
      { prop: 'voidStatus', label: '是否作废', formatter: voidText },
      { prop: 'createTime', label: '创建时间' }
    ]
  },
  {
    name: '质疑',
    // getChallengeList 为分页接口，按 biddingId 过滤后翻页拉全量
    fetch: async (row: { id: number }) => {
      const list = await fetchAllPages((p) => getChallengeList({ biddingId: row.id, ...p }))
      return list as unknown as Record<string, unknown>[]
    },
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'content', label: '质疑内容' },
      { prop: 'submitTime', label: '提交时间' },
      { prop: 'replyDeadline', label: '回复截止时间' },
      { prop: 'replyContent', label: '回复内容' },
      { prop: 'reviewer', label: '审核人' },
      // 表头与页面「回复状态」列同名，取值同页面：待审核导出为「未回复」
      { prop: 'status', label: '回复状态', formatter: challengeReplyStatusText },
      { prop: 'voidStatus', label: '是否作废', formatter: voidText },
      { prop: 'createTime', label: '创建时间' }
    ]
  }
]

/**
 * 招投标导出组合式：封装导出格式化与 Excel 编排，主表列跟随列表列
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @param isVoid 当前是否处于「已作废」Tab
 * @returns exporting/progressText/handleExport
 */
export function useBiddingExport(
  filterForm: BiddingFilterForm,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>,
  isVoid?: () => boolean
) {
  // 主表导出列 = 列表当前显示的列（字段/顺序/表头与列表一致，编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    mergeExportColumns(
      listToExportColumns(listColumns.value, hiddenCodes.value, exportFormatters, exportTagMaps),
      [
        // 子明细 Sheet 以项目编号+名称关联主表：列表编排里没有这两列时兜底追加
        { prop: 'code', label: '项目编号' },
        { prop: 'name', label: '项目名称' },
        { prop: 'createType', label: '立项方式' },
        { prop: 'createMode', label: '创建方式' },
        { prop: 'createTime', label: '创建时间' },
        { prop: 'updateTime', label: '更新时间' },
        {
          prop: 'attachments',
          label: '项目附件文件名',
          formatter: formatAttachmentNames
        }
      ]
    )

  const { exporting, progressText, handleExport } = useExcelExport<Bidding>({
    fetchAll: async () => {
      // 与列表同口径：作废 Tab 只导出已作废项目
      const query = buildBiddingQuery(filterForm, isVoid ? isVoid() : false)
      return fetchAllPages((p) => getBiddingList({ ...query, ...p }))
    },
    columns: buildExportColumns,
    fileName: () => (isVoid && isVoid() ? '招投标项目列表-已作废' : '招投标项目列表'),
    mainSheetName: '招投标项目',
    detailSheets: biddingDetailSheets
  })

  return { exporting, progressText, handleExport }
}
