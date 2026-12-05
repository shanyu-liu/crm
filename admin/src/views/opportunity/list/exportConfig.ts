/**
 * 商机列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表 DynamicTable 已加载的列派生；
 * 一对多明细（跟进记录/立项分配历史）不属于列表，各成一个 Sheet，通过商机编号+名称关联主表。
 * 列表插槽格式化器模块级导出，供衍生视图（待分配/公海池）复用。
 */
import type { Ref } from 'vue'
import {
  getOpportunityList,
  getVoidOpportunityList,
  getFollowList,
  getBiddingAssignHistory,
  sourceMap,
  convertStatusMap,
  assignStatusMap,
  leadLevelTagMap,
  stageTagMap,
  mapMultiLabels,
  formatRegionsText,
  BUSINESS_TYPE_OPTIONS,
  LABOR_SERVICE_OPTIONS,
  SERVICE_POST_OPTIONS,
  SUBCONTRACT_OPTIONS,
  ECONOMIC_RESP_OPTIONS,
  type Opportunity
} from '@/api/opportunity'
import { fetchAllPages } from '@/utils/http/pagination'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import {
  listToExportColumns,
  type ExportFormatterMap,
  type ExportTagMaps
} from '@/components/DynamicForm/exportColumns'
import { mergeExportColumns, type ExportColumn } from '@/utils/exportExcel'

/** 商机列表筛选表单（与列表页 filterForm 同构） */
export interface OpportunityFilterForm {
  code: string
  name: string
  customerName: string
  stage: number | undefined
  source: number | undefined
  convertStatus: string | undefined
  leadLevel: string | undefined
  ownerId: number | undefined
  creatorId: number | undefined
  dateRange: string[]
  recentFollowDateRange: string[]
}

/** 商机各列表页带 #col: 插槽且显示文本不等于原值的列（链接列/逾期高亮列显示原值，不在此列） */
export type OpportunitySlotCode =
  | 'source'
  | 'convertStatus'
  | 'leadLevel'
  | 'businessTypes'
  | 'ownerName'
  | 'businessRegions'
  | 'relatedTenderUrl'
  | 'attachments'
  | 'budget'

// 导出格式化器：逐个对齐列表页 #col: 插槽的显示文本
const opportunitySlotFormatters: Record<OpportunitySlotCode, ExportFormatterMap[string]> = {
  // 商机来源：枚举映射为文案
  source: (v) => sourceMap[v as number] || '-',
  convertStatus: (v) => convertStatusMap[String(v)] || '-',
  // 线索等级：命中映射取文案，否则「-」
  leadLevel: (v) => leadLevelTagMap[v as string]?.label || '-',
  // 项目类型：多值枚举拼接为文案
  businessTypes: (_v, row) => mapMultiLabels(BUSINESS_TYPE_OPTIONS, row.businessTypes as number[]),
  // 负责人：为空时兜底「公海池」
  ownerName: (v) => (v as string) || '公海池',
  // 项目服务/施工地点：由服务地点 + 项目地点派生
  businessRegions: (_v, row) => formatRegionsText(row as Partial<Opportunity>),
  // 列表显示的是已关联招投标项目名称，未关联时回显原始公告链接字段
  relatedTenderUrl: (_v, row) => String(row.biddingName || row.relatedTenderUrl || '-') as string,
  // 列表/详情都按文件名展示附件
  attachments: (v) =>
    Array.isArray(v)
      ? v
          .map((file) =>
            file && typeof file === 'object' ? (file as { name?: string }).name : file
          )
          .filter(Boolean)
          .join('、') || '-'
      : String(v || '-'),
  // 商机金额：0 视作未填显示「-」，有值保留数值（Excel 可计算，不转千分位字符串）
  budget: (v) => (v ? (v as number) : '-')
}

/** 商机列表页（list/index.vue）DynamicTable 上需对齐显示口径的插槽列 */
export const OPP_LIST_SLOT_CODES: OpportunitySlotCode[] = [
  'source',
  'convertStatus',
  'leadLevel',
  'businessTypes',
  'ownerName',
  'businessRegions',
  'relatedTenderUrl',
  'attachments',
  'budget'
]

const valueOrDash = (value: unknown) =>
  value === undefined || value === null || value === '' ? '-' : String(value)

const formatLocations = (value: unknown) =>
  Array.isArray(value) && value.length
    ? value
        .filter((path) => Array.isArray(path) && path.length)
        .map((path) => path.join('/'))
        .join('、') || '-'
    : '-'

const formatSourceClue = (_value: unknown, row: Record<string, unknown>) => {
  const name = String(row.sourceClueName || '').trim()
  const code = String(row.sourceClueCode || '').trim()
  if (name && code) return `${name}（${code}）`
  return name || code || (row.sourceClueId != null ? `线索 #${row.sourceClueId}` : '-')
}

const formatSourceRef = (_value: unknown, row: Record<string, unknown>) => {
  const name = String(row.sourceRefName || '').trim()
  const code = String(row.sourceRefCode || '').trim()
  const type = Number(row.sourceRefType) === 3 ? '合同' : '项目'
  if (name && code) return `${name}（${code}）`
  return name || code || (row.sourceRefId != null ? `${type} #${row.sourceRefId}` : '-')
}

const support = (key: string, formatter?: ExportColumn['formatter']): ExportColumn => ({
  prop: `supportFields.${key}`,
  label:
    {
      laborServiceTypes: '支撑型-业务类型',
      servicePostTypes: '支撑型-服务岗位类型',
      staffScale: '支撑型-需求人员总规模',
      arrivalPeriod: '支撑型-人员到岗周期要求',
      serviceContractPeriod: '支撑型-服务合同周期',
      socialSecurityReq: '支撑型-社保公积金缴纳要求',
      salaryStandard: '支撑型-薪酬福利标准',
      salaryStandardFile: '支撑型-薪酬福利标准附件',
      staffMgmtReq: '支撑型-人员管理要求',
      staffMgmtFile: '支撑型-人员管理要求附件',
      serviceLocations: '支撑型-项目服务地点',
      stationedStaffCount: '支撑型-要求驻点服务人数'
    }[key] || key,
  formatter: (_value, row) => {
    const value = (row.supportFields as Record<string, unknown> | undefined)?.[key]
    return formatter ? formatter(value, row) : valueOrDash(value)
  }
})

const compact = (key: string, formatter?: ExportColumn['formatter']): ExportColumn => ({
  prop: `compactFields.${key}`,
  label:
    {
      subcontractTypes: '紧密型-业务类型',
      projectLocations: '紧密型-项目地点',
      totalDuration: '紧密型-项目总工期',
      engineeringListFile: '紧密型-核心工程量清单',
      qualityStandard: '紧密型-工程质量验收标准',
      qualityStandardFile: '紧密型-工程质量验收标准附件',
      economicResponsibility: '紧密型-经济责任承担'
    }[key] || key,
  formatter: (_value, row) => {
    const value = (row.compactFields as Record<string, unknown> | undefined)?.[key]
    return formatter ? formatter(value, row) : valueOrDash(value)
  }
})

/** 详情区固定字段与项目类型条件字段，列表编排中不存在这些字段时仍必须导出。 */
export const OPPORTUNITY_FULL_EXPORT_COLUMNS: ExportColumn[] = [
  { prop: 'code', label: '商机编号', formatter: (value) => valueOrDash(value) },
  { prop: 'customerCode', label: '客户编号', formatter: (value) => valueOrDash(value) },
  { prop: 'ownerCode', label: '负责人工号', formatter: (value) => valueOrDash(value) },
  { prop: 'ownerDeptName', label: '负责人所属部门', formatter: (value) => valueOrDash(value) },
  { prop: 'creatorName', label: '创建人', formatter: (value) => valueOrDash(value) },
  { prop: 'creatorCode', label: '创建人工号', formatter: (value) => valueOrDash(value) },
  {
    prop: 'stage',
    label: '商机状态',
    formatter: (value) => stageTagMap[value as number]?.label || valueOrDash(value)
  },
  {
    prop: 'assignStatus',
    label: '分配状态',
    formatter: (value) => assignStatusMap[value as number]?.label || valueOrDash(value)
  },
  { prop: 'leadObtainDate', label: '线索获取日期', formatter: (value) => valueOrDash(value) },
  { prop: 'biddingAssigneeName', label: '投标负责人', formatter: (value) => valueOrDash(value) },
  {
    prop: 'biddingAssigneeCode',
    label: '投标负责人工号',
    formatter: (value) => valueOrDash(value)
  },
  { prop: 'biddingAssignStatus', label: '立项分配状态', formatter: (value) => valueOrDash(value) },
  { prop: 'biddingName', label: '立项项目名称', formatter: (value) => valueOrDash(value) },
  { prop: 'biddingCode', label: '立项项目编号', formatter: (value) => valueOrDash(value) },
  { prop: 'voidReason', label: '作废原因', formatter: (value) => valueOrDash(value) },
  { prop: 'sourceClue', label: '来源线索', formatter: formatSourceClue },
  { prop: 'sourceClueCode', label: '来源线索编号', formatter: (value) => valueOrDash(value) },
  { prop: 'sourceRef', label: '来源关联实体', formatter: formatSourceRef },
  { prop: 'sourceRefCode', label: '来源关联实体编号', formatter: (value) => valueOrDash(value) },
  { prop: 'crawlerPlatform', label: '爬虫平台', formatter: (value) => valueOrDash(value) },
  { prop: 'crawlerKeywords', label: '爬虫关键词', formatter: (value) => valueOrDash(value) },
  { prop: 'nextFollowTime', label: '下次跟进', formatter: (value) => valueOrDash(value) },
  { prop: 'createTime', label: '创建时间', formatter: (value) => valueOrDash(value) },
  { prop: 'updateTime', label: '更新时间', formatter: (value) => valueOrDash(value) },
  support('laborServiceTypes', (value) => mapMultiLabels(LABOR_SERVICE_OPTIONS, value as number[])),
  support('servicePostTypes', (value) => mapMultiLabels(SERVICE_POST_OPTIONS, value as number[])),
  support('staffScale'),
  support('arrivalPeriod'),
  support('serviceContractPeriod'),
  support('socialSecurityReq'),
  support('salaryStandard'),
  support('salaryStandardFile'),
  support('staffMgmtReq'),
  support('staffMgmtFile'),
  support('serviceLocations', (value) => formatLocations(value)),
  support('stationedStaffCount'),
  compact('subcontractTypes', (value) => mapMultiLabels(SUBCONTRACT_OPTIONS, value as number[])),
  compact('projectLocations', (value) => formatLocations(value)),
  compact('totalDuration'),
  compact('engineeringListFile'),
  compact('qualityStandard'),
  compact('qualityStandardFile'),
  compact(
    'economicResponsibility',
    (value) => ECONOMIC_RESP_OPTIONS.find((item) => item.value === value)?.label || '-'
  )
]

/**
 * 按页面实际存在的 #col: 插槽挑选格式化器（页面没有插槽的列导出原值，与列表显示一致）
 * @param slotCodes 页面 DynamicTable 上存在的插槽列
 */
export function pickOpportunitySlotFormatters(
  slotCodes: OpportunitySlotCode[]
): ExportFormatterMap {
  return Object.fromEntries(slotCodes.map((code) => [code, opportunitySlotFormatters[code]]))
}

/** 列表列跟随参数：列表已加载的列、当前隐藏列、tag 列文案映射、页面存在的插槽列 */
export interface OpportunityListColumnsSource {
  listColumns: Ref<PlacementFieldItem[]>
  hiddenCodes: Ref<string[]>
  tagMaps: ExportTagMaps
  slotCodes: OpportunitySlotCode[]
}

/**
 * 主表导出列 getter：= 列表当前显示的列（编排调整/列显隐自动跟随）
 * @param source 列表列来源
 */
export function buildOpportunityListExportColumns(
  source: OpportunityListColumnsSource
): () => ExportColumn[] {
  const formatters = pickOpportunitySlotFormatters(source.slotCodes)
  return () =>
    mergeExportColumns(
      listToExportColumns(
        source.listColumns.value,
        source.hiddenCodes.value,
        formatters,
        source.tagMaps,
        { includeHidden: true }
      ),
      OPPORTUNITY_FULL_EXPORT_COLUMNS
    )
}

/** 跟进记录明细 Sheet（主列表与公海池共用） */
export function buildOpportunityFollowSheet() {
  return {
    name: '跟进记录',
    fetch: async (row: Opportunity) => {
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
  }
}

// 明细表统一的主记录关联列：商机编号 + 商机名称
const oppoParentColumns = [
  { prop: 'code', label: '商机编号' },
  { prop: 'name', label: '商机名称' }
]

/**
 * 商机导出组合式：主表列跟随列表列 + 三个明细 Sheet
 * @param filterForm 当前筛选表单（reactive），导出时按筛选拉全量
 * @param source 列表列来源（DynamicTable columns-loaded 回传的列等）
 * @param isVoid 当前是否为作废 Tab
 * @returns exporting/progressText/handleExport
 */
export function useOpportunityExport(
  filterForm: OpportunityFilterForm,
  source: OpportunityListColumnsSource,
  isVoid?: () => boolean
) {
  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: () => {
      const query = {
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        stage: filterForm.stage,
        source: filterForm.source,
        leadLevel: filterForm.leadLevel,
        ownerId: filterForm.ownerId,
        creatorId: filterForm.creatorId,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        recentFollowStartTime: filterForm.recentFollowDateRange?.[0],
        recentFollowEndTime: filterForm.recentFollowDateRange?.[1]
      }
      // 作废 Tab 导出走作废列表接口，与列表页所见一致
      const voidTab = !!(isVoid && isVoid())
      return fetchAllPages((p) =>
        voidTab
          ? getVoidOpportunityList({ ...query, ...p })
          : getOpportunityList({ ...query, ...p })
      )
    },
    columns: buildOpportunityListExportColumns(source),
    // 作废 Tab 文件名加「-已作废」后缀（函数形式惰性求值）
    fileName: () => (isVoid && isVoid() ? '商机列表-已作废' : '商机列表'),
    mainSheetName: '商机',
    detailSheets: [
      buildOpportunityFollowSheet(),
      {
        name: '立项分配历史',
        fetch: async (row) => {
          const { data } = await getBiddingAssignHistory(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: oppoParentColumns,
        columns: [
          { prop: 'assigneeName', label: '投标负责人' },
          { prop: 'remark', label: '分配说明' },
          { prop: 'operator', label: '操作人' },
          { prop: 'createTime', label: '分配时间' }
        ]
      }
    ]
  })

  return { exporting, progressText, handleExport }
}
