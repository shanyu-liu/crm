/**
 * 客户档案批量导入配置：配置驱动字段（跟随「客户详情/基本信息」编排）+ 关联反查 + 提交
 * 字段结构/顺序/必填由 basic_info 编排派生（编排增删字段 → 导入模板同步变化）；
 * 关联字段（部门/客户经理/上级客户）按名称列反查 ID，由 CUSTOMER_IMPORT_OVERRIDES 注入
 * （配置无法表达的定制逃生舱）；枚举选项由 fetchImportFields 按字段 enumCode 从枚举字典带出。
 * region 拆为 province/city。
 */
import { addCustomer, type Customer } from '@/api/customer'
import { importRefsLoadError, resolveImportRefs } from '@/api/importRefs'
import { columnValuesOf, type ImportFieldDef, type ParsedRow } from '@/utils/importExcel'
import { fetchImportFields, type ImportOverrideMap } from '@/components/DynamicForm/importFields'

/**
 * 客户导入字段覆盖表（key=编排 dictCode）：注入编排无法表达的元数据
 * - 枚举选项：不在此注入，由枚举字典按字段 enumCode 自动带出（字典增删项模板随之变化）
 * - 关联对象字段（department/member）：导入用「名称列」，prop 改写为名称，由 enrich 反查回 ID
 * - unique：名称行间查重；税号显式 false 关闭行间查重（即便字典「校验」Tab 开了唯一也不查）
 */
const CUSTOMER_IMPORT_OVERRIDES: ImportOverrideMap = {
  name: { unique: true, width: 28 },
  shortName: { width: 18 },
  approvalStatus: { exclude: true },
  taxNumber: { unique: false, width: 22 },
  customerStatus: { width: 14 },
  category: { width: 12 },
  customerType: { width: 12 },
  industryLine: { width: 12 },
  customerGrade: { width: 16 },
  source: { width: 22 },
  region: { label: '所在地', width: 20 },
  address: { width: 30 },
  // 关联对象字段 → 名称列反查（type 降级 text，prop 改写为名称）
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
  // 协同归属：一格里填多项，enrich 时拆分反查成 {type,id} 数组
  assignees: {
    prop: 'assigneesText',
    label: '协同归属',
    type: 'text',
    width: 30,
    hint: '多项用顿号分隔，部门名后加「(部门)」，如：张三、销售部(部门)（可空）'
  },
  remark: { width: 30 }
}

/** 客户需求信息是表单固定分区字段，不在 basic_info 编排中，单独加入导入模板。 */
const CUSTOMER_DEMAND_FIELDS: ImportFieldDef[] = [
  {
    prop: 'hrServiceDemand',
    label: '人力资源服务业务需求',
    required: false,
    type: 'text',
    width: 40
  },
  { prop: 'budgetInfo', label: '资金预算情况', required: false, type: 'text', width: 40 },
  { prop: 'competitionInfo', label: '竞争情况', required: false, type: 'text', width: 40 },
  { prop: 'cooperationInfo', label: '合作情况', required: false, type: 'text', width: 40 }
]

// 部门项后缀：半角/全角括号都认
const DEPT_SUFFIX = /[(（]部门[)）]$/
// 导出文本里停用人员带的展示后缀：导出后原样再导入时先剥掉，按档案原名反查
const INACTIVE_SUFFIX = /[(（]已停用[)）]$/

/** 拆分协同归属单元格：返回 { dept, name } 列表 */
function splitAssignees(text: unknown) {
  return String(text ?? '')
    .split(/[、,，;；]/)
    .map((s) => s.trim().replace(INACTIVE_SUFFIX, '').trim())
    .filter(Boolean)
    .map((s) =>
      DEPT_SUFFIX.test(s)
        ? { dept: true, name: s.replace(DEPT_SUFFIX, '').trim() }
        : { dept: false, name: s }
    )
}

/** 文件里所有行的协同归属名称，按部门/人员分开交给后端反查 */
function assigneeNamesOf(rows: ParsedRow[], fields: ImportFieldDef[]) {
  const items = columnValuesOf(rows, fields, 'assigneesText').flatMap(splitAssignees)
  return {
    depts: items.filter((i) => i.dept).map((i) => i.name),
    users: items.filter((i) => !i.dept).map((i) => i.name)
  }
}

/**
 * 拉取客户导入字段（配置驱动）：从「客户详情/基本信息」编排派生，叠加覆盖表
 * @returns 导入字段定义列表；拉取失败返回空数组，由调用方守卫
 */
export async function loadCustomerImportFields(): Promise<ImportFieldDef[]> {
  const fields = await fetchImportFields(
    { menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' },
    CUSTOMER_IMPORT_OVERRIDES
  )
  // 字段编排加载失败时不能只拿固定需求字段导入，否则基本档案会被静默丢弃。
  if (fields.length === 0) return []
  // 所在地是导入模板使用的业务表头，与基本信息编排中的“客户所在地”含义相同。
  // 需求信息在新增表单中固定维护，未进入编排配置，需显式补入导入字段。
  return [...fields, ...CUSTOMER_DEMAND_FIELDS]
}

// 关联名称 → ID 映射（只含本次文件中出现、经后端批量反查命中的候选；同名取最后一条）
let deptNameMap: Map<string, number> = new Map()
let managerNameMap: Map<string, number> = new Map()
// 协同人员候选：只含在职人员
let activeUserNameMap: Map<string, number> = new Map()
let customerNameToId: Map<string, number> = new Map()
// 文件中已被系统占用的客户名称
let takenNames: Set<string> = new Set()

/** 预加载：把文件里出现的部门/客户经理/上级客户名称交给后端批量反查，构建名称映射 */
export async function preloadCustomerRefs(
  rows: ParsedRow[],
  fields: ImportFieldDef[]
): Promise<void> {
  try {
    const assigneeNames = assigneeNamesOf(rows, fields)
    const { data } = await resolveImportRefs({
      deptNames: [...columnValuesOf(rows, fields, 'departmentName'), ...assigneeNames.depts],
      // 客户经理不限启用状态，与表单客户经理候选口径一致
      userNames: columnValuesOf(rows, fields, 'ownerName'),
      // 协同人员只认在职（新加不能是停用人员）
      activeUserNames: assigneeNames.users,
      // 上级客户只能挂审批通过的客户（与表单口径一致）
      customerNames: columnValuesOf(rows, fields, 'parentName'),
      // 客户名称全系统唯一：预检文件里的名称是否已被占用，逐行报错而非提交时才失败
      takenCustomerNames: columnValuesOf(rows, fields, 'name')
    })
    deptNameMap = new Map(data.depts.map((d) => [d.name, d.id]))
    managerNameMap = new Map(data.users.map((u) => [u.name, u.id]))
    activeUserNameMap = new Map(data.activeUsers.map((u) => [u.name, u.id]))
    customerNameToId = new Map(data.customers.map((c) => [c.name, c.id]))
    takenNames = new Set(data.takenCustomerNames)
  } catch {
    throw importRefsLoadError('部门、客户经理、上级客户')
  }
}

/**
 * 行富化：关联字段按名称反查 ID（填了名称却查不到才报错），region 拆 province/city
 */
export function enrichCustomerRow(payload: Record<string, unknown>, _raw: ParsedRow): string[] {
  const errors: string[] = []

  // 客户名称全系统唯一（文件内重名由导入框架按 unique 行间查重拦截）
  const name = String(payload.name ?? '').trim()
  if (name && takenNames.has(name)) errors.push(`客户名称「${name}」已存在，请检查`)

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

  // 协同归属：逐项反查，任一项查不到即报错
  const assignees: { type: 'user' | 'dept'; id: number }[] = []
  for (const item of splitAssignees(payload.assigneesText)) {
    const id = (item.dept ? deptNameMap : activeUserNameMap).get(item.name)
    if (id) {
      assignees.push({ type: item.dept ? 'dept' : 'user', id })
      continue
    }
    const what = item.dept ? '部门在系统中不存在' : '人员在系统中不存在或已停用'
    errors.push(`协同归属「${item.name}」${what}`)
  }
  payload.assignees = assignees
  delete payload.assigneesText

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
  // 每行生成一张客户新增审批单，审批人由服务端取默认值
  return addCustomer(payload as unknown as Partial<Customer>)
}
