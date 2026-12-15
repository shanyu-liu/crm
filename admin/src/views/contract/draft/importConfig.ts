/**
 * 合同批量起拟导入配置：字段定义（对齐起拟表单基础信息）+ 关联反查 + 提交
 * 必填与表单编排一致：合同类型、合同名称、合同新续、我方合同主体、经办部门、交付部门、
 *   关联招投标项目（须为「已中标」，不关联填「无」）、所属客户、客户经办人及电话、市场人员、归档人、合同总金额、毛利、
 *   续签方式、开始/结束日期、交付类别、合同内容技术标准服务要求
 * 条件必填：非独立签订类型（子合同/订单/备忘录/附件/增补）须填上级合同编号，按挂靠表校验；
 *   续签方式为「自动顺延一次」时须填顺延月数
 * 交付信息字段按类别分列导入；只填写所选类别的字段，附件列填写附件文件名。
 */
import {
  addContract,
  resolveContractImportRefs,
  type Contract,
  type ContractImportRefResult
} from '@/api/contract'
import { columnValuesOf, type ImportFieldDef, type ParsedRow } from '@/utils/importExcel'
import {
  collectPersonRefs,
  resolvePersonRef,
  type ImportPersonCandidate
} from '@/utils/importPerson'
import { CONTRACT_TYPES, checkContractParent, needsParentContract } from '@/config/contractRules'
import { NO_BIDDING_LABEL } from '@/views/contract/shared/contractBiddingOptions'
import { fetchDictEntry, enabledOptionsOf } from '@/composables/useDictOptions'
import {
  SUPPORT_DELIVERY_FIELDS,
  TIGHT_DELIVERY_FIELDS,
  DELIVERY_IMPORT_ENUM_CODES,
  buildContractDeliveryInfo,
  validateDeliveryInfo
} from './importDelivery'

/** 可导入的合同类型：全部类型，挂靠类须同时填上级合同编号 */
const CONTRACT_TYPE_OPTIONS = CONTRACT_TYPES.map((t) => ({ label: t, value: t }))

// 交付信息列的通用填写说明
const DELIVERY_HINT = '按交付类别填写对应字段；另一类别的字段留空。条件必填项按表单联动规则填写。'
// 附件类交付信息列（垫资确权方式、法务报审意见）：导入时填写附件文件名（SRS 3.5.6.1 批量起拟）
const DELIVERY_FILE_PROPS = ['advanceConfirmFile', 'legalOpinionFile']

/** 交付信息列填写说明：附件类列另注明填写附件文件名 */
function deliveryHint(prop: string): string {
  const isFile = DELIVERY_FILE_PROPS.some((key) => prop.endsWith(`_${key}`))
  return isFile ? `${DELIVERY_HINT}本列填写附件文件名。` : DELIVERY_HINT
}

/**
 * 填入枚举可选项，并把可选值写进填写说明：字段已有 hint 时说明页不再自动列出可选值，
 * 多选列又无单元格下拉，不写进说明用户无从得知可填值
 */
function withEnumOptions(
  field: ImportFieldDef,
  options: ImportFieldDef['options'] = []
): ImportFieldDef {
  const labels = options.map((o) => o.label).join(' / ')
  const kind = field.type === 'multiEnum' ? '多选，多个用逗号分隔' : '单选'
  const optionHint = labels ? `${kind}，仅可填：${labels}` : ''
  return { ...field, options, hint: [field.hint, optionHint].filter(Boolean).join('') }
}

/** 合同导入字段定义 */
const CONTRACT_BASE_FIELDS: ImportFieldDef[] = [
  {
    prop: 'contractType',
    label: '合同类型',
    required: true,
    type: 'enum',
    options: CONTRACT_TYPE_OPTIONS,
    width: 14
  },
  {
    prop: 'parentCode',
    label: '上级合同编号',
    required: false,
    type: 'text',
    width: 22,
    hint: '子合同/订单/备忘录/附件/增补必填，填写系统中已存在的上级合同编号；单项合同/框架合同不填'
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
    prop: 'renewMonths',
    label: '顺延月数',
    required: false,
    type: 'number',
    width: 12,
    hint: '续签方式为「自动顺延一次」时必填，填 1-120 的整数；其他续签方式不填',
    // 与表单输入框 min/max 同源
    rules: { min: 1, max: 120 }
  },
  {
    prop: 'customerName',
    label: '所属客户',
    required: true,
    type: 'text',
    width: 28,
    hint: '填写审批通过客户的客户编号或名称，系统按编号优先、名称其次匹配关联；同名客户须填客户编号'
  },
  {
    prop: 'signSubjectName',
    label: '我方合同主体',
    required: true,
    type: 'text',
    width: 24,
    hint: '填写系统中已启用的我方合同主体名称，系统按名称匹配关联'
  },
  {
    prop: 'handlerDeptRef',
    label: '合同经办部门',
    required: true,
    type: 'text',
    width: 24,
    hint: '填写系统中已存在的部门名称，多个用顿号「、」分隔'
  },
  {
    prop: 'deliveryDeptRef',
    label: '交付部门',
    required: true,
    type: 'text',
    width: 24,
    hint: '填写系统中已存在的部门名称，多个用顿号「、」分隔'
  },
  {
    prop: 'biddingRef',
    label: '关联招投标项目',
    required: true,
    type: 'text',
    width: 28,
    hint: '填写「已中标」招投标项目的编号或名称，系统按编号优先、名称其次匹配关联；不关联项目填「无」'
  },
  { prop: 'customerContact', label: '客户经办人', required: true, type: 'text', width: 14 },
  { prop: 'customerPhone', label: '客户联系电话', required: true, type: 'text', width: 16 },
  {
    prop: 'marketUserRef',
    label: '市场人员',
    required: true,
    type: 'text',
    width: 14,
    hint: '填写已启用人员的工号、姓名（工号）或姓名；同名人员须带工号'
  },
  {
    prop: 'archivistRef',
    label: '归档人',
    required: true,
    type: 'text',
    width: 14,
    hint: '负责该合同档案归档的人员，填写已启用人员的工号、姓名（工号）或姓名；同名人员须带工号'
  },
  { prop: 'amount', label: '合同总金额(元)', required: true, type: 'number', width: 16 },
  { prop: 'grossProfit', label: '合同预估毛利(元)', required: true, type: 'number', width: 16 },
  // 表单为「开始-结束日期」一个日期范围，导入拆两列，列名取列表列的生效日期/到期日期
  { prop: 'effectiveDate', label: '生效日期', required: true, type: 'date', width: 16 },
  { prop: 'expiryDate', label: '到期日期', required: true, type: 'date', width: 16 },
  {
    prop: 'deliveryCategory',
    label: '交付类别',
    required: true,
    type: 'enum',
    options: [
      { label: '支撑型/自营型', value: '支撑型/自营型' },
      { label: '紧密型', value: '紧密型' }
    ],
    width: 18
  },
  { prop: 'terms', label: '合同内容技术标准服务要求', required: true, type: 'text', width: 30 },
  ...[...SUPPORT_DELIVERY_FIELDS, ...TIGHT_DELIVERY_FIELDS].map((field) => ({
    ...field,
    required: false,
    hint: deliveryHint(field.prop)
  }))
]

/** 合同导入字段定义（未指定分组的归入「合同基本信息」） */
export const CONTRACT_IMPORT_FIELDS: ImportFieldDef[] = CONTRACT_BASE_FIELDS.map((field) => ({
  ...field,
  group: field.group || '合同基本信息'
}))

/**
 * 拉取合同导入字段：交付信息枚举列的可选项取自枚举字典（仅启用项），其余字段沿用静态定义
 * 任一字典拉取失败即抛出，由调用方提示——缺选项的模板会把所有填写判为非法
 */
export async function loadContractImportFields(): Promise<ImportFieldDef[]> {
  const codes = [...new Set(Object.values(DELIVERY_IMPORT_ENUM_CODES))]
  const entries = await Promise.all(codes.map((code) => fetchDictEntry(code)))
  const optionsByCode = new Map(codes.map((code, i) => [code, enabledOptionsOf(entries[i])]))
  return CONTRACT_IMPORT_FIELDS.map((field) => {
    const code = DELIVERY_IMPORT_ENUM_CODES[field.prop]
    return code ? withEnumOptions(field, optionsByCode.get(code) || []) : field
  })
}

// 以下映射只含本次文件中出现、经后端批量反查命中的候选（见 preloadContractRefs）
// 客户候选（仅审批通过的客户；编号或名称命中的全部客户，同名多条时由逐行校验要求改填编号）
let customers: Array<{ id: number; name: string; code?: string }> = []
// 签订主体名称 → ID 映射（仅启用主体）
let subjectNameToId: Map<string, number> = new Map()
// 上级合同编号 → { id, 类型 }（仅可作上级合同类型、未失效）
let parentCodeMap: Map<string, { id: number; contractType: string }> = new Map()
// 招投标项目（编号或名称命中的全部项目，匹配后再校验未作废且已中标，以便给出明确错误）
let biddings: Array<{
  id: number
  code: string
  name: string
  voided: boolean
  bidResult: string
}> = []

// 部门名称 → ID 列表（不同上级下可能同名）
let deptNameToIds: Map<string, number[]> = new Map()
// 人员候选（市场人员、归档人共用；仅启用用户，按工号或姓名命中，同名多人时由逐行校验要求改填工号）
let personCandidates: ImportPersonCandidate[] = []

/** 拆分多选部门单元格：顿号/逗号分隔（批量反查与逐行校验共用，保证口径一致） */
function splitDeptNames(text: string): string[] {
  return text
    .split(/[、,，]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 反查多选部门：顿号/逗号分隔，逐个按名称匹配，同名或不存在都报错 */
function resolveDepts(
  payload: Record<string, unknown>,
  refKey: string,
  idKey: string,
  label: string,
  errors: string[]
): void {
  const names = splitDeptNames(String(payload[refKey] ?? ''))
  delete payload[refKey]
  const ids: number[] = []
  for (const name of names) {
    const hit = deptNameToIds.get(name) || []
    if (!hit.length) errors.push(`${label}「${name}」在系统中不存在，请核对`)
    else if (hit.length > 1) {
      errors.push(`${label}「${name}」存在同名部门，无法自动区分，请改用新增合同单独录入`)
    } else ids.push(hit[0])
  }
  if (!names.length) errors.push(`请填写${label}`)
  payload[idKey] = Array.from(new Set(ids))
}

/**
 * 反查单选人员（市场人员、归档人）：按工号或姓名认定启用用户；只填姓名且同名时提示改填工号，不按姓名猜人
 * @param refKey 导入列 prop（反查后删除）
 * @param idKey 写入的人员 ID 字段
 * @param label 字段名称，用于错误提示
 */
function resolvePerson(
  payload: Record<string, unknown>,
  refKey: string,
  idKey: string,
  label: string,
  errors: string[]
): void {
  const ref = String(payload[refKey] ?? '').trim()
  delete payload[refKey]
  payload[idKey] = null
  if (!ref) {
    errors.push(`请填写${label}`)
    return
  }
  try {
    payload[idKey] = resolvePersonRef(ref, personCandidates, label, '不存在或未启用，请核对').id
  } catch (e) {
    errors.push((e as Error).message)
  }
}

/** 取某一导入列在全部行中出现过的值（按字段 prop 找列标题） */
function columnValues(rows: ParsedRow[], prop: string): string[] {
  return columnValuesOf(rows, CONTRACT_IMPORT_FIELDS, prop)
}

/** 名称 → ID 列表（同名多条时保留全部，由逐行校验判定歧义） */
function groupIds(list: Array<{ id: number; name: string }>): Map<string, number[]> {
  const map = new Map<string, number[]>()
  for (const item of list) map.set(item.name, [...(map.get(item.name) || []), item.id])
  return map
}

/**
 * 预加载：把文件里出现过的关联名称/编号一次性交给后端批量反查，建好逐行校验用的映射
 * 客户/主体/部门/市场人员/归档人/招投标项目均为必填反查依赖，上级合同为条件必填：
 * 反查失败一律中止本次解析，避免整批行被误报「不存在」
 */
export async function preloadContractRefs(rows: ParsedRow[]): Promise<void> {
  let result: ContractImportRefResult
  // 市场人员、归档人写法拆成姓名与工号一并反查，同名人员由工号区分
  const personRefs = collectPersonRefs([
    ...columnValues(rows, 'marketUserRef'),
    ...columnValues(rows, 'archivistRef')
  ])
  try {
    const res = await resolveContractImportRefs({
      // 客户列可填编号或名称，后端按编号或名称命中均返回
      customerNames: columnValues(rows, 'customerName'),
      subjectNames: columnValues(rows, 'signSubjectName'),
      deptNames: [
        ...columnValues(rows, 'handlerDeptRef'),
        ...columnValues(rows, 'deliveryDeptRef')
      ].flatMap(splitDeptNames),
      userNames: personRefs.names,
      userCodes: personRefs.codes,
      parentCodes: columnValues(rows, 'parentCode'),
      // 「无」表示不关联项目，不参与反查
      biddingRefs: columnValues(rows, 'biddingRef').filter((v) => v !== NO_BIDDING_LABEL)
    })
    result = res.data
  } catch {
    throw new Error(
      '加载客户、合同主体、部门、人员、上级合同、招投标项目等关联数据失败，导入已中止，请稍后重试'
    )
  }
  customers = result.customers
  subjectNameToId = new Map(result.subjects.map((s) => [s.name, s.id]))
  deptNameToIds = groupIds(result.depts)
  personCandidates = result.users
  parentCodeMap = new Map(
    result.parents.map((c) => [c.code, { id: c.id, contractType: c.contractType }])
  )
  biddings = result.biddings
}

/** 反查上级合同：非独立类型必填，按挂靠表校验上级合同类型 */
function resolveParent(payload: Record<string, unknown>, errors: string[]): void {
  const type = String(payload.contractType ?? '')
  const code = String(payload.parentCode ?? '').trim()
  delete payload.parentCode
  payload.parentId = null
  if (!needsParentContract(type)) {
    if (code) errors.push(`${type}为独立签订合同，不能填写上级合同编号`)
    return
  }
  if (!code) {
    errors.push(`${type}必须填写上级合同编号`)
    return
  }
  const parent = parentCodeMap.get(code)
  if (!parent) {
    errors.push(`上级合同编号「${code}」不存在或已失效，请核对`)
    return
  }
  const msg = checkContractParent(type, parent.contractType)
  if (msg) errors.push(msg)
  else payload.parentId = parent.id
}

/**
 * 反查关联招投标项目：必填，填「无」表示不关联（biddingId=null，与表单选「无」同口径）；
 * 其余按编号优先、名称其次匹配；名称重复要求改填编号；须为已中标
 */
function resolveBidding(payload: Record<string, unknown>, errors: string[]): void {
  const ref = String(payload.biddingRef ?? '').trim()
  delete payload.biddingRef
  payload.biddingId = null
  if (!ref) {
    // 必填：导入框架已按 required 拦空值，这里兜底防配置被改回选填
    errors.push('请填写关联招投标项目，不关联项目请填「无」')
    return
  }
  if (ref === NO_BIDDING_LABEL) return
  let hit = biddings.find((b) => b.code === ref)
  if (!hit) {
    const byName = biddings.filter((b) => b.name === ref)
    if (byName.length > 1) {
      errors.push(`招投标项目名称「${ref}」存在多个同名项目，请改填项目编号`)
      return
    }
    hit = byName[0]
  }
  if (!hit) errors.push(`招投标项目「${ref}」在系统中不存在，请核对`)
  else if (hit.voided) errors.push(`只能关联「已中标」的招投标项目，「${ref}」已作废`)
  else if (hit.bidResult !== '已中标') {
    errors.push(
      `只能关联「已中标」的招投标项目，「${ref}」当前投标结果为「${hit.bidResult || '未登记'}」`
    )
  } else payload.biddingId = hit.id
}

/** 反查所属客户：编号优先、名称其次；同名客户不按名称猜，要求改填客户编号 */
function resolveCustomer(payload: Record<string, unknown>, errors: string[]): void {
  const ref = String(payload.customerName ?? '').trim()
  // 空值已由导入框架按 required 拦下；这里再挡一次，避免空串命中无编号的客户
  const byCode = ref
    ? customers.filter((c) => c.code && c.code.toUpperCase() === ref.toUpperCase())
    : []
  const hit = byCode.length ? byCode : customers.filter((c) => c.name === ref)
  if (!hit.length) errors.push(`所属客户「${ref}」在系统中不存在，请核对`)
  else if (byCode.length > 1) errors.push(`所属客户编号「${ref}」重复，请核对客户档案`)
  else if (hit.length > 1) errors.push(`所属客户「${ref}」存在多个同名客户，请改填客户编号`)
  else {
    payload.customerId = hit[0].id
    // 填的是编号时回写客户名称，入库与表单选客户一致
    payload.customerName = hit[0].name
  }
}

/** 行富化：所属客户/签订主体/部门/市场人员/归档人/上级合同/招投标项目反查 ID */
export function enrichContractRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []
  resolveCustomer(payload, errors)
  // 签订主体必填（空值已由导入框架按 required 拦下），反查得到 ID 后连同名称一起入库
  const subjectName = String(payload.signSubjectName ?? '').trim()
  const subjectId = subjectNameToId.get(subjectName)
  if (!subjectId) errors.push(`我方合同主体「${subjectName}」不存在或未启用，请核对`)
  else payload.signSubjectId = subjectId
  resolveDepts(payload, 'handlerDeptRef', 'handlerDeptIds', '合同经办部门', errors)
  resolveDepts(payload, 'deliveryDeptRef', 'deliveryDeptIds', '交付部门', errors)
  resolvePerson(payload, 'marketUserRef', 'marketUserId', '市场人员', errors)
  resolvePerson(payload, 'archivistRef', 'archivistId', '归档人', errors)
  resolveParent(payload, errors)
  resolveBidding(payload, errors)
  resolveRenewMonths(payload, errors)
  const deliveryInfo = buildContractDeliveryInfo(payload)
  for (const field of [...SUPPORT_DELIVERY_FIELDS, ...TIGHT_DELIVERY_FIELDS]) {
    delete payload[field.prop]
  }
  const deliveryError = validateDeliveryInfo(String(payload.deliveryCategory ?? ''), deliveryInfo)
  errors.push(...deliveryError)
  payload.deliveryInfo = deliveryInfo
  return errors
}

/** 顺延月数条件必填：与 mock assertRenewMonths 同口径，「自动顺延一次」须填正整数，其余方式清空 */
function resolveRenewMonths(payload: Record<string, unknown>, errors: string[]): void {
  const raw = payload.renewMonths
  const empty = raw == null || raw === ''
  if (payload.renewMode !== '自动顺延一次') {
    if (!empty) errors.push('续签方式不是「自动顺延一次」时，不能填写顺延月数')
    payload.renewMonths = null
    return
  }
  const n = Number(raw)
  if (empty || !(n > 0)) errors.push('续签方式为自动顺延一次时，请填写顺延月数')
  else if (!Number.isInteger(n)) errors.push('顺延月数须为整数')
  else payload.renewMonths = n
}

/** 提交单条合同（状态「未提交」，保留本行交付信息供详情展示及后续提交流程校验） */
export function submitContractRow(
  payload: Record<string, unknown>,
  add = addContract
): Promise<unknown> {
  return add({ ...payload, deliveryInfo: payload.deliveryInfo || {} } as Partial<Contract>)
}
