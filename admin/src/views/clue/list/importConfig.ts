/**
 * 线索批量导入配置：字段定义（对齐手工录入表单）+ 关联反查 + 提交
 * 文本字段对齐新增表单；附件作为文件不通过 Excel 导入
 * 来源固定为「手工录入」，由 addClue 后端生成，不在导入项内
 */
import { addClue, validateRegionPath, type Clue } from '@/api/clue'
import { importRefsLoadError, resolveImportRefs } from '@/api/importRefs'
import { columnValuesOf, type ImportFieldDef, type ParsedRow } from '@/utils/importExcel'
import { CLUE_IMPORT_FIELDS } from './clueImportFields'

export { CLUE_IMPORT_FIELDS }

/** 客户单位名称 → ID 映射（只含本次文件中出现、经后端批量反查命中的客户） */
let customerUnitNameMap: Map<string, number> = new Map()

/** 预加载：把文件里出现的客户单位交给后端批量反查，构建名称→ID 映射 */
export async function preloadClueRefs(rows: ParsedRow[], fields: ImportFieldDef[]): Promise<void> {
  const customerUnitNames = columnValuesOf(rows, fields, 'customerUnitName')
  // 客户单位必填
  if (!customerUnitNames.length) {
    customerUnitNameMap = new Map()
    return
  }
  try {
    const { data } = await resolveImportRefs({ customerUnitNames })
    customerUnitNameMap = new Map(data.customers.map((c) => [c.name, c.id]))
  } catch {
    throw importRefsLoadError('所属客户')
  }
}

/**
 * 行富化：客户单位必填，按名称反查 customerId；查不到时报错
 * regionPath 由通用层已解析为数组，此处按省市字典校验从属关系
 */
export function enrichClueRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []
  const unitName = String(payload.customerUnitName ?? '').trim()
  // 客户单位必填：反查关联 ID，查不到报错
  if (unitName) {
    const id = customerUnitNameMap.get(unitName)
    if (id) payload.customerId = id
    else errors.push(`所属客户「${unitName}」不存在`)
  } else {
    errors.push('所属客户不能为空')
  }
  // 按省市字典校验：三级地址、省份不存在、市不属于该省都报错（与服务端 addClueMock 同一校验函数）
  const regionError = validateRegionPath(payload.regionPath)
  if (regionError) errors.push(regionError)
  return errors
}

/** 提交单条线索 */
export function submitClueRow(payload: Record<string, unknown>): Promise<unknown> {
  return addClue({
    customerId: (payload.customerId as number) ?? null,
    customerUnitName: (payload.customerUnitName as string) || '',
    contactName: (payload.contactName as string) || '',
    contactPhone: (payload.contactPhone as string) || '',
    contactAddress: (payload.contactAddress as string) || '',
    regionPath: payload.regionPath as string[],
    detail: payload.detail as string
  } as Parameters<typeof addClue>[0])
}

export type { Clue }
