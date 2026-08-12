/**
 * 商机批量导入配置：主表基础字段（对齐新增表单）+ 关联反查 + 创建人注入 + 提交
 * 说明：仅覆盖商机主表基础字段，不含支撑型/紧密型专属字段组与附件——
 *      这些嵌套字段需导入后在商机详情内补充，故导入模板不含。
 * 必填 10 项：商机名称、客户单位、联系人姓名、联系人电话、商机金额、项目类型、
 *            所属行业线、线索来源渠道、线索等级、线索获取日期
 * 项目类型（多选）决定专属字段组，导入按所选类型自动初始化空的子字段结构。
 */
import {
  addOpportunity,
  BUSINESS_TYPE_OPTIONS,
  LEAD_LEVEL_OPTIONS,
  OPPO_INDUSTRY_LINE_OPTIONS,
  SOURCE_OPTIONS,
  createSupportFields,
  createCompactFields,
  type Opportunity
} from '@/api/opportunity'
import { getCustomerTree, type Customer } from '@/api/customer'
import { getDepartmentTree, getUserList } from '@/api/organization'
import { useUserStore } from '@/store/modules/user'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'

/** 商机导入字段定义（主表基础字段） */
export const OPPORTUNITY_IMPORT_FIELDS: ImportFieldDef[] = [
  { prop: 'name', label: '商机名称', required: true, type: 'text', width: 28 },
  {
    prop: 'customerName',
    label: '客户单位',
    required: true,
    type: 'text',
    width: 26,
    hint: '填写系统中已存在的客户名称，系统按名称匹配关联'
  },
  { prop: 'contactName', label: '联系人姓名', required: true, type: 'text', width: 14 },
  { prop: 'contactPhone', label: '联系人电话', required: true, type: 'text', width: 16 },
  { prop: 'contactAddress', label: '联系地址', required: false, type: 'text', width: 24 },
  { prop: 'businessRegion', label: '业务区域', required: false, type: 'text', width: 16 },
  { prop: 'budget', label: '商机金额(万元)', required: true, type: 'number', width: 16 },
  {
    prop: 'businessTypes',
    label: '项目类型',
    required: true,
    type: 'multiEnum',
    options: BUSINESS_TYPE_OPTIONS,
    width: 22
  },
  {
    prop: 'industryLine',
    label: '所属行业线',
    required: true,
    type: 'enum',
    options: OPPO_INDUSTRY_LINE_OPTIONS.map((s) => ({ label: s, value: s })),
    width: 14
  },
  { prop: 'relatedTenderUrl', label: '关联招标公示', required: false, type: 'text', width: 30 },
  {
    prop: 'source',
    label: '线索来源渠道',
    required: true,
    type: 'enum',
    options: SOURCE_OPTIONS,
    width: 16
  },
  {
    prop: 'leadLevel',
    label: '线索等级',
    required: true,
    type: 'enum',
    options: LEAD_LEVEL_OPTIONS,
    width: 18
  },
  { prop: 'leadObtainDate', label: '线索获取日期', required: true, type: 'date', width: 16 },
  {
    prop: 'deptName',
    label: '分配部门',
    required: false,
    type: 'text',
    width: 18,
    hint: '填写系统中已存在的部门名称，留空则归属创建人所在部门'
  },
  {
    prop: 'ownerName',
    label: '指定负责人',
    required: false,
    type: 'text',
    width: 14,
    hint: '填写系统中已存在的用户姓名，留空则归属创建人'
  }
]

// 关联名称 → ID 映射
let customerNameToId: Map<string, number> = new Map()
let deptNameToId: Map<string, number> = new Map()
let userNameToId: Map<string, number> = new Map()

/** 递归展平树为「名称 → ID」映射 */
function flattenTree(
  tree: { id: number; name: string; children?: any[] }[],
  map: Map<string, number>
): void {
  for (const node of tree) {
    map.set(node.name, node.id)
    if (node.children?.length) flattenTree(node.children, map)
  }
}

/** 预加载：客户树、部门树、用户列表 */
export async function preloadOpportunityRefs(): Promise<void> {
  const [customerRes, deptRes, userRes] = await Promise.all([
    getCustomerTree(),
    getDepartmentTree(),
    getUserList({ page: 1, pageSize: 999 })
  ])
  customerNameToId = new Map()
  flattenTree((customerRes.data as Customer[]) || [], customerNameToId)
  deptNameToId = new Map()
  flattenTree(deptRes.data || [], deptNameToId)
  userNameToId = new Map((userRes.data?.list || []).map((u: any) => [u.name, u.id]))
}

/**
 * 行富化：客户/部门/负责人按名称反查 ID；电话格式校验；按项目类型初始化子字段结构
 */
export function enrichOpportunityRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []

  // 客户单位（必填，必须匹配）
  const custName = String(payload.customerName ?? '').trim()
  const custId = customerNameToId.get(custName)
  if (!custId) errors.push(`客户单位「${custName}」在系统中不存在`)
  else payload.customerId = custId

  // 联系人电话格式（与表单 rules 一致）
  const phone = String(payload.contactPhone ?? '').trim()
  if (phone && !/^[\d\-+() ]{6,20}$/.test(phone)) errors.push('联系人电话格式不正确')

  // 分配部门（选填）
  const deptName = String(payload.deptName ?? '').trim()
  if (deptName) {
    const id = deptNameToId.get(deptName)
    if (!id) errors.push(`分配部门「${deptName}」在系统中不存在`)
    else payload.deptId = id
  }
  // 指定负责人（选填）
  const ownerName = String(payload.ownerName ?? '').trim()
  if (ownerName) {
    const id = userNameToId.get(ownerName)
    if (!id) errors.push(`指定负责人「${ownerName}」在系统中不存在`)
    else payload.ownerId = id
  }

  // 项目类型多选决定专属字段组，初始化对应空结构（子字段导入后在详情补充）
  const types = (payload.businessTypes as number[]) || []
  if (types.includes(1)) payload.supportFields = createSupportFields()
  if (types.includes(2)) payload.compactFields = createCompactFields()

  return errors
}

/** 提交单条商机（注入当前登录用户为创建人，与新增表单一致） */
export function submitOpportunityRow(payload: Record<string, unknown>): Promise<unknown> {
  const userStore = useUserStore()
  return addOpportunity({
    ...payload,
    creatorId: userStore.getUserInfo.id ?? null,
    creatorName: userStore.getUserInfo.name || ''
  } as Partial<Opportunity>)
}

