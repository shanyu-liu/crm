/**
 * 线索批量导入配置：字段定义（对齐手工录入表单）+ 关联反查 + 提交
 * 录入表单三字段：客户单位（关联客户，按名称反查 ID）、地区（省/市）、线索详情
 * 来源固定为「手工录入」，由 addClue 后端生成，不在导入项内
 */
import { addClue, type Clue } from '@/api/clue'
import { getCustomerOptions } from '@/api/customer'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'

/** 线索导入字段定义（与 ClueForm 表单一致） */
export const CLUE_IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'customerName',
    label: '客户单位',
    required: true,
    type: 'text',
    width: 28,
    hint: '填写系统中已存在的客户名称，系统按名称精确匹配关联'
  },
  {
    prop: 'regionPath',
    label: '地区',
    required: true,
    type: 'region',
    width: 24
  },
  {
    prop: 'detail',
    label: '线索详情',
    required: true,
    type: 'text',
    width: 40
  }
]

/** 客户名称 → ID 映射缓存（导入期间构建一次） */
let customerNameMap: Map<string, number> = new Map()

/** 预加载：拉客户选项，构建名称→ID 映射 */
export async function preloadClueRefs(): Promise<void> {
  const { data } = await getCustomerOptions()
  customerNameMap = new Map((data || []).map((c) => [c.name, c.id]))
}

/**
 * 行富化：按客户名称反查 customerId，注入 payload；查不到报错
 * regionPath 由通用层已解析为数组，此处仅校验非空
 */
export function enrichClueRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []
  const name = String(payload.customerName ?? '').trim()
  const id = customerNameMap.get(name)
  if (!id) errors.push(`客户单位「${name}」在系统中不存在，请核对客户名称`)
  else payload.customerId = id
  const region = payload.regionPath
  if (!Array.isArray(region) || region.length === 0) errors.push('地区格式不正确，应为「省/市」或「省」')
  return errors
}

/** 提交单条线索 */
export function submitClueRow(payload: Record<string, unknown>): Promise<unknown> {
  return addClue({
    customerId: payload.customerId as number,
    customerName: payload.customerName as string,
    regionPath: payload.regionPath as string[],
    detail: payload.detail as string
  } as Parameters<typeof addClue>[0])
}

export type { Clue }
