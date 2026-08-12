// 待分配商机导出配置：与商机主模块同实体，复用同一套 basic_info 编排取值口径
// 主体列跟随「页面字段编排 / 商机详情 / 基本信息」增删；前置商机ID、尾部地域/创建人/时间为固定系统列
import { ref } from 'vue'
import { getPendingAssignList, formatRegionsText, type Opportunity } from '@/api/opportunity'
import { opportunityExportFormatters } from '../list/exportConfig'
import { useExcelExport } from '@/composables/useExcelExport'
import { fetchExportColumns } from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/** 待分配商机筛选表单（与列表页 filterForm 同构） */
export interface PendingAssignFilterForm {
  name: string
  customerName: string
  creatorId: number | undefined
}

// 固定前置列：商机ID(不参与编排)
const leadColumns: ExportColumn[] = [{ prop: 'id', label: '商机ID' }]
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
        creatorId: filterForm.creatorId,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '待分配商机'
  })

  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'opportunity', subPage: 'opportunity_detail', subModule: 'basic_info' },
      opportunityExportFormatters
    )
  }

  return { exporting, progressText, handleExport, loadExportColumns }
}
