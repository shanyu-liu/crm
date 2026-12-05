import type { DictDefinition, DictFieldType } from '../../../api/dictionary'
import type { loc } from '../placementCatalog'

/**
 * 一码一名拆分 · 补定义工厂：为此前没有本位置定义、只能按编码降级借用别处定义的绑定，生成本位置定义。
 * extra 只承载与默认值不同的属性（数据键、提示语、校验、可搜索），由清单脚本从原借用定义复制。
 */
const timestamp = '2026-12-01 09:00:00'

/** 补定义可携带的差异属性 */
export type BackfillExtra = Partial<
  Pick<
    DictDefinition,
    'dataKey' | 'placeholder' | 'validation' | 'searchable' | 'defaultValue' | 'required'
  >
>

/**
 * 补定义的字段类型：'input' 是部分存量定义沿用的旧取值（不在 DictFieldType 枚举内），
 * 补定义从原借用定义原样复制，改成 'text' 会改变既有位置的渲染，故此处兼容保留。
 */
export type BackfillFieldType = DictFieldType | 'input'

/**
 * 生成一条带完整位置的字段定义（id 取 84000 段，避开既有定义）
 * @param id 定义 id
 * @param location 所在位置，由 loc() 生成
 * @param dictCode 字段编码（拆分后的新码）
 * @param dictName 字段名称
 * @param fieldType 字段类型
 * @param extra 从原借用定义复制的差异属性
 */
export function backfillDef(
  id: number,
  location: ReturnType<typeof loc>,
  dictCode: string,
  dictName: string,
  fieldType: BackfillFieldType,
  extra: BackfillExtra = {}
) {
  return {
    id,
    ...location,
    dictCode,
    dictName,
    fieldType,
    status: 1,
    ...extra,
    createTime: timestamp,
    updateTime: timestamp
  }
}
