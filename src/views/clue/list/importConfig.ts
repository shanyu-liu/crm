/**
 * 线索批量导入配置：字段定义（对齐手工录入表单）+ 关联反查 + 提交
 * 录入四字段：客户名称（自由填写必填）、客户单位（选填，按名称反查 ID，查不到留空）、地区（省/市）、线索详情
 * 来源固定为「手工录入」，由 addClue 后端生成，不在导入项内
 */
import { addClue, type Clue } from '@/api/clue'
import { getCustomerOptions } from '@/api/customer'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'

/** 线索导入字段定义（与 ClueForm 表单一致） */
export const CLUE_IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'customerName',
    label: '客户名称',
    required: true,
    type: 'text',
    width: 28,
    hint: '客户名称，自由填写'
  },
  {
    prop: 'customerUnitName',
    label: '客户单位',
    required: false,
    type: 'text',
    width: 28,
    hint: '选填，填写系统中已存在的客户名称，按名称精确匹配关联；转商机时必填'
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
 * 行富化：客户单位选填，填写时按名称反查 customerId；查不到静默留空（不阻断，与表单选填口径一致）
 * regionPath 由通用层已解析为数组，此处仅校验非空
 */
export function enrichClueRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []
  const unitName = String(payload.customerUnitName ?? '').trim()
  // 客户单位选填：填了则反查关联 ID 并留存档案名，查不到则留空（转商机时再补选）
  if (unitName) {
    const id = customerNameMap.get(unitName)
    if (id) payload.customerId = id
    else payload.customerUnitName = ''
  }
  const region = payload.regionPath
  if (!Array.isArray(region) || region.length === 0) errors.push('地区格式不正确，应为「省/市」或「省」')
  return errors
}

/** 提交单条线索 */
export function submitClueRow(payload: Record<string, unknown>): Promise<unknown> {
  return addClue({
    customerId: (payload.customerId as number) ?? null,
    customerName: payload.customerName as string,
    customerUnitName: (payload.customerUnitName as string) || '',
    regionPath: payload.regionPath as string[],
    detail: payload.detail as string
  } as Parameters<typeof addClue>[0])
}

export type { Clue }
