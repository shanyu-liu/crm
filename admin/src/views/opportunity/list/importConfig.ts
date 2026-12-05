/** 商机导入字段与新增表单对齐；系统自动生成字段不要求手工录入。 */
import {
  addOpportunity,
  ECONOMIC_RESP_OPTIONS,
  LABOR_SERVICE_OPTIONS,
  LEAD_LEVEL_OPTIONS,
  OPPO_INDUSTRY_LINE_OPTIONS,
  SERVICE_POST_OPTIONS,
  SOURCE_OPTIONS,
  SUBCONTRACT_OPTIONS,
  createSupportFields,
  createCompactFields,
  type Opportunity
} from '@/api/opportunity'
import { importRefsLoadError, resolveImportRefs } from '@/api/importRefs'
import { columnValuesOf, type ImportFieldDef, type ParsedRow } from '@/utils/importExcel'

const OPPORTUNITY_IMPORT_FIELD_DEFS: ImportFieldDef[] = [
  { prop: 'name', label: '商机名称', required: true, type: 'text', width: 28 },
  {
    prop: 'customerGrade',
    label: '客户等级',
    required: false,
    type: 'enum',
    options: ['A 级（高价值）', 'B 级（中价值）', 'C 级（低价值）'].map((label, i) => ({
      label,
      value: ['A', 'B', 'C'][i]
    })),
    width: 20
  },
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
  { prop: 'businessRegion', label: '区域', required: true, type: 'region', width: 20 },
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
  {
    prop: 'industryLine',
    label: '所属行业线',
    required: true,
    type: 'enum',
    options: OPPO_INDUSTRY_LINE_OPTIONS.map((label) => ({ label, value: label })),
    width: 18
  },
  { prop: 'relatedTenderUrl', label: '招投标项目', required: false, type: 'text', width: 30 },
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

export function submitOpportunityRow(payload: Record<string, unknown>): Promise<unknown> {
  return addOpportunity(payload as Partial<Opportunity>)
}
