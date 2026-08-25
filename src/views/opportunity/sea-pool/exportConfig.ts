// 公海池商机导出配置：与商机主模块同实体，复用同一套 basic_info 编排取值口径
// 主体列跟随「页面字段编排 / 商机详情 / 基本信息」增删；前置商机编号，尾部为公海特有系统列
// 跟进记录成独立 Sheet，通过商机编号+名称关联主表
import { ref } from 'vue'
import {
  getSeaPoolList,
  getFollowList,
  stageTagMap,
  type Opportunity
} from '@/api/opportunity'
import { opportunityExportFormatters } from '../list/exportConfig'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 公海池筛选表单（与列表页 filterForm 同构） */
export interface SeaPoolFilterForm {
  name: string
  source: number | undefined
  /** 客户名称（模糊匹配） */
  customerName?: string
  /** 线索级别 */
  leadLevel?: string | undefined
  /** 创建时间区间 [起, 止] */
  dateRange?: [string, string]
}

// 固定前置列：商机编号(不参与编排)
const leadColumns: ExportColumn[] = [{ prop: 'code', label: '商机编号' }]
// 固定尾部列：联系人/区域/状态/进入公海时间等(均不属于 basic_info 编排)
const tailColumns: ExportColumn[] = [
  { prop: 'contactName', label: '联系人姓名' },
  { prop: 'contactPhone', label: '联系人电话' },
  { prop: 'businessRegion', label: '业务区域' },
  { prop: 'industryLine', label: '所属行业线' },
  { prop: 'stage', label: '商机状态', formatter: (v) => stageTagMap[v as number]?.label || '-' },
  { prop: 'leadObtainDate', label: '线索获取日期' },
  { prop: 'creatorName', label: '创建人' },
  { prop: 'createTime', label: '进入公海时间' },
  { prop: 'updateTime', label: '更新时间' }
]
// 明细表主记录关联列：商机编号 + 商机名称
const parentColumns = [
  { prop: 'code', label: '商机编号' },
  { prop: 'name', label: '商机名称' }
]

/**
 * 公海池导出组合式：配置驱动主体列(跟随 basic_info 编排增删) + 固定前后列 + 跟进记录子明细
 * @param filterForm 当前筛选表单(reactive)，导出时按筛选拉全量
 */
export function useSeaPoolExport(filterForm: SeaPoolFilterForm) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...leadColumns,
    ...exportMainColumns.value,
    ...tailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: async () => {
      const { data } = await getSeaPoolList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        source: filterForm.source,
        leadLevel: filterForm.leadLevel,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '公海池商机',
    mainSheetName: '公海商机',
    detailSheets: [
      {
        name: '跟进记录',
        fetch: async (row) => {
          const { data } = await getFollowList(row.id as number)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns,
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
    ]
  })

  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'opportunity', subPage: 'opportunity_detail', subModule: 'basic_info' },
      opportunityExportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
