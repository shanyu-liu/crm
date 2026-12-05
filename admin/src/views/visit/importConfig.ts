/**
 * 拜访记录批量导入配置：字段定义（对齐拜访录入表单）+ 关联反查 + 提交
 * 覆盖主字段，不含 TO DO 清单明细与附件（明细需逐条录入，不在平铺模板内）
 * 必填 5 项：拜访日期、拜访方式、客户名称、客户关键人、沟通内容
 * 申请人/申请部门不进模板：服务端一律取导入操作人，不允许代他人填报
 */
import { addVisit, JOB_LEVEL_OPTIONS, VISIT_METHOD_OPTIONS, type Visit } from '@/api/visit'
import { importRefsLoadError, resolveImportRefs, type ImportRefCustomer } from '@/api/importRefs'
import { columnValuesOf, type ImportFieldDef, type ParsedRow } from '@/utils/importExcel'
import { VISIT_VISIBILITY_LABELS } from '@/utils/visitVisibility'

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
    label: '客户名称',
    required: true,
    type: 'text',
    width: 28,
    hint: '填写系统中已存在的客户名称，系统按名称匹配并带出客户等级'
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

/** 预加载：把文件里出现的客户名称交给后端批量反查，构建名称映射 */
export async function preloadVisitRefs(rows: ParsedRow[], fields: ImportFieldDef[]): Promise<void> {
  try {
    const { data } = await resolveImportRefs({
      customerNames: columnValuesOf(rows, fields, 'customerName')
    })
    customerMap = new Map(data.customers.map((c) => [c.name, c]))
  } catch {
    throw importRefsLoadError('客户')
  }
}

/**
 * 行富化：按客户名称反查客户 ID 与冗余字段（等级/上级/下级），注入 payload
 * 表单选客户后自动带出这些字段，导入时同样补齐以保持一致
 */
export function enrichVisitRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []
  const name = String(payload.customerName ?? '').trim()
  const node = customerMap.get(name)
  if (!node) {
    errors.push(`客户名称「${name}」在系统中不存在，请核对`)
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
