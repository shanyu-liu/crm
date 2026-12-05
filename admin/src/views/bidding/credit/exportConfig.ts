// 企业资信库导出配置：基础信息/资质证照两个 Tab 各一套，主表列与各自列表列一模一样
// （字段/顺序/表头），由列表列派生；从 Tab 组件抽离控制文件行数
import type { Ref } from 'vue'
import {
  getBasicList,
  getLicenseList,
  type CreditBasic,
  type CreditLicense
} from '@/api/enterpriseCredit'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { listToExportColumns } from '@/components/DynamicForm/exportColumns'
import { fetchAllPages } from '@/utils/http/pagination'

/* ============ 基础信息 Tab（basic_list_column） ============ */

/**
 * 企业基础信息导出组合式：主表列跟随基础信息列表列。
 * 该 Tab 无列设置（不隐藏列）且无 #col 插槽，故不传 hiddenCodes/formatter。
 * @param getFilterName 取当前公司名筛选值（导出时按筛选拉全量）
 * @param listColumns 基础信息列表已加载的列（DynamicTable columns-loaded 回传）
 */
export function useCreditBasicExport(
  getFilterName: () => string,
  listColumns: Ref<PlacementFieldItem[]>
) {
  const { exporting, handleExport } = useExcelExport<CreditBasic>({
    fetchAll: async () => {
      const companyName = getFilterName() || undefined
      return fetchAllPages((p) => getBasicList({ companyName, ...p }))
    },
    // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
    columns: () => listToExportColumns(listColumns.value),
    fileName: '企业基础信息'
  })

  return { exporting, handleExport }
}

/* ============ 资质证照 Tab（license_list_column） ============ */

/**
 * 资质证照导出组合式：主表列跟随证照列表列。
 * 该 Tab 无列设置；#col:licenseStatus 插槽仅着色、文案即原值，故无需 formatter。
 * @param getFilter 取当前主体/证照类型筛选值（导出时按筛选拉全量）
 * @param listColumns 证照列表已加载的列（DynamicTable columns-loaded 回传）
 */
export function useCreditLicenseExport(
  getFilter: () => { subjectId?: number; licenseType?: string },
  listColumns: Ref<PlacementFieldItem[]>
) {
  const { exporting, handleExport } = useExcelExport<CreditLicense>({
    fetchAll: async () => {
      const f = getFilter()
      const list = await fetchAllPages((p) =>
        getLicenseList({ subjectId: f.subjectId, licenseType: f.licenseType || undefined, ...p })
      )
      // 证照类型存编码，导出与列表一致显示名称
      return list.map((l) => ({
        ...l,
        licenseType: l.licenseTypeName || l.licenseType
      }))
    },
    // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
    columns: () => listToExportColumns(listColumns.value),
    fileName: '资质与证照'
  })

  return { exporting, handleExport }
}
