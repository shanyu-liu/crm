// 招投标立项分配页导出：主表列 = 列表当前显示的列（formatter 对齐本页插槽，空状态兜底「待分配」），
// 附「立项分配历史」明细表；接口分页，按当前筛选翻页拉全量（从 index.vue 抽离以控制行数）
import { getBiddingAssignList, getBiddingAssignHistory, type Opportunity } from '@/api/opportunity'
import { fetchAllPages } from '@/utils/http/pagination'
import {
  buildAssignExportFormatters,
  assignParentColumns
} from '@/views/bidding/shared/assignExportColumns'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
import type { PlacementFieldItem } from '@/api/dictionary'
import type { buildAssignOwnerQuery } from './filterQuery'

/** 导出所需的页面状态，均以取值函数传入，保证导出时取到最新值 */
export interface AssignOwnerExportOptions {
  /** 当前筛选条件（不含分页） */
  query: () => ReturnType<typeof buildAssignOwnerQuery>
  /** 列表已加载的配置列（含候选列） */
  columns: () => PlacementFieldItem[]
  /** 用户在「字段配置」里隐藏的列 dictCode */
  hiddenCodes: () => string[]
  /** tag 列配色映射，与列表一致 */
  tagMaps: Parameters<typeof listToExportColumns>[3]
}

/**
 * 立项分配页导出 Excel
 * @param opts 页面状态取值函数与配色映射
 * @returns 导出中标记、进度文案与导出触发函数
 */
export function useAssignOwnerExport(opts: AssignOwnerExportOptions) {
  const exportFormatters = buildAssignExportFormatters('待分配')
  return useExcelExport<Opportunity>({
    fetchAll: () => fetchAllPages((p) => getBiddingAssignList({ ...opts.query(), ...p })),
    columns: () =>
      listToExportColumns(opts.columns(), opts.hiddenCodes(), exportFormatters, opts.tagMaps),
    fileName: '招投标立项分配',
    mainSheetName: '立项分配',
    detailSheets: [
      {
        name: '立项分配历史',
        fetch: async (row) => {
          const { data } = await getBiddingAssignHistory(row.id)
          return (data || []) as unknown as Record<string, unknown>[]
        },
        parentColumns: assignParentColumns,
        columns: [
          { prop: 'assigneeName', label: '投标负责人' },
          { prop: 'remark', label: '分配说明' },
          { prop: 'operator', label: '操作人' },
          { prop: 'createTime', label: '分配时间' }
        ]
      }
    ]
  })
}
