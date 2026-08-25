// 商机分配导出配置：与商机主模块同实体，复用同一套 basic_info 编排取值口径
// 主体列跟随「页面字段编排 / 商机详情 / 基本信息」增删；前置商机编号、尾部地域/创建人/时间为固定系统列
import { ref } from 'vue'
import { getPendingAssignList, formatRegionsText, type Opportunity } from '@/api/opportunity'
import { opportunityExportFormatters } from '../list/exportConfig'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 商机分配筛选表单（与列表页 filterForm 同构） */
export interface PendingAssignFilterForm {
  name: string
  customerName: string
  /** 商机状态（stage 枚举） */
  stage: number | undefined
  /** 商机来源（source 枚举） */
  source: number | undefined
  /** 线索等级（A/B/C） */
  leadLevel: string | undefined
  /** 项目类型（单值，命中 businessTypes 数组即匹配） */
  businessType: number | undefined
  creatorId: number | undefined
  /** 负责人 */
  ownerId: number | undefined
  /** 分配状态筛选：1待分配 2已分配 */
  assignStatus: number | undefined
  /** 创建时间范围 [起, 止] */
  createTimeRange: [string, string] | undefined
}

// 固定前置列：商机编号(不参与编排)
const leadColumns: ExportColumn[] = [{ prop: 'code', label: '商机编号' }]
// 固定尾部列：地域/创建人/时间(均不属于 basic_info 编排)
const tailColumns: ExportColumn[] = [
  {
    prop: 'businessRegions',
    label: '项目服务/施工地点',
    formatter: (_v, row) => formatRegionsText(row as Partial<Opportunity>)
  },
  { prop: 'creatorName', label: '创建人' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' }
]

/**
 * 待分配商机导出组合式：配置驱动主体列(跟随 basic_info 编排增删) + 固定前后列
 * @param filterForm 当前筛选表单(reactive)，导出时按筛选拉全量
 */
export function usePendingAssignExport(filterForm: PendingAssignFilterForm) {
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...leadColumns,
    ...exportMainColumns.value,
    ...tailColumns
  ]

  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: async () => {
      const { data } = await getPendingAssignList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        stage: filterForm.stage,
        source: filterForm.source,
        leadLevel: filterForm.leadLevel,
        businessType: filterForm.businessType,
        creatorId: filterForm.creatorId,
        ownerId: filterForm.ownerId,
        assignStatus: filterForm.assignStatus,
        startTime: filterForm.createTimeRange?.[0],
        endTime: filterForm.createTimeRange?.[1],
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '商机分配'
  })

  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'opportunity', subPage: 'opportunity_detail', subModule: 'basic_info' },
      opportunityExportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
