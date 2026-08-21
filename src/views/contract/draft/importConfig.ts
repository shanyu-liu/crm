/**
 * 合同批量起拟导入配置：字段定义（对齐起拟表单基础信息）+ 关联反查 + 提交
 * 说明：覆盖合同基本信息与金额周期字段，不含交付信息子表单（各交付类别结构不同，导入后在详情补充）
 * 必填：合同类型、合同名称、合同新续、客户名称、合同金额、续签方式、合同开始日期、合同结束日期、交付业务类别
 * 有意不纳入批量导入的字段（均为关联选择/开关类，入库后在合同详情补充更稳妥）：
 *   - parentId 关联主合同（仅子合同/备忘录条件必填，依赖框架合同选择）
 *   - biddingId 关联招投标项目（选填，依赖项目下拉）
 *   - legalReview 是否需法务审核（选填开关，默认否）
 * 导入的合同以草稿形式保存（addContract），后续在合同管理中补充交付信息并提交审批
 */
import { addContract, type Contract } from '@/api/contract'
import { getCustomerTree, type Customer } from '@/api/customer'
import { getContractSubjectList } from '@/api/contractSubject'
import type { ImportFieldDef, ParsedRow } from '@/utils/importExcel'

/** 合同类型枚举（与起拟表单 CONTRACT_TYPES 一致） */
const CONTRACT_TYPE_OPTIONS = [
  { label: '框架合同', value: 1 },
  { label: '商务合同', value: 2 },
  { label: '战略合同', value: 3 },
  { label: '常规合同', value: 4 },
  { label: '子合同', value: 5 },
  { label: '备忘录', value: 6 },
  { label: '终止合同', value: 7 }
]

/** 合同导入字段定义 */
export const CONTRACT_IMPORT_FIELDS: ImportFieldDef[] = [
  {
    prop: 'contractType',
    label: '合同类型',
    required: true,
    type: 'enum',
    options: CONTRACT_TYPE_OPTIONS,
    width: 14
  },
  { prop: 'name', label: '合同名称', required: true, type: 'text', width: 30 },
  {
    prop: 'renewFlag',
    label: '合同新续',
    required: true,
    type: 'enum',
    options: [
      { label: '新签', value: '新签' },
      { label: '续签', value: '续签' }
    ],
    width: 12
  },
  {
    prop: 'renewMode',
    label: '续签方式',
    required: true,
    type: 'enum',
    options: [
      { label: '无', value: '无' },
      { label: '一次性合同', value: '一次性合同' },
      { label: '自动顺延一次', value: '自动顺延一次' }
    ],
    width: 16
  },
  {
    prop: 'customerName',
    label: '客户名称',
    required: true,
    type: 'text',
    width: 28,
    hint: '填写系统中已存在的客户名称，系统按名称匹配关联'
  },
  {
    prop: 'signSubjectName',
    label: '我方合同主体',
    required: false,
    type: 'text',
    width: 24,
    hint: '选填，填写系统中已启用的我方合同主体名称，系统按名称匹配关联'
  },
  { prop: 'amount', label: '合同金额(万元)', required: true, type: 'number', width: 16 },
  { prop: 'grossProfit', label: '预估毛利(万元)', required: false, type: 'number', width: 16 },
  { prop: 'signDate', label: '合同开始日期', required: true, type: 'date', width: 16 },
  { prop: 'expiryDate', label: '合同结束日期', required: true, type: 'date', width: 16 },
  {
    prop: 'deliveryCategory',
    label: '交付业务类别',
    required: true,
    type: 'enum',
    options: [
      { label: '支撑型/自营型', value: '支撑型/自营型' },
      { label: '紧密型', value: '紧密型' }
    ],
    width: 18
  },
  {
    prop: 'archiveOriginal',
    label: '是否原件归档',
    required: false,
    type: 'enum',
    options: [
      { label: '是', value: '是' },
      { label: '否', value: '否' }
    ],
    width: 14
  },
  { prop: 'terms', label: '技术标准服务要求', required: false, type: 'text', width: 30 }
]

// 客户名称 → ID 映射
let customerNameToId: Map<string, number> = new Map()
// 签订主体名称 → ID 映射（仅启用主体）
let subjectNameToId: Map<string, number> = new Map()

/** 递归展平客户树为「名称 → ID」映射 */
function flattenTree(tree: Customer[], map: Map<string, number>): void {
  for (const node of tree) {
    map.set(node.name, node.id)
    if (node.children?.length) flattenTree(node.children, map)
  }
}

/** 预加载：客户树（必填反查依赖）+ 启用状态的签订主体（选填，故障降级） */
export async function preloadContractRefs(): Promise<void> {
  // 客户名称为必填反查依赖，客户树失败需抛错阻断导入；
  // 签订主体为选填，接口故障时单独兜底降级为空 Map，不连累客户名称反查
  const [custRes, subjectRes] = await Promise.all([
    getCustomerTree(),
    getContractSubjectList({ status: 1, page: 1, pageSize: 200 }).catch(() => null)
  ])
  customerNameToId = new Map()
  flattenTree(custRes.data || [], customerNameToId)
  subjectNameToId = new Map()
  for (const s of subjectRes?.data?.list || []) subjectNameToId.set(s.subjectName, s.id)
}

/** 行富化：客户名称/签订主体反查 ID，生效日期默认同开始日期 */
export function enrichContractRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []
  const name = String(payload.customerName ?? '').trim()
  const id = customerNameToId.get(name)
  if (!id) errors.push(`客户名称「${name}」在系统中不存在，请核对`)
  else payload.customerId = id
  // 签订主体选填：填了才反查校验，反查得到 ID 后连同名称一起入库
  const subjectName = String(payload.signSubjectName ?? '').trim()
  if (subjectName) {
    const subjectId = subjectNameToId.get(subjectName)
    if (!subjectId) errors.push(`我方合同主体「${subjectName}」不存在或未启用，请核对`)
    else payload.signSubjectId = subjectId
  } else {
    // 未填时清空冗余名称，避免空串入库
    payload.signSubjectName = ''
  }
  // 生效日期与开始日期一致（与起拟表单默认逻辑一致）
  payload.effectiveDate = payload.signDate
  return errors
}

/** 提交单条合同（草稿形式，交付信息留空后续补充；标记起拟方式为批量导入） */
export function submitContractRow(payload: Record<string, unknown>): Promise<unknown> {
  return addContract({ ...payload, deliveryInfo: {}, draftMode: 'batch' } as Partial<Contract>)
}
