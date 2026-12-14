// 配置驱动导出列：把「页面字段编排」的字段/列配置映射成 Excel 导出列定义。
// 与 DynamicDetail(只读详情)/DynamicTable(列表列) 同读一份编排配置，
// 保证「编排增删字段 → 详情/列表/导出三处同步变化」。
import { getFieldsByPlacement, type PlacementFieldItem } from '@/api/dictionary'
import type { ExportColumn } from '@/utils/exportExcel'
import { fieldKey } from './fieldKey'
import { isPlacementUsable } from './linkageEngine'

/** 按数据键 fieldKey 注入的单元格格式化器（枚举转文案、关联对象取名、金额/日期等） */
export type ExportFormatterMap = Record<
  string,
  (value: unknown, row: Record<string, unknown>) => string | number
>

/**
 * 把编排字段列表映射为导出列：
 * - prop 取数据键 fieldKey（导出时按 row[fieldKey] 取值）
 * - label 优先 columnLabel（列表表头文案），回退 dictName（字典字段名）
 * - formatter 按数据键 fieldKey 从 formatterMap 注入（缺省则取原值）
 * @param fields 已拉取的编排字段(nodeType=field/column 均可)
 * @param formatterMap 各字段的格式化器（可选）
 */
export function placementToExportColumns(
  fields: PlacementFieldItem[],
  formatterMap: ExportFormatterMap = {}
): ExportColumn[] {
  return (
    fields
      // 仅取字段/列节点，排除布局容器(group/columns/tabs，dictCode 为空会污染导出列)
      // 启用判据复用 isPlacementUsable（含字段定义停用 dictStatus），与表单/详情/领款页一致
      .filter((f) => (f.nodeType === 'field' || f.nodeType === 'column') && isPlacementUsable(f))
      .slice()
      .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      .map((f) => {
        const col: ExportColumn = {
          prop: fieldKey(f),
          label: f.columnLabel || f.dictName || fieldKey(f)
        }
        if (formatterMap[fieldKey(f)]) col.formatter = formatterMap[fieldKey(f)]
        return col
      })
  )
}

/** tag 列文案映射（与 DynamicTable 的 tagMaps 同构，导出取 label） */
export type ExportTagMaps = Record<string, Record<string, { label: string }>>

/**
 * 列表列 → 导出列：导出与列表「字段一模一样、顺序一模一样」的唯一入口。
 * 入参即 DynamicTable columns-loaded 回传的列（编排顺序）+ 页面当前隐藏列。
 * 导出默认保留所有业务列，避免字段设置只影响页面展示而造成数据丢失；
 * 如某个特殊导出确实需要跟随显隐，可显式传 includeHidden: false。
 * 编排新增/调序/改表头、用户勾选显隐，导出均自动跟随，无需改导出配置。
 * 取值优先级：formatterMap（对齐页面 #col 插槽的显示口径）> tagMaps 文案 > 原值。
 * @param columns 列表已加载的列（含候选列）
 * @param hiddenCodes 当前隐藏的列数据键 fieldKey
 * @param formatterMap 按数据键 fieldKey 的格式化器
 * @param tagMaps tag 列文案映射
 */
export function listToExportColumns(
  columns: PlacementFieldItem[],
  hiddenCodes: string[] = [],
  formatterMap: ExportFormatterMap = {},
  tagMaps: ExportTagMaps = {},
  options: { includeHidden?: boolean } = {}
): ExportColumn[] {
  const hidden = new Set(hiddenCodes)
  const includeHidden = options.includeHidden !== false
  return columns
    .filter(
      (c) =>
        fieldKey(c) && c.columnFormat !== 'index' && (includeHidden || !hidden.has(fieldKey(c)))
    )
    .map((c) => {
      const col: ExportColumn = {
        prop: fieldKey(c),
        label: c.columnLabel || c.dictName || fieldKey(c)
      }
      const tagMap = tagMaps[fieldKey(c)]
      if (formatterMap[fieldKey(c)]) col.formatter = formatterMap[fieldKey(c)]
      // 与 DynamicTable 一致：仅 tag 格式列转文案，编排改为 text 时导出也取原值
      else if (tagMap && c.columnFormat === 'tag')
        col.formatter = (v) => tagMap[String(v)]?.label ?? String(v ?? '')
      return col
    })
}

/**
 * 拉取某位置的编排字段并映射为导出列（一步到位）。
 * 拉取失败返回空数组，由调用方决定回退（通常拼接固定附加列后仍可导出）。
 * @param location 三级定位
 * @param formatterMap 各字段格式化器
 */
export async function fetchExportColumns(
  location: { menu: string; subPage: string; subModule: string },
  formatterMap: ExportFormatterMap = {}
): Promise<ExportColumn[]> {
  try {
    const { data } = await getFieldsByPlacement(location)
    return placementToExportColumns(data?.list || [], formatterMap)
  } catch {
    return []
  }
}
