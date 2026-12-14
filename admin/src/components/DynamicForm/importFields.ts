// 配置驱动导入字段：把「页面字段编排」的表单字段映射成 Excel 导入模板字段定义。
// 与 DynamicFormRenderer(新增表单)/exportColumns(导出) 同读一份编排配置，
// 保证「编排增删字段 → 表单/导出/导入模板三处同步变化」。
// 单值字段(文本/枚举/日期/数字)结构与必填跟编排走；关联对象字段(部门/成员)与
// 枚举选项来源无法从配置表达，由各页传入 overrides 注入(名称列改写、options、unique、hint)。
import {
  getFieldsByPlacement,
  REGEX_PRESETS,
  type FieldValidation,
  type PlacementFieldItem
} from '@/api/dictionary'
import type {
  ImportFieldDef,
  ImportFieldRules,
  ImportFieldType,
  ImportEnumOption
} from '@/utils/importExcel'
import { fetchDictEntry, enabledOptionsOf } from '@/composables/useDictOptions'
import { isPlacementUsable } from './linkageEngine'
import { fieldKey } from './fieldKey'

/** 单字段导入覆盖项：注入编排配置无法表达的元数据（枚举选项/关联名称列改写/唯一/说明） */
export interface ImportFieldOverride {
  /** 改写入库字段名（关联对象字段导入时用「名称列」，如 ownerId → ownerName 由 enrich 反查回 ownerId） */
  prop?: string
  /** 覆盖表头文案（缺省用编排 dictName） */
  label?: string
  /** 覆盖字段类型（如 department/member 对象字段降级为 text 名称列） */
  type?: ImportFieldType
  /** enum/multiEnum 可选项：缺省按字段 enumCode 从枚举字典自动注入，显式传入时以此为准 */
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
 * 字典配置的校验规则 → 导入侧可执行规则：把正则预设编码解析成源串，
 * 使 utils 层无需感知字典模型。unique 不在此转换（它是字段级开关，见下方合并逻辑）
 * @param v 编排字段携带的校验配置
 * @returns 导入规则；无任何可执行约束时返回 undefined
 */
function toImportRules(v: FieldValidation | null | undefined): ImportFieldRules | undefined {
  if (!v) return undefined
  const preset =
    v.regexPreset && v.regexPreset !== 'custom'
      ? REGEX_PRESETS.find((p) => p.code === v.regexPreset)
      : undefined
  const pattern = v.regexPreset === 'custom' ? v.regexCustom : preset?.pattern
  const rules: ImportFieldRules = {}
  if (v.minLength != null) rules.minLength = v.minLength
  if (v.maxLength != null) rules.maxLength = v.maxLength
  if (v.min != null) rules.min = v.min
  if (v.max != null) rules.max = v.max
  if (pattern) {
    rules.pattern = pattern
    if (preset) rules.patternLabel = preset.label
  }
  return Object.keys(rules).length ? rules : undefined
}

/**
 * 把编排字段列表映射为导入字段定义：
 * - prop 取数据键 fieldKey（关联字段由 overrides.prop 改写为名称列）
 * - label 优先 overrides.label，回退编排 dictName
 * - type 优先 overrides.type，回退按 fieldType 映射（未知类型降级 text）
 * - required 优先 overrides.required，回退编排 required
 * - rules（长度/数值区间/正则）取编排 validation，与页面表单校验同源
 * - unique 优先 overrides.unique（显式 false 可关闭），回退字典 validation.unique
 * - options/hint/width 由 overrides 注入（配置无法表达）
 * @param fields 已拉取的编排字段（仅取 nodeType=field，排除布局容器）
 * @param overrides 各字段覆盖表（key=数据键 fieldKey，即记录属性名）
 */
export function placementToImportFields(
  fields: PlacementFieldItem[],
  overrides: ImportOverrideMap = {}
): ImportFieldDef[] {
  return (
    fields
      // 仅取字段节点，排除布局容器(group/columns/tabs，dictCode 为空)与停用字段；
      // 停用判据与表单/详情共用 isPlacementUsable（含字段定义停用 dictStatus），三处字段集合一致
      .filter((f) => f.nodeType === 'field' && isPlacementUsable(f))
      .slice()
      .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      // 排除标记 exclude 的字段（编排里有但不参与导入）
      // overrides 与导入列 prop 均按数据键（与记录属性名一致）
      .filter((f) => !overrides[fieldKey(f)]?.exclude)
      // 字段权限只读（取数时标 readonly=1）的字段当前人员不可改写，不进导入模板；不可见字段取数时已剔除
      .filter((f) => f.readonly !== 1)
      .map((f) => {
        const ov = overrides[fieldKey(f)] || {}
        const def: ImportFieldDef = {
          prop: ov.prop || fieldKey(f),
          label: ov.label || f.dictName || fieldKey(f),
          required: ov.required ?? f.required === 1,
          type: ov.type || FIELD_TYPE_MAP[f.fieldType] || 'text'
        }
        if (ov.options) def.options = ov.options
        if (ov.hint) def.hint = ov.hint
        // unique 优先 overrides（页面显式 true/false 均生效，可关闭字典配的查重），
        // 未声明时回退字典页「校验」Tab 配的 validation.unique
        if (ov.unique ?? !!f.validation?.unique) def.unique = true
        if (ov.width != null) def.width = ov.width
        // 长度/数值区间/正则跟随字典配置，与页面表单校验同源
        const rules = toImportRules(f.validation)
        if (rules) def.rules = rules
        return def
      })
  )
}

/**
 * 为配置了枚举字典的选项类字段补全导入可选项（页面已显式给 options 的字段保持不动）
 * 拉取失败直接抛出：缺选项的模板会让枚举列失去下拉与取值校验，不能静默降级
 * @param fields 已拉取的编排字段
 * @param overrides 页面传入的覆盖表
 * @returns 补全 options 后的新覆盖表（不改写入参）
 */
async function withEnumOptions(
  fields: PlacementFieldItem[],
  overrides: ImportOverrideMap
): Promise<ImportOverrideMap> {
  const merged: ImportOverrideMap = { ...overrides }
  const enumFields = fields.filter((f) => {
    const ov = merged[fieldKey(f)]
    const type = ov?.type || FIELD_TYPE_MAP[f.fieldType]
    return !!f.enumCode && (type === 'enum' || type === 'multiEnum') && !ov?.options
  })
  await Promise.all(
    enumFields.map(async (f) => {
      const key = fieldKey(f)
      const options = enabledOptionsOf(await fetchDictEntry(f.enumCode as string))
      merged[key] = { ...merged[key], options }
    })
  )
  return merged
}

/**
 * 拉取某位置的编排字段并映射为导入字段定义（一步到位）。
 * 配置了枚举字典（enumCode）的选项类字段自动带出字典启用项作为可选项。
 * 编排或字典拉取失败返回空数组，由调用方决定回退。
 * @param location 三级定位（通常指向新增表单位置，如 customer/customer_detail/basic_info）
 * @param overrides 各字段覆盖表
 */
export async function fetchImportFields(
  location: { menu: string; subPage: string; subModule: string },
  overrides: ImportOverrideMap = {}
): Promise<ImportFieldDef[]> {
  try {
    const { data } = await getFieldsByPlacement(location)
    const list = data?.list || []
    return placementToImportFields(list, await withEnumOptions(list, overrides))
  } catch {
    return []
  }
}
