/** 商机导入字段与新增表单对齐；系统自动生成字段不要求手工录入。 */
import { toRaw } from 'vue'
import { ElMessageBox } from 'element-plus'
import {
  addOpportunity,
  checkOpportunityDuplicate,
  submitOpportunityDuplicateApproval,
  type OpportunityDuplicateMatch,
  ECONOMIC_RESP_OPTIONS,
  LABOR_SERVICE_OPTIONS,
  LEAD_LEVEL_OPTIONS,
  SERVICE_POST_OPTIONS,
  SOURCE_OPTIONS,
  SUBCONTRACT_OPTIONS,
  createSupportFields,
  createCompactFields,
  type Opportunity
} from '@/api/opportunity'
import { importRefsLoadError, resolveImportRefs } from '@/api/importRefs'
import { columnValuesOf, type ImportFieldDef, type ParsedRow } from '@/utils/importExcel'
import { IMPORT_APPROVAL_SUBMITTED, type ValidatedRow } from '@/composables/useExcelImport'
import { mapWithConcurrency } from '@/composables/useExcelExport'

const OPPORTUNITY_IMPORT_FIELD_DEFS: ImportFieldDef[] = [
  { prop: 'name', label: '商机名称', required: true, type: 'text', width: 28 },
  // 客户等级不设导入列：与页面同口径，按所属客户的档案等级自动带出（3.5.4.1-1）
  {
    prop: 'customerName',
    label: '所属客户',
    required: true,
    type: 'text',
    width: 26,
    hint: '填写系统中已存在的客户档案名称'
  },
  { prop: 'contactName', label: '联系人姓名', required: true, type: 'text', width: 14 },
  { prop: 'contactPhone', label: '联系人电话', required: true, type: 'text', width: 16 },
  { prop: 'contactAddress', label: '联系地址', required: false, type: 'text', width: 24 },
  // 列名与页面字段「业务区域」一致
  { prop: 'businessRegion', label: '业务区域', required: true, type: 'region', width: 20 },
  { prop: 'detail', label: '商机详情', required: false, type: 'text', width: 32 },
  { prop: 'budget', label: '商机金额(万元)', required: true, type: 'number', width: 18 },
  {
    prop: 'businessTypes',
    label: '项目类型',
    required: true,
    type: 'enum',
    options: [
      { label: '支撑型/自营型', value: 'support' },
      { label: '紧密型', value: 'compact' },
      { label: '支撑型/自营型及紧密型', value: 'both' }
    ],
    width: 28
  },
  // 行业线不属于商机录入项：新增、编辑、详情、导入都不出现（用户 2026-12-09 确认）
  // 招投标项目页面新增不能录入，导入同样不设此列（3.5.4.1-2，用户 2026-12-10 确认）
  {
    prop: 'source',
    label: '商机来源',
    required: true,
    type: 'enum',
    options: SOURCE_OPTIONS,
    width: 18
  },
  {
    prop: 'leadLevel',
    label: '商机等级',
    required: true,
    type: 'enum',
    options: LEAD_LEVEL_OPTIONS,
    width: 18
  },
  {
    prop: '_support_laborServiceTypes',
    // 支撑型与紧密型各有「业务类型」且枚举不同：表头是解析的取值依据，须唯一，与导出列名同口径
    label: '支撑型-业务类型',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'multiEnum',
    options: LABOR_SERVICE_OPTIONS,
    width: 26
  },
  {
    prop: '_support_servicePostTypes',
    label: '服务岗位类型',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'multiEnum',
    options: SERVICE_POST_OPTIONS,
    width: 22
  },
  {
    prop: '_support_staffScale',
    label: '需求人员总规模',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'number',
    width: 20
  },
  {
    prop: '_support_arrivalPeriod',
    label: '人员到岗周期要求',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'text',
    width: 26
  },
  {
    prop: '_support_serviceContractPeriod',
    label: '服务合同周期',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'text',
    width: 22
  },
  {
    prop: '_support_socialSecurityReq',
    label: '社保公积金缴纳要求',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'text',
    width: 30
  },
  {
    prop: '_support_salaryStandard',
    label: '薪酬福利标准',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'text',
    width: 28
  },
  {
    prop: '_support_staffMgmtReq',
    label: '人员管理要求',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'text',
    width: 28
  },
  {
    prop: '_support_serviceLocations',
    label: '项目服务地点',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'text',
    width: 30,
    hint: '多个地点用顿号分隔，每个地点按省/市填写'
  },
  {
    prop: '_support_stationedStaffCount',
    label: '要求驻点服务人数',
    group: '支撑型/自营型项目信息',
    required: false,
    type: 'text',
    width: 24
  },
  {
    prop: '_compact_subcontractTypes',
    label: '紧密型-业务类型',
    group: '紧密型项目信息',
    required: false,
    type: 'multiEnum',
    options: SUBCONTRACT_OPTIONS,
    width: 26
  },
  {
    prop: '_compact_projectLocations',
    label: '项目地点',
    group: '紧密型项目信息',
    required: false,
    type: 'text',
    width: 28,
    hint: '多个地点用顿号分隔，每个地点按省/市填写'
  },
  {
    prop: '_compact_totalDuration',
    label: '项目总工期',
    group: '紧密型项目信息',
    required: false,
    type: 'text',
    width: 20
  },
  {
    prop: '_compact_qualityStandard',
    label: '工程质量验收标准',
    group: '紧密型项目信息',
    required: false,
    type: 'text',
    width: 30
  },
  {
    prop: '_compact_economicResponsibility',
    label: '经济责任承担',
    group: '紧密型项目信息',
    required: false,
    type: 'enum',
    options: ECONOMIC_RESP_OPTIONS,
    width: 20
  }
]

export const OPPORTUNITY_IMPORT_FIELDS: ImportFieldDef[] = OPPORTUNITY_IMPORT_FIELD_DEFS.map(
  (field) => ({ ...field, group: field.group || '商机基本信息' })
)

let customerNameToId = new Map<string, number>()

export async function preloadOpportunityRefs(
  rows: ParsedRow[],
  fields: ImportFieldDef[]
): Promise<void> {
  try {
    const { data } = await resolveImportRefs({
      customerNames: columnValuesOf(rows, fields, 'customerName')
    })
    customerNameToId = new Map(data.customers.map((customer) => [customer.name, customer.id]))
  } catch {
    throw importRefsLoadError('客户')
  }
}

function locations(value: unknown): string[][] {
  if (!value) return []
  return String(value)
    .split(/[、;,，]/)
    .map((item) => item.trim().replaceAll('／', '/').split('/').filter(Boolean))
    .filter((item) => item.length > 0)
}

export function enrichOpportunityRow(payload: Record<string, unknown>): string[] {
  const errors: string[] = []
  const customerName = String(payload.customerName ?? '').trim()
  const customerId = customerNameToId.get(customerName)
  if (!customerId) errors.push(`所属客户「${customerName}」在系统中不存在`)
  else payload.customerId = customerId
  const phone = String(payload.contactPhone ?? '').trim()
  if (phone && !/^[\d\-+() ]{6,20}$/.test(phone)) errors.push('联系人电话格式不正确')

  const type = payload.businessTypes
  const businessTypes =
    type === 'both' ? [1, 2] : type === 'support' ? [1] : type === 'compact' ? [2] : []
  payload.businessTypes = businessTypes
  if (Array.isArray(payload.businessRegion)) {
    payload.businessRegion = payload.businessRegion.join('/')
  }
  const support = createSupportFields()
  const compact = createCompactFields()
  const supportMap: Record<string, keyof typeof support> = {
    _support_laborServiceTypes: 'laborServiceTypes',
    _support_servicePostTypes: 'servicePostTypes',
    _support_staffScale: 'staffScale',
    _support_arrivalPeriod: 'arrivalPeriod',
    _support_serviceContractPeriod: 'serviceContractPeriod',
    _support_socialSecurityReq: 'socialSecurityReq',
    _support_salaryStandard: 'salaryStandard',
    _support_staffMgmtReq: 'staffMgmtReq',
    _support_stationedStaffCount: 'stationedStaffCount'
  }
  for (const [source, target] of Object.entries(supportMap)) {
    if (payload[source] !== undefined) {
      Object.assign(support, { [target]: payload[source] })
    }
  }
  support.serviceLocations = locations(payload._support_serviceLocations)
  if (businessTypes.includes(1)) {
    if (!support.laborServiceTypes.length) errors.push('「支撑型-业务类型」为必填项')
    if (!support.servicePostTypes.length) errors.push('服务岗位类型为必填项')
    if (support.staffScale == null) errors.push('需求人员总规模为必填项')
  }
  const compactMap: Record<string, keyof typeof compact> = {
    _compact_subcontractTypes: 'subcontractTypes',
    _compact_totalDuration: 'totalDuration',
    _compact_qualityStandard: 'qualityStandard',
    _compact_economicResponsibility: 'economicResponsibility'
  }
  for (const [source, target] of Object.entries(compactMap)) {
    if (payload[source] !== undefined) {
      Object.assign(compact, { [target]: payload[source] })
    }
  }
  compact.projectLocations = locations(payload._compact_projectLocations)
  if (businessTypes.includes(2)) {
    if (!compact.subcontractTypes.length) errors.push('「紧密型-业务类型」为必填项')
    if (compact.economicResponsibility == null) errors.push('经济责任承担为必填项')
  }
  if (businessTypes.includes(1)) payload.supportFields = support
  if (businessTypes.includes(2)) payload.compactFields = compact
  for (const key of Object.keys(payload)) if (key.startsWith('_')) delete payload[key]
  return errors
}

/** 命中重复商机的行在统一确认后的处理方式：approval 转提交审批，cancel 按失败处理 */
interface DuplicateDecision {
  action: 'approval' | 'cancel'
  matches: OpportunityDuplicateMatch[]
  /** 按失败处理时的原因；不填用默认文案 */
  reason?: string
}

/**
 * 以行 payload 为键记录处理方式；未命中重复的行不记录，照常新增
 * 注意：beforeSubmit 与 submitRow 拿到的是同一个响应式代理（Vue 按原对象缓存代理），键才能命中；
 * 不要在 useExcelImport 里改成传 toRaw 后的对象，否则分流会静默失效
 */
let duplicateDecisions = new WeakMap<Record<string, unknown>, DuplicateDecision>()

interface DuplicateHit {
  row: ValidatedRow
  matches: OpportunityDuplicateMatch[]
  /** 同一文件内已有更靠前的行是同一「所属客户 + 联系人姓名」时，记下那一行的行号 */
  conflictRow?: number
}

/** 同一文件内的在途冲突键：所属客户 + 去首尾空格的联系人姓名，与审批在途限制同口径 */
function duplicateKeyOf(row: ValidatedRow): string {
  return `${String(row.payload.customerId ?? '')}|${String(row.payload.contactName ?? '').trim()}`
}

/** 弹窗明细：第 N 行「商机名」→ 重复商机及负责人（部门），与页面新增的重复提示同口径 */
function duplicateHitText(hit: DuplicateHit): string {
  const matched = hit.matches
    .map(
      (item) =>
        `「${item.name || item.code || '-'}」：${item.ownerName || '公海池'}（${item.deptName || '未分配部门'}）`
    )
    .join('、')
  const conflict = hit.conflictRow
    ? `（与第 ${hit.conflictRow} 行所属客户和联系人姓名相同，不再提交审批，按导入失败处理）`
    : ''
  return `第 ${hit.row.index} 行「${String(hit.row.payload.name ?? '')}」→ ${matched}${conflict}`
}

/**
 * 提交前统一查重（3.5.4.1-5）：逐行按「所属客户 + 联系人姓名」查重，命中的行汇总弹窗确认一次
 * 选「继续创建」→ 这些行逐行提交重复商机创建审批；选「取消」→ 这些行按失败处理；其余行照常导入
 */
export async function beforeSubmitOpportunityRows(rows: ValidatedRow[]): Promise<void> {
  duplicateDecisions = new WeakMap()
  const hits: DuplicateHit[] = []
  try {
    await mapWithConcurrency(rows, 5, async (row) => {
      const { data } = await checkOpportunityDuplicate({
        customerId: typeof row.payload.customerId === 'number' ? row.payload.customerId : null,
        contactName: String(row.payload.contactName ?? '')
      })
      if (data?.length) hits.push({ row, matches: data })
    })
  } catch {
    // 预检失败时命中重复的行会被新增接口拒绝，提前说明，避免用户看到「请确认后提交审批」却找不到入口
    throw new Error('重复商机预检失败，命中重复商机的行将按导入失败处理，请稍后重新导入')
  }
  if (!hits.length) return
  hits.sort((a, b) => a.row.index - b.row.index)
  // 同一文件内同一客户联系人只首行可提交审批，其余行在弹窗里标明冲突行并直接判失败
  const firstRowByKey = new Map<string, number>()
  for (const hit of hits) {
    const key = duplicateKeyOf(hit.row)
    const first = firstRowByKey.get(key)
    if (first === undefined) firstRowByKey.set(key, hit.row.index)
    else hit.conflictRow = first
  }
  let action: DuplicateDecision['action'] = 'approval'
  try {
    await ElMessageBox.confirm(
      `以下 ${hits.length} 行检测到相同所属客户和联系人姓名的商机：\n${hits.map(duplicateHitText).join('\n')}\n\n当前已有上述人员在跟进，是否继续创建？继续创建将逐行提交领导审批，审批通过后生效；取消则这些行按导入失败处理。`,
      '商机重复提示',
      { type: 'warning', confirmButtonText: '继续创建', cancelButtonText: '取消' }
    )
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') throw error
    action = 'cancel'
  }
  for (const hit of hits) {
    // 同文件内与更靠前的行冲突：即便选「继续创建」也不提交审批，直接判失败并写明冲突行
    const conflictReason =
      action === 'approval' && hit.conflictRow
        ? `与第 ${hit.conflictRow} 行所属客户和联系人姓名相同，同一客户联系人仅可提交一条重复商机创建审批`
        : undefined
    duplicateDecisions.set(
      hit.row.payload,
      conflictReason
        ? { action: 'cancel', matches: hit.matches, reason: conflictReason }
        : { action, matches: hit.matches }
    )
  }
}

/** 逐行提交：按统一确认的结果分流，未命中重复的行走页面新增接口 */
export async function submitOpportunityRow(payload: Record<string, unknown>): Promise<unknown> {
  const decision = duplicateDecisions.get(payload)
  if (decision?.action === 'cancel') throw new Error(decision.reason || '命中重复商机，已取消创建')
  if (decision?.action === 'approval') {
    // 行数据是响应式代理，mock 侧 structuredClone 无法克隆代理，提交前取原始对象（WeakMap 查找仍用代理）
    await submitOpportunityDuplicateApproval(
      toRaw(payload) as Partial<Opportunity>,
      decision.matches
    )
    return IMPORT_APPROVAL_SUBMITTED
  }
  return addOpportunity(payload as Partial<Opportunity>)
}
