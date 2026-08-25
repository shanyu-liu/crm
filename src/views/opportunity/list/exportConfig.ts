/**
 * 商机列表导出配置：格式化器 + 固定前后列 + 配置驱动主体列 + Excel 编排
 * 主体列跟随「页面字段编排 / 商机详情 / 基本信息」增删（loadExportColumns 拉取）；
 * 系统/状态/爬虫/时间等字段不参与编排，作为固定前置/尾部列。
 * 一对多明细（跟进记录/立项分配历史/成本测算）各成一个 Sheet，通过商机编号+名称关联主表。
 */
import { ref } from 'vue'
import {
  getOpportunityList,
  getVoidOpportunityList,
  getFollowList,
  getBiddingAssignHistory,
  sourceMap,
  leadLevelTagMap,
  stageTagMap,
  mapMultiLabels,
  formatRegionsText,
  invalidReasonMap,
  assignStatusMap,
  BUSINESS_TYPE_OPTIONS,
  type Opportunity
} from '@/api/opportunity'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns, type ExportFormatterMap } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 商机列表筛选表单（与列表页 filterForm 同构） */
export interface OpportunityFilterForm {
  name: string
  customerName: string
  stage: number | undefined
  source: number | undefined
  leadLevel: string | undefined
  ownerId: number | undefined
  creatorId: number | undefined
  dateRange: string[]
}

/**
 * 商机导出组合式：封装导出格式化、动态主体列拉取与 Excel 编排
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @returns exporting/progressText/handleExport 及 loadExportColumns（onMounted 调用）
 */
// 商机导出格式化器：按 dictCode 注入（枚举/多选转文案、关联对象取名），与详情页取值口径一致
// 模块级导出，供衍生视图（待分配/公海池）复用同一套 basic_info 编排取值口径
export const opportunityExportFormatters: ExportFormatterMap = {
  customerId: (_v, row) => (row.customerName as string) ?? '',
  businessTypes: (_v, row) =>
    mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes as number[]) || '-',
  source: (v) => sourceMap[v as number] || '-',
  leadLevel: (v) => leadLevelTagMap[v as string]?.label || '-',
  deptId: (_v, row) => (row.deptName as string) ?? ''
}

export function useOpportunityExport(filterForm: OpportunityFilterForm, isVoid?: () => boolean) {
  const exportFormatters = opportunityExportFormatters
  // 固定前置列：系统字段(不参与编排)
  const exportLeadColumns: ExportColumn[] = [{ prop: 'code', label: '商机编号' }]
  // 固定尾部列：状态/分配/爬虫/时间等(均不属于 basic_info 编排)
  const exportTailColumns: ExportColumn[] = [
    { prop: 'stage', label: '商机状态', formatter: (v) => stageTagMap[v as number]?.label || '-' },
    {
      prop: 'businessRegions',
      label: '项目服务/施工地点',
      formatter: (_v, row) => formatRegionsText(row as Partial<Opportunity>)
    },
    { prop: 'ownerName', label: '负责人', formatter: (v) => (v as string) || '公海池' },
    { prop: 'creatorName', label: '创建人' },
    {
      prop: 'assignStatus',
      label: '分配状态',
      formatter: (v) => assignStatusMap[v as number]?.label || '-'
    },
    { prop: 'biddingAssigneeName', label: '立项分配负责人' },
    { prop: 'biddingAssignStatus', label: '立项分配状态' },
    {
      prop: 'invalidReason',
      label: '无效原因',
      formatter: (v) => (v == null ? '' : invalidReasonMap[v as number] || '-')
    },
    { prop: 'invalidReasonDesc', label: '无效原因说明' },
    { prop: 'crawlerPlatform', label: '爬取平台' },
    { prop: 'crawlerKeywords', label: '爬取关键词' },
    { prop: 'nextFollowTime', label: '下次跟进' },
    { prop: 'createTime', label: '创建时间' },
    { prop: 'updateTime', label: '更新时间' }
  ]
  // 配置驱动的主体列：跟随「页面字段编排 / 商机详情 / 基本信息」增删，onMounted 拉取
  const exportMainColumns = ref<ExportColumn[]>([])
  // 完整导出列 getter：前置 + 动态主体 + 尾部（导出时惰性求值，配置变更即生效）
  const buildExportColumns = (): ExportColumn[] => [
    ...exportLeadColumns,
    ...exportMainColumns.value,
    ...exportTailColumns
  ]
  // 明细表统一的主记录关联列：商机编号 + 商机名称
  const oppoParentColumns = [
    { prop: 'code', label: '商机编号' },
    { prop: 'name', label: '商机名称' }
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: async () => {
      const query = {
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        stage: filterForm.stage,
        source: filterForm.source,
        leadLevel: filterForm.leadLevel,
        ownerId: filterForm.ownerId,
        creatorId: filterForm.creatorId,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: 1,
        pageSize: 99999
      }
      // 作废 Tab 导出走作废列表接口，与列表页所见一致
      const { data } = isVoid && isVoid() ? await getVoidOpportunityList(query) : await getOpportunityList(query)
      return data?.list || []
    },
    columns: buildExportColumns,
    // 作废 Tab 文件名加「-已作废」后缀（函数形式惰性求值）
    fileName: () => (isVoid && isVoid() ? '商机列表-已作废' : '商机列表'),
    mainSheetName: '商机',
    detailSheets: [
      {
        name: '跟进记录',
        fetch: async (row) => {
          const { data } = await getFollowList(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: oppoParentColumns,
        columns: [
          { prop: 'followType', label: '跟进方式' },
          {
            prop: 'stage',
            label: '跟进时状态',
            formatter: (v: unknown) => stageTagMap[v as number]?.label || '-'
          },
          { prop: 'content', label: '跟进内容' },
          { prop: 'nextPlan', label: '下次计划' },
          { prop: 'nextFollowTime', label: '下次跟进时间' },
          { prop: 'operator', label: '跟进人' },
          { prop: 'createTime', label: '跟进时间' }
        ]
      },
      {
        name: '立项分配历史',
        fetch: async (row) => {
          const { data } = await getBiddingAssignHistory(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: oppoParentColumns,
        columns: [
          { prop: 'assigneeName', label: '立项负责人' },
          { prop: 'remark', label: '分配说明' },
          { prop: 'operator', label: '操作人' },
          { prop: 'createTime', label: '分配时间' }
        ]
      },
      {
        name: '成本测算',
        // 成本测算已内联在商机对象上，直接取用无需调接口
        fetch: async (row) => (row.costEstimations || []) as unknown as Record<string, unknown>[],
        parentColumns: oppoParentColumns,
        columns: [
          { prop: 'version', label: '版本号' },
          { prop: 'fileName', label: '文件名' },
          { prop: 'fileSize', label: '大小(KB)' },
          { prop: 'remark', label: '备注' },
          { prop: 'uploader', label: '上传人' },
          { prop: 'uploadTime', label: '上传时间' }
        ]
      }
    ]
  })

  // 拉取配置驱动的导出主体列(跟随基本信息编排增删),失败则主体列为空、仅导出前后固定列
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'opportunity', subPage: 'opportunity_detail', subModule: 'basic_info' },
      exportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
