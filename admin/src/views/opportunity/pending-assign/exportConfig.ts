// 商机分配导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表 DynamicTable 已加载的列派生
// 插槽格式化器复用商机主模块同一套口径
import { getPendingAssignList, type Opportunity } from '@/api/opportunity'
import { fetchAllPages } from '@/utils/http/pagination'
import {
  buildOpportunityListExportColumns,
  type OpportunityListColumnsSource
} from '../list/exportConfig'
import { useExcelExport } from '@/composables/useExcelExport'
import { buildPendingAssignQuery } from './queryHelpers'

/** 商机分配筛选表单（与列表页 filterForm 同构） */
export interface PendingAssignFilterForm {
  /** 商机编号（模糊匹配） */
  code: string
  name: string
  customerName: string
  /** 所在区域省市路径，空数组表示不限 */
  regionPath: string[]
  /** 商机状态（stage 枚举） */
  stage: number | undefined
  /** 商机来源（source 枚举） */
  source: number | undefined
  /** 商机等级（A/B/C） */
  leadLevel: string | undefined
  /** 项目类型（单值，命中 businessTypes 数组即匹配） */
  businessType: number | undefined
  creatorId: number | undefined
  /** 负责人多选，空数组表示不限 */
  ownerIds: number[]
  /** 分配状态筛选：1待分配 2已分配 */
  assignStatus: number | undefined
  /** 创建时间范围 [起, 止] */
  createTimeRange: [string, string] | undefined
}

/**
 * 待分配商机导出组合式：主表列跟随列表列
 * @param filterForm 当前筛选表单(reactive)，导出时按筛选拉全量
 * @param source 列表列来源（DynamicTable columns-loaded 回传的列等）
 */
export function usePendingAssignExport(
  filterForm: PendingAssignFilterForm,
  source: OpportunityListColumnsSource
) {
  const { exporting, progressText, handleExport } = useExcelExport<Opportunity>({
    fetchAll: () =>
      fetchAllPages((p) => getPendingAssignList({ ...buildPendingAssignQuery(filterForm), ...p })),
    columns: buildOpportunityListExportColumns(source),
    fileName: '商机分配'
  })

  return { exporting, progressText, handleExport }
}
