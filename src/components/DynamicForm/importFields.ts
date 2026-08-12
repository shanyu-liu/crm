// 配置驱动导入字段：把「页面字段编排」的表单字段映射成 Excel 导入模板字段定义。
// 与 DynamicFormRenderer(新增表单)/exportColumns(导出) 同读一份编排配置，
// 保证「编排增删字段 → 表单/导出/导入模板三处同步变化」。
// 单值字段(文本/枚举/日期/数字)结构与必填跟编排走；关联对象字段(部门/成员)与
// 枚举选项来源无法从配置表达，由各页传入 overrides 注入(名称列改写、options、unique、hint)。
import { getFieldsByPlacement, type PlacementFieldItem } from '@/api/dictionary'
import type { ImportFieldDef, ImportFieldType, ImportEnumOption } from '@/utils/importExcel'

/** 单字段导入覆盖项：注入编排配置无法表达的元数据（枚举选项/关联名称列改写/唯一/说明） */
export interface ImportFieldOverride {
  /** 改写入库字段名（关联对象字段导入时用「名称列」，如 ownerId → ownerName 由 enrich 反查回 ownerId） */
  prop?: string
  /** 覆盖表头文案（缺省用编排 dictName） */
  label?: string
  /** 覆盖字段类型（如 department/member 对象字段降级为 text 名称列） */
  type?: ImportFieldType
  /** enum/multiEnum 可选项（客户模块枚举来自页面常量，需显式注入） */
  options?: ImportEnumOption[]
  /** 填写说明 */
  hint?: string
  /** 是否唯一（行间查重，如客户税号） */
  unique?: boolean
  /** 列宽（字符数） */
  width?: number
  /** 是否覆盖必填（缺省沿用编排 required） */
  required?: boolean
  /** 排除该字段（编排里有但不参与导入，如系统自动生成字段） */
  exclude?: boolean
}

/** 各字段覆盖表：key 为编排 dictCode */
export type ImportOverrideMap = Record<string, ImportFieldOverride>

/** 编排字段类型 → 导入字段类型的默认映射（对象/关联字段默认降级为 text 名称列） */
const FIELD_TYPE_MAP: Record<string, ImportFieldType> = {
  text: 'text',
  textarea: 'text',
  select: 'enum',
  radio: 'enum',
  checkbox: 'multiEnum',
  multiSelect: 'multiEnum',
  number: 'number',
  date: 'date',
  datetime: 'date',
  address: 'region',
  region: 'region'
}

/**
 * 把编排字段列表映射为导入字段定义：
 * - prop 取 dictCode（关联字段由 overrides.prop 改写为名称列）
 * - label 优先 overrides.label，回退编排 dictName
 * - type 优先 overrides.type，回退按 fieldType 映射（未知类型降级 text）
 * - required 优先 overrides.required，回退编排 required
 * - options/hint/unique/width 由 overrides 注入（配置无法表达）
 * @param fields 已拉取的编排字段（仅取 nodeType=field，排除布局容器）
 * @param overrides 各字段覆盖表（key=dictCode）
 */
export function placementToImportFields(
  fields: PlacementFieldItem[],
  overrides: ImportOverrideMap = {}
): ImportFieldDef[] {
  return fields
    // 仅取字段节点，排除布局容器(group/columns/tabs，dictCode 为空)与停用字段
    .filter((f) => f.nodeType === 'field' && f.status !== 0 && f.visible !== 0)
    .slice()
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    // 排除标记 exclude 的字段（编排里有但不参与导入）
    .filter((f) => !overrides[f.dictCode]?.exclude)
    .map((f) => {
      const ov = overrides[f.dictCode] || {}
      const def: ImportFieldDef = {
        prop: ov.prop || f.dictCode,
        label: ov.label || f.dictName || f.dictCode,
        required: ov.required ?? f.required === 1,
        type: ov.type || FIELD_TYPE_MAP[f.fieldType] || 'text'
      }
      if (ov.options) def.options = ov.options
      if (ov.hint) def.hint = ov.hint
      if (ov.unique) def.unique = true
      if (ov.width != null) def.width = ov.width
      return def
    })
}

/**
 * 拉取某位置的编排字段并映射为导入字段定义（一步到位）。
 * 拉取失败返回空数组，由调用方决定回退。
 * @param location 三级定位（通常指向新增表单位置，如 customer/customer_detail/basic_info）
 * @param overrides 各字段覆盖表
 */
export async function fetchImportFields(
  location: { menu: string; subPage: string; subModule: string },
  overrides: ImportOverrideMap = {}
): Promise<ImportFieldDef[]> {
  try {
    const { data } = await getFieldsByPlacement(location)
    return placementToImportFields(data?.list || [], overrides)
  } catch {
    return []
  }
}

