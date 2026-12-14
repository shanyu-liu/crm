/**
 * 拜访记录批量导入配置：字段定义（对齐拜访录入表单）+ 关联反查 + 提交
 * 覆盖主字段，不含 TO DO 清单明细与附件（明细需逐条录入，不在平铺模板内）
 * 必填 5 项：拜访日期、拜访方式、所属客户、客户关键人、沟通内容
 * 申请人/申请部门不进模板：服务端一律取导入操作人，不允许代他人填报
 */
import { addVisit, JOB_LEVEL_OPTIONS, VISIT_METHOD_OPTIONS, type Visit } from '@/api/visit'
import { importRefsLoadError, resolveImportRefs, type ImportRefCustomer } from '@/api/importRefs'
import { columnValuesOf, type ImportFieldDef, type ParsedRow } from '@/utils/importExcel'
import { VISIT_VISIBILITY_LABELS } from '@/utils/visitVisibility'
import { isVisitDateTooEarly, VISIT_DATE_TOO_EARLY_MESSAGE } from '@/utils/visitDate'
import { getFieldsByPlacement } from '@/api/dictionary'
import { fieldKey } from '@/components/DynamicForm/fieldKey'

/** 由字符串数组构造枚举选项（label 与 value 同值） */
function toEnum(list: string[]) {
  return list.map((s) => ({ label: s, value: s }))
}

/** 拜访导入字段定义（与 VisitInfoEdit 表单一致） */
export const VISIT_IMPORT_FIELDS: ImportFieldDef[] = [
  { prop: 'visitDate', label: '拜访日期', required: true, type: 'date', width: 16 },
  {
    prop: 'visitMethod',
    label: '拜访方式',
    required: true,
    type: 'enum',
    options: toEnum(VISIT_METHOD_OPTIONS),
    width: 16
  },
  {
    prop: 'customerName',
    label: '所属客户',
    required: true,
    type: 'text',
    width: 28,
    hint: '填写系统中已存在的所属客户名称，系统按名称匹配并带出客户等级'
  },
  { prop: 'keyContact', label: '客户关键人', required: true, type: 'text', width: 16 },
  { prop: 'contactDept', label: '所在部门', required: false, type: 'text', width: 20 },
  {
    prop: 'jobLevel',
    label: '职务层级',
    required: false,
    type: 'enum',
    options: toEnum(JOB_LEVEL_OPTIONS),
    width: 14
  },
  { prop: 'communication', label: '沟通内容', required: true, type: 'text', width: 40 },
  {
    prop: 'visibility',
    label: '可见范围',
    required: false,
    allowMissingHeader: true,
    type: 'enum',
    options: Object.entries(VISIT_VISIBILITY_LABELS).map(([value, label]) => ({ value, label })),
    width: 22,
    hint: '留空按「本人及上级可见」导入。设为「仅自己可见」时，超级管理员仍可查看'
  }
]

/** 客户名称 → 命中客户（含等级/上级/下级，用于带出冗余字段；只含本次文件中出现的客户） */
let customerMap: Map<string, ImportRefCustomer> = new Map()

/** 导入列 prop → 长度上限：取拜访表单位置的编排校验配置，与页面表单同源 */
let maxLengthMap: Map<string, number> = new Map()

/** 预加载：把文件里出现的客户名称交给后端批量反查，构建名称映射；同时取表单字段的长度上限 */
export async function preloadVisitRefs(rows: ParsedRow[], fields: ImportFieldDef[]): Promise<void> {
  try {
    const [{ data }, { data: placement }] = await Promise.all([
      resolveImportRefs({ customerNames: columnValuesOf(rows, fields, 'customerName') }),
      getFieldsByPlacement({ menu: 'customer', subPage: 'visit_record', subModule: 'visit_basic' })
    ])
    customerMap = new Map(data.customers.map((c) => [c.name, c]))
    maxLengthMap = new Map(
      (placement?.list || [])
        .filter((f) => f.validation?.maxLength != null)
        .map((f) => [fieldKey(f), Number(f.validation!.maxLength)])
    )
  } catch {
    throw importRefsLoadError('客户')
  }
}

/**
 * 逐行校验拜访日期与文本长度，口径与页面表单一致：
 * 拜访日期不早于今天往前 14 天；文本不超过表单编排配置的长度上限
 */
function checkVisitRow(payload: Record<string, unknown>): string[] {
  const errors: string[] = []
  if (isVisitDateTooEarly(payload.visitDate)) errors.push(VISIT_DATE_TOO_EARLY_MESSAGE)
  for (const field of VISIT_IMPORT_FIELDS) {
    const max = maxLengthMap.get(field.prop)
    const value = payload[field.prop]
    if (max == null || typeof value !== 'string' || value.length <= max) continue
    // 文案与导入通用文本校验一致，含字段名便于失败明细定位到列
    errors.push(`「${field.label}」至多${max}个字符（当前${value.length}个）`)
  }
  return errors
}

/**
 * 行富化：按客户名称反查客户 ID 与冗余字段（等级/上级/下级），注入 payload
 * 表单选客户后自动带出这些字段，导入时同样补齐以保持一致
 */
export function enrichVisitRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = checkVisitRow(payload)
  const name = String(payload.customerName ?? '').trim()
  const node = customerMap.get(name)
  if (!node) {
    errors.push(`所属客户「${name}」在系统中不存在，请核对`)
    return errors
  }
  payload.customerId = node.id
  payload.customerGrade = node.customerGrade
  payload.parentCustomer = node.parentName
  payload.subCustomers = node.childNames.join('、')
  return errors
}

/** 提交单条拜访记录（附件/待办为空，入库后可在详情补充） */
export function submitVisitRow(payload: Record<string, unknown>): Promise<unknown> {
  return addVisit({ ...payload, attachments: [], todoList: [] } as Partial<Visit>)
}
