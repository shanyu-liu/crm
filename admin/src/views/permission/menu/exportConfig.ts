// 菜单列表导出配置：主表列与列表列一模一样（字段/顺序/表头），由列表列派生。
// 数据源为菜单树拍平结果，由页面传入 fetchAll（复用页面内的过滤/拍平逻辑）。
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { PlacementFieldItem } from '@/api/dictionary'
import { useExcelExport } from '@/composables/useExcelExport'
import { useDictOptions } from '@/composables/useDictOptions'
import {
  listToExportColumns,
  type ExportFormatterMap,
  type ExportTagMaps
} from '@/components/DynamicForm/exportColumns'
import type { ExportColumn } from '@/utils/exportExcel'

/**
 * 菜单导出组合式：主表列跟随列表列。
 * @param fetchAll 拉取全量菜单（树拍平后的扁平数组），由页面传入
 * @param listColumns 列表已加载的列（DynamicTable columns-loaded 回传）
 * @param hiddenCodes 列表当前隐藏的列
 * @param tagMaps 列表 tag 列文案映射（与列表 :tag-maps 同源；可传 ref/getter，导出时取最新值）
 */
export function useMenuExport(
  fetchAll: () => Promise<Record<string, unknown>[]>,
  listColumns: Ref<PlacementFieldItem[]>,
  hiddenCodes: Ref<string[]>,
  tagMaps: MaybeRefOrGetter<ExportTagMaps>
) {
  // 是否显示名称：取字典 menu_show，字典未命中时回退原文案
  const { labelOf: menuShowLabelOf } = useDictOptions('menu_show')
  // 导出格式化器：对齐列表 #col:isShow 开关插槽（#col:icon 渲染图标，导出取图标名原值即可）
  const exportFormatters: ExportFormatterMap = {
    isShow: (v) => {
      const label = menuShowLabelOf(v)
      return label && label !== String(v) ? label : v === 1 ? '显示' : '隐藏'
    }
  }
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, hiddenCodes.value, exportFormatters, toValue(tagMaps))
  const { exporting, progressText, handleExport } = useExcelExport<Record<string, unknown>>({
    fetchAll,
    columns: buildExportColumns,
    fileName: '菜单列表'
  })
  return { exporting, progressText, handleExport }
}
