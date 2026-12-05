// 客户「协同归属」探针
//
// 被测对象：主客户经理之外的多人员/部门归属——
//   1) 位置绑定：basic_info 有 assignees、customer_list 有 assigneesText 列，orderNum 不撞号
//   2) 种子：演示客户带协同归属，展示文本带「（部门）」后缀，名称按档案实时反查
//   3) 列表筛选 ownerId：主客户经理 / 协同人员 / 协同部门（含下级部门）三条路径都命中，
//      停用的协同人员不命中
//   4) 写路径：去重、剔除主客户经理、空行丢弃、已删除部门拦截、换主客户经理时从协同里移出
//   5) 审批变更明细 + 操作日志：出「协同归属」一行且为可读文本而非 JSON
//   6) 商机自动分配只认主客户经理（getCustomerOwnerByIdMock 不变）
//
// mock 全 @ts-nocheck，以上全是运行时数据关系，四种静态检查都查不出

import { boot, approveCustomerPending, PROBE_APPROVER } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a === e) passed++
  else failures.push(`${label}｜期望=${e} 实际=${a}`)
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const fieldsByLoc = (params: any) =>
  call('GET', '/admin/sys/dict/placement/fields-by-location', { params }) as any
const list = (params: any = {}) =>
  call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 100, ...params } }) as any
const detail = (id: number) => call('GET', `/admin/crm/customer/detail/${id}`) as any
const idsOf = (res: any) => (res?.list ?? []).map((c: any) => c.id) as number[]
const pairs = (arr: any[]) => (arr || []).map((a) => `${a.type}:${a.id}`)

// ==================== 1. 位置绑定 ====================
function probePlacement() {
  const basic: any[] =
    fieldsByLoc({ menu: 'customer', subPage: 'customer_detail', subModule: 'basic_info' })?.list ??
    []
  const cols: any[] =
    fieldsByLoc({ menu: 'customer', subPage: 'customer_list', subModule: 'list_column' })?.list ??
    []
  const f = basic.find((x) => x.dictCode === 'assignees')
  ok(!!f, 'basic_info 应绑定 assignees')
  if (f) eq(f.dictName, '协同归属', 'assignees 字段名')
  const owner = basic.find((x) => x.dictCode === 'ownerId')
  if (f && owner) eq(f.orderNum, owner.orderNum + 1, 'assignees 紧随客户经理')
  ok(new Set(basic.map((x) => x.orderNum)).size === basic.length, 'basic_info orderNum 唯一')
  const col = cols.find((x) => x.dictCode === 'assigneesText')
  ok(!!col, 'customer_list 应有 assigneesText 列')
  if (col) eq(col.columnLabel, '协同归属', '列头')
  ok(new Set(cols.map((x) => x.orderNum)).size === cols.length, 'customer_list orderNum 唯一')
}

// ==================== 2. 种子与展示文本 ====================
function probeSeed() {
  const c1 = detail(1)
  eq(pairs(c1.assignees), ['user:3', 'dept:22'], '客户1 协同归属')
  eq(c1.assigneesText, '李四、市场部（部门）', '客户1 展示文本')
  eq(c1.assignees[0].name, '李四', '回显名称为档案原名（无后缀）')
  eq(detail(5).assigneesText, '北京分公司（部门）', '客户5 仅部门')
  eq(pairs(detail(3).assignees), ['user:4', 'user:5'], '客户3 仅人员')
  eq(detail(4).assignees, [], '无演示值的客户为空数组')
  const row = list({ name: '中石化集团有限公司' }).list[0]
  eq(row?.assigneesText, c1.assigneesText, '列表与详情展示文本一致')
}

// ==================== 3. 客户经理筛选 ====================
function probeFilter() {
  // 协同人员本人
  ok(idsOf(list({ ownerId: 3 })).includes(1), '协同人员李四(3) 命中客户1')
  // 协同部门本部门：郑十(12) 在销售部(33)，客户2 协同部门=33
  ok(idsOf(list({ ownerId: 12 })).includes(2), '销售部人员郑十 命中客户2')
  // 协同部门的下级部门：陈十四(11) 在石景山库站(241)，属北京分公司(2) 子树
  ok(idsOf(list({ ownerId: 11 })).includes(5), '北京分公司下级部门人员 命中客户5')
  // 停用人员不因协同部门命中：钱十二(9) 在运维部(23)，同属北京分公司子树
  ok(!idsOf(list({ ownerId: 9 })).includes(5), '停用人员 不经协同部门命中客户5')
  // 不相关人员：孙七(6) 上海分公司
  ok(!idsOf(list({ ownerId: 6 })).includes(5), '无关人员 不命中客户5')
  // 主客户经理路径保持
  const byOwner = idsOf(list({ ownerId: 1 }))
  ok(byOwner.includes(1) && byOwner.includes(4), '主客户经理路径仍命中')
}

// ==================== 4. 写路径 ====================
const pendingFlow = (customerId: number) =>
  (
    call('GET', '/admin/sys/approval-flow/list', {
      params: { entityType: 'customer', entityId: customerId }
    }) as any[]
  ).find((f) => f.status === '审批中')
const update = (id: number, patch: any) =>
  call('PUT', '/admin/crm/customer/update', {
    data: { ...PROBE_APPROVER, ...detail(id), ...patch, id }
  })

function probeWrite() {
  const id = 4
  const ownerId = detail(id).ownerId
  // 去重 + 剔除主客户经理 + 空行丢弃 + 名称不落库
  update(id, {
    assignees: [
      { type: 'user', id: 6, name: '旧名' },
      { type: 'user', id: 6 },
      { type: 'user', id: ownerId },
      { type: 'dept', id: 0 },
      { type: 'dept', id: 41 }
    ]
  })
  // 审批变更明细：可读文本一行
  const flow = pendingFlow(id)
  const row = (flow?.changes || []).find((c: any) => c.label === '协同归属')
  ok(!!row, '变更明细应有「协同归属」一行')
  if (row) eq(row.after, '孙七、技术支持部（部门）', '变更明细为可读文本')
  ok(!(flow?.changes || []).some((c: any) => /\{/.test(String(c.after))), '变更明细无 JSON')
  // 审批前原记录不变
  eq(detail(id).assignees, [], '审批通过前原记录不变')
  approveCustomerPending(call, id)
  eq(pairs(detail(id).assignees), ['user:6', 'dept:41'], '审批通过后落库已规范化')

  // 操作日志
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'customer', entityId: id }
  }) as any[]
  const logRow = logs.flatMap((l) => l.changes || []).find((c: any) => c.label === '协同归属')
  ok(!!logRow, '操作日志应有「协同归属」变更')
  if (logRow) eq(logRow.after, '孙七、技术支持部（部门）', '操作日志为可读文本')

  // 只改别的字段：协同归属不算改动，不产生该行
  update(id, { remark: '探针改备注' })
  const f2 = pendingFlow(id)
  ok(!!f2, '改备注应生成审批')
  ok(!(f2?.changes || []).some((c: any) => c.label === '协同归属'), '未改协同归属不出该行')
  approveCustomerPending(call, id)

  // 主客户经理换成协同人员孙七(6)：自动从协同里移出
  update(id, { ownerId: 6, ownerName: '孙七' })
  approveCustomerPending(call, id)
  const after = detail(id)
  eq(after.ownerId, 6, '主客户经理已换')
  eq(pairs(after.assignees), ['dept:41'], '新主客户经理从协同归属移出')

  // 已删除部门拦截
  let msg = ''
  try {
    update(id, { assignees: [{ type: 'dept', id: 99999 }] })
  } catch (e: any) {
    msg = e?.message || ''
  }
  ok(msg.includes('已删除'), `引用不存在的部门应被拦截（实际：${msg || '未拦截'}）`)

  // 不能新加停用人员：周八(7) 已停用
  let inactiveMsg = ''
  try {
    update(id, { assignees: [{ type: 'user', id: 7 }] })
  } catch (e: any) {
    inactiveMsg = e?.message || ''
  }
  ok(inactiveMsg.includes('已停用'), `新加停用人员应被拦截（实际：${inactiveMsg || '未拦截'}）`)

  // 先加在职人员吴九(8)，再停用：名单保留并带后缀，改其它字段不被卡住
  update(id, { assignees: [{ type: 'user', id: 8 }] })
  approveCustomerPending(call, id)
  call('PUT', '/admin/sys/user/update-status', { data: { id: 8, status: 0 } })
  eq(detail(id).assigneesText, '吴九（已停用）', '后来停用的人员带后缀')
  ok(!idsOf(list({ ownerId: 8 })).includes(id), '停用的协同人员不命中筛选')
  let keepMsg = ''
  try {
    update(id, { remark: '停用后改备注' })
    approveCustomerPending(call, id)
  } catch (e: any) {
    keepMsg = e?.message || 'error'
  }
  eq(keepMsg, '', '名单里有后来停用的人员时，改其它字段不被拦')
  eq(detail(id).remark, '停用后改备注', '改备注生效')
  call('PUT', '/admin/sys/user/update-status', { data: { id: 8, status: 1 } })
}

// ==================== 5. 新增 + 商机分配口径 ====================
async function probeCreateAndAssign() {
  const base = detail(1)
  const r = call('POST', '/admin/crm/customer/add', {
    data: {
      ...PROBE_APPROVER,
      ...base,
      id: undefined,
      code: undefined,
      name: '协同归属探针客户',
      taxNumber: 'PROBE-ASSIGNEE-001',
      customerCode: 'XTGSTZ',
      assignees: [
        { type: 'user', id: base.ownerId },
        { type: 'dept', id: 33 }
      ]
    }
  }) as any
  const created = detail(r.id)
  eq(pairs(created.assignees), ['dept:33'], '新增：剔除主客户经理后落库')
  const { getCustomerOwnerByIdMock } = await import('@/mock/customer')
  eq(getCustomerOwnerByIdMock(1)?.ownerId, detail(1).ownerId, '商机按客户归属分配仍只取主客户经理')
}

async function main() {
  reg = await boot()
  probePlacement()
  probeSeed()
  probeFilter()
  probeWrite()
  await probeCreateAndAssign()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  if (asserted < 35) out(`[空跑警告] 断言数 ${asserted} < 35，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 35 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
