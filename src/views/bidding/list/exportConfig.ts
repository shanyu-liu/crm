// 招投标列表导出配置：配置驱动主表列(跟随编排增删) + 一对多子明细 Sheet 定义
// 从 index.vue 抽离，控制页面文件行数（fetch 依赖各接口）
import { ref } from 'vue'
import { getBiddingList, getDocumentList, getCompetitorList, type Bidding } from '@/api/bidding'
import { getReviewList, getChallengeList } from '@/api/biddingReview'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'
import { statusTagMap, type BiddingStatus } from './constants'

/** 招投标列表筛选表单（与列表页 filterForm 同构） */
export interface BiddingFilterForm {
  name: string
  bidUnit: string
  ownerName: string
  status: string | undefined
  createType: string
  deadlineRange: [string, string] | undefined
}

// 导出格式化器：按 dictCode 注入（关联对象取名），与详情页取值口径一致
const exportFormatters: ExportFormatterMap = {
  ownerId: (_v, row) => (row.ownerName as string) ?? '',
  contractId: (_v, row) =>
    row.contractId ? (row.contractName as string) || `合同#${row.contractId}` : '-'
}
// 固定前置列：系统字段(不参与编排)
const biddingLeadColumns: ExportColumn[] = [{ prop: 'code', label: '项目编号' }]
// 固定尾部列：立项方式/状态/结果字段/时间等(均不属于 basic_info 编排)
const biddingTailColumns: ExportColumn[] = [
  { prop: 'createType', label: '立项方式' },
  {
    prop: 'status',
    label: '投标状态',
    formatter: (v) => statusTagMap[v as BiddingStatus]?.label || String(v ?? '')
  },
  { prop: 'winAmount', label: '中标金额(万元)' },
  { prop: 'winRank', label: '中标排名' },
  { prop: 'score', label: '我司得分' },
  { prop: 'resultRemark', label: '投标结果说明' },
  { prop: 'customerCategory', label: '客户大类' },
  { prop: 'failReason', label: '废标/流标原因' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

// 明细表统一的主记录关联列：项目编号 + 项目名称
export const biddingParentColumns: ExportColumn[] = [
  { prop: 'code', label: '项目编号' },
  { prop: 'name', label: '项目名称' }
]
/** 一对多子明细 Sheet 定义（fetch 按项目 ID 拉取，分页接口取 data.list） */
export const biddingDetailSheets = [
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
      { prop: 'ocrConfidence', label: 'OCR置信度' },
      { prop: 'uploadTime', label: '上传时间' }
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
      { prop: 'remark', label: '备注' }
    ]
  },
  {
    name: '评审',
    // getReviewList 为分页接口，按 biddingId 过滤后取 data.list
    fetch: async (row: { id: number }) => {
      const { data } = await getReviewList({ biddingId: row.id, page: 1, pageSize: 99999 })
      return (data?.list || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'name', label: '复盘项目名称' },
      { prop: 'reviewType', label: '复盘类型' },
      { prop: 'owner', label: '复盘负责人' },
      { prop: 'startDate', label: '开始日期' },
      { prop: 'planEndDate', label: '计划完成日期' },
      { prop: 'actualEndDate', label: '实际完成日期' },
      { prop: 'projectSummary', label: '项目基本情况' },
      { prop: 'coreReason', label: '核心原因' },
      { prop: 'advantage', label: '优势分析' },
      { prop: 'weakness', label: '问题与不足' },
      { prop: 'experience', label: '经验沉淀' },
      { prop: 'status', label: '复盘状态' },
      { prop: 'createTime', label: '创建时间' }
    ]
  },
  {
    name: '质疑',
    // getChallengeList 为分页接口，按 biddingId 过滤后取 data.list
    fetch: async (row: { id: number }) => {
      const { data } = await getChallengeList({ biddingId: row.id, page: 1, pageSize: 99999 })
      return (data?.list || []) as unknown as Record<string, unknown>[]
    },
    parentColumns: biddingParentColumns,
    columns: [
      { prop: 'content', label: '质疑内容' },
      { prop: 'submitTime', label: '提交时间' },
      { prop: 'replyDeadline', label: '回复截止时间' },
      { prop: 'replyContent', label: '回复内容' },
      { prop: 'reviewer', label: '审核人' },
      { prop: 'status', label: '审核状态' },
      { prop: 'createTime', label: '创建时间' }
    ]
  }
]

/**
 * 招投标导出组合式：封装导出格式化、动态主体列拉取与 Excel 编排
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @returns exporting/progressText/handleExport 及 loadExportColumns（onMounted 调用）
 */
export function useBiddingExport(filterForm: BiddingFilterForm, isVoid?: () => boolean) {
  // 配置驱动的主体列：跟随「页面字段编排 / 招投标详情 / 基本信息」增删，onMounted 拉取
  const exportMainColumns = ref<ExportColumn[]>([])
  // 完整导出列 getter：前置 + 动态主体 + 尾部（导出时惰性求值，配置变更即生效）
  const buildExportColumns = (): ExportColumn[] => [
    ...biddingLeadColumns,
    ...exportMainColumns.value,
    ...biddingTailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Bidding>({
    fetchAll: async () => {
      const voided = isVoid ? isVoid() : false
      const { data } = await getBiddingList({
        name: filterForm.name || undefined,
        bidUnit: filterForm.bidUnit || undefined,
        ownerName: filterForm.ownerName || undefined,
        // 作废 Tab 固定按「项目作废」导出，进行中 Tab 沿用筛选状态
        status: voided ? '项目作废' : filterForm.status,
        createType: filterForm.createType || undefined,
        bidDeadlineStart: filterForm.deadlineRange?.[0] || undefined,
        bidDeadlineEnd: filterForm.deadlineRange?.[1] || undefined,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: () => (isVoid && isVoid() ? '招投标项目列表-已作废' : '招投标项目列表'),
    mainSheetName: '招投标项目',
    detailSheets: biddingDetailSheets
  })

  // 拉取配置驱动的导出主体列(跟随基本信息编排增删),失败则主体列为空、仅导出前后固定列
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'bidding', subPage: 'bidding_detail', subModule: 'basic_info' },
      exportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}

