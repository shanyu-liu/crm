// 公海池商机导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表 DynamicTable 已加载的列派生；
// 跟进记录成独立 Sheet（与商机主模块共用），通过商机编号+名称关联主表
import { getSeaPoolList, type Opportunity } from '@/api/opportunity'
import { fetchAllPages } from '@/utils/http/pagination'
import {
  buildOpportunityListExportColumns,
  buildOpportunityFollowSheet,
  type OpportunityListColumnsSource
} from '../list/exportConfig'
import { useExcelExport } from '@/composables/useExcelExport'

/** 公海池筛选表单（与列表页 filterForm 同构） */
export interface SeaPoolFilterForm {
  /** 商机编号（模糊匹配） */
  code?: string
  name: string
  source: number | undefined
  /** 客户名称（模糊匹配） */
  customerName?: string
  /** 所在区域省市路径，空数组表示不限 */
  regionPath?: string[]
  /** 线索级别 */
  leadLevel?: string | undefined
  /** 创建时间区间 [起, 止] */
  dateRange?: [string, string]
}

/**
 * 公海池导出组合式：主表列跟随列表列 + 跟进记录子明细
 * @param filterForm 当前筛选表单(reactive)，导出时按筛选拉全量
 * @param source 列表列来源（DynamicTable columns-loaded 回传的列等）
 */
export function useSeaPoolExport(
  filterForm: SeaPoolFilterForm,
  source: OpportunityListColumnsSource
) {
  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: () =>
      fetchAllPages((p) =>
        getSeaPoolList({
          code: filterForm.code || undefined,
          name: filterForm.name || undefined,
          customerName: filterForm.customerName || undefined,
          regionPath: filterForm.regionPath?.length ? filterForm.regionPath : undefined,
          source: filterForm.source,
          leadLevel: filterForm.leadLevel,
          startTime: filterForm.dateRange?.[0],
          endTime: filterForm.dateRange?.[1],
          ...p
        })
      ),
    columns: buildOpportunityListExportColumns(source),
    fileName: '公海池商机',
    mainSheetName: '公海商机',
    detailSheets: [buildOpportunityFollowSheet()]
  })

  return { exporting, progressText, handleExport }
}
