/**
 * 客户档案批量导入配置：配置驱动字段（跟随「客户详情/基本信息」编排）+ 关联反查 + 提交
 * 字段结构/顺序/必填由 basic_info 编排派生（编排增删字段 → 导入模板同步变化）；
 * 关联字段（业务板块/部门/客户经理/上级客户）按名称列反查 ID，枚举选项来自页面常量，
 * 均由 CUSTOMER_IMPORT_OVERRIDES 注入（配置无法表达的定制逃生舱）。region 拆为 province/city。
 */
import { addCustomer, GRADE_OPTIONS, getCustomerDeptTree, getManagerOptions, getCustomerTree, type Customer } from '@/api/customer'
import {
  CATEGORY_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  INDUSTRY_LINE_OPTIONS,
  SOURCE_OPTIONS,
  STATUS_OPTIONS
} from './constants'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'
import {
  fetchImportFields,
  type ImportOverrideMap
} from '@/components/DynamicForm/importFields'

/** 由字符串数组构造 label=value 枚举 */
function toEnum(list: string[]) {
  return list.map((s) => ({ label: s, value: s }))
}

/**
 * 客户导入字段覆盖表（key=编排 dictCode）：注入编排无法表达的元数据
 * - 枚举选项：客户模块枚举来自页面常量，非字典项，需显式注入 options
 * - 关联对象字段（department/member）：导入用「名称列」，prop 改写为名称，由 enrich 反查回 ID
 * - unique：税号/编码/名称行间查重
 */
const CUSTOMER_IMPORT_OVERRIDES: ImportOverrideMap = {
  name: { unique: true, width: 28 },
  shortName: { width: 18 },
  customerCode: { unique: true, width: 16 },
  taxNumber: { unique: true, width: 22 },
  customerStatus: { options: STATUS_OPTIONS, width: 14 },
  category: { options: toEnum(CATEGORY_OPTIONS), width: 12 },
  customerType: { options: toEnum(CUSTOMER_TYPE_OPTIONS), width: 12 },
  industryLine: { options: toEnum(INDUSTRY_LINE_OPTIONS), width: 12 },
  customerGrade: { options: GRADE_OPTIONS, width: 16 },
  source: { options: SOURCE_OPTIONS, width: 22 },
  region: { label: '所在地', width: 20 },
  address: { width: 30 },
  // 关联对象字段 → 名称列反查（type 降级 text，prop 改写为名称）
  businessSegmentId: {
    prop: 'businessSegmentName',
    label: '所属业务板块',
    type: 'text',
    width: 18,
    hint: '填写系统中已存在的部门名称'
  },
  departmentId: {
    prop: 'departmentName',
    label: '所属部门',
    type: 'text',
    width: 18,
    hint: '填写系统中已存在的部门名称'
  },
  ownerId: {
    prop: 'ownerName',
    label: '客户经理',
    type: 'text',
    width: 14,
    hint: '填写系统中已存在的用户姓名'
  },
  parentId: {
    prop: 'parentName',
    label: '上级客户',
    type: 'text',
    width: 18,
    hint: '填写系统中已存在的客户名称（可空）'
  },
  remark: { width: 30 }
}

/**
 * 拉取客户导入字段（配置驱动）：从「客户详情/基本信息」编排派生，叠加覆盖表
 * @returns 导入字段定义列表；拉取失败返回空数组，由调用方守卫
 */
export function loadCustomerImportFields(): Promise<ImportFieldDef[]> {
  return fetchImportFields(
    { menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' },
    CUSTOMER_IMPORT_OVERRIDES
  )
}

// 关联名称 → ID 映射（导入期间构建一次）
let deptNameMap: Map<string, number> = new Map()
let managerNameMap: Map<string, number> = new Map()
let customerNameToId: Map<string, number> = new Map()

/** 递归展平部门/客户树为「名称 → ID」映射 */
function flattenTree(
  tree: { id: number; name: string; children?: any[] }[],
  map: Map<string, number>
): void {
  for (const node of tree) {
    map.set(node.name, node.id)
    if (node.children?.length) flattenTree(node.children, map)
  }
}

/** 预加载：部门树、客户经理、客户树，构建名称映射 */
export async function preloadCustomerRefs(): Promise<void> {
  const [deptRes, managerRes, customerRes] = await Promise.all([
    getCustomerDeptTree(),
    getManagerOptions(),
    getCustomerTree()
  ])
  deptNameMap = new Map()
  flattenTree(deptRes.data || [], deptNameMap)
  managerNameMap = new Map((managerRes.data?.list || []).map((m) => [m.name, m.id]))
  customerNameToId = new Map()
  flattenTree(customerRes.data || [], customerNameToId)
}

/**
 * 行富化：关联字段按名称反查 ID（填了名称却查不到才报错），region 拆 province/city
 */
export function enrichCustomerRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []

  // 业务板块（部门树）
  const segName = String(payload.businessSegmentName ?? '').trim()
  if (segName) {
    const id = deptNameMap.get(segName)
    if (!id) errors.push(`所属业务板块「${segName}」在系统中不存在`)
    else payload.businessSegmentId = id
  }
  // 所属部门
  const deptName = String(payload.departmentName ?? '').trim()
  if (deptName) {
    const id = deptNameMap.get(deptName)
    if (!id) errors.push(`所属部门「${deptName}」在系统中不存在`)
    else payload.departmentId = id
  }
  // 客户经理
  const ownerName = String(payload.ownerName ?? '').trim()
  if (ownerName) {
    const id = managerNameMap.get(ownerName)
    if (!id) errors.push(`客户经理「${ownerName}」在系统中不存在`)
    else payload.ownerId = id
  }
  // 上级客户（配置驱动后 basic_info 编排带出，用名称列反查客户树 ID）
  const parentName = String(payload.parentName ?? '').trim()
  if (parentName) {
    const id = customerNameToId.get(parentName)
    if (!id) errors.push(`上级客户「${parentName}」在系统中不存在`)
    else payload.parentId = id
  }
  delete payload.parentName

  // region 拆分为 province/city
  const region = payload.region
  if (Array.isArray(region)) {
    payload.province = region[0] || ''
    payload.city = region[1] || ''
  }
  delete payload.region
  return errors
}

/** 提交单条客户 */
export function submitCustomerRow(payload: Record<string, unknown>): Promise<unknown> {
  return addCustomer(payload as Partial<Customer>)
}

