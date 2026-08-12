// 配置驱动导出列：把「页面字段编排」的字段/列配置映射成 Excel 导出列定义。
// 与 DynamicDetail(只读详情)/DynamicTable(列表列) 同读一份编排配置，
// 保证「编排增删字段 → 详情/列表/导出三处同步变化」。
import { getFieldsByPlacement, type PlacementFieldItem } from '@/api/dictionary'
import type { ExportColumn } from '@/utils/exportExcel'

/** 按 dictCode 注入的单元格格式化器（枚举转文案、关联对象取名、金额/日期等） */
export type ExportFormatterMap = Record<
  string,
  (value: unknown, row: Record<string, unknown>) => string | number
>

/**
 * 把编排字段列表映射为导出列：
 * - prop 取 dictCode（导出时按 row[dictCode] 取值）
 * - label 优先 columnLabel（列表表头文案），回退 dictName（字典字段名）
 * - formatter 按 dictCode 从 formatterMap 注入（缺省则取原值）
 * @param fields 已拉取的编排字段(nodeType=field/column 均可)
 * @param formatterMap 各字段的格式化器（可选）
 */
export function placementToExportColumns(
  fields: PlacementFieldItem[],
  formatterMap: ExportFormatterMap = {}
): ExportColumn[] {
  return fields
    // 仅取字段/列节点，排除布局容器(group/columns/tabs，dictCode 为空会污染导出列)
    .filter(
      (f) => (f.nodeType === 'field' || f.nodeType === 'column') && f.status !== 0 && f.visible !== 0
    )
    .slice()
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    .map((f) => {
      const col: ExportColumn = {
        prop: f.dictCode,
        label: f.columnLabel || f.dictName || f.dictCode
      }
      if (formatterMap[f.dictCode]) col.formatter = formatterMap[f.dictCode]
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
