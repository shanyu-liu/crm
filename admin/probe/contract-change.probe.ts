// 合同变更审批探针（已生效合同编辑 → 待生效变更 → 通过回放 / 驳回丢弃）
//
// 为什么必须实跑：mock/contract.ts、contractFlow.ts、approvalFlow.ts 全 @ts-nocheck，
// 在审标记漏写、驳回误改原合同、派生审批流号段错位都不会被 vue-tsc / eslint 捕获。
// 每段新建合同自给自足，不依赖其他段的副作用。

import { boot, approveCustomerPending, completeContractBase } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')

function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
let rules: any
let model: any

function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes))
      failures.push(`${label}｜错误文案不含「${includes}」：${msg}`)
    else passed++
  }
}

const POST = (url: string, data: unknown = {}) => call('POST', url, { data })
const detail = (id: number) => call('GET', `/admin/crm/contract/detail/${id}`)
const current = (id: number) => call('GET', `/admin/crm/contract/approval/current/${id}`)
const flows = (id: number) =>
  call('GET', '/admin/sys/approval-flow/list', { params: { entityType: 'contract', entityId: id } })
const changeFlows = (id: number) =>
  flows(id).filter((f: any) => f.category === '合同变更' && f.id >= 700000)
const applyChange = (id: number, data: Record<string, unknown>) =>
  POST(`/admin/crm/contract/apply-change/${id}`, { ...detail(id), ...data })
// 切换 mock 侧登录人（服务端按登录人认审批身份，请求体 operatorId 不参与判定）
let audit: any
const asUser = (name: string, id: number) => audit.setAuditOperator(name, id)
const asAdmin = () => asUser('超级管理员', 1)
/** 通用审批流端点处理（超管 id=1） */
const handleFlow = (flowId: number, result: '通过' | '驳回', operatorId = 1) =>
  POST('/admin/sys/approval-flow/handle', { id: flowId, result, comment: '探针意见', operatorId })

// 必填齐全的新建合同基线负载（main 中 boot 后取）
let completeBase: Record<string, unknown> = {}

/** 新建并审批通过一份单项合同（已生效） */
function createEffective(name = '探针变更合同'): number {
  const res = POST('/admin/crm/contract/add', {
    // 必填齐全的基线（主体/部门/项目/交付信息等），送审才能过完整性校验
    ...completeBase,
    contractType: '单项合同',
    name,
    renewFlag: '新签',
    amount: 1000000,
    grossProfit: 123456,
    renewMode: '无',
    effectiveDate: '2026-01-01',
    expiryDate: '2026-12-31',
    deliveryCategory: '支撑型/自营型',
    terms: '服务内容：探针'
  })
  const id = typeof res === 'number' ? res : res?.id
  POST(`/admin/crm/contract/submit-approval/${id}`)
  for (let i = 0; i < 3; i++)
    POST(`/admin/crm/contract/approval/handle/${current(id).id}`, { result: '通过' })
  return id
}
// ==================== 1. 编辑方式判定（前端与服务端同一口径） ====================
function checkEditMode() {
  const m = rules.contractEditMode
  eq(m({ status: '未提交' }), 'direct', '未提交直接编辑')
  eq(m({ status: '已驳回' }), 'direct', '已驳回直接编辑')
  eq(m({ status: '审批通过' }), 'change', '审批通过走变更')
  eq(m({ status: '扫描件已归档' }), 'change', '扫描件已归档走变更')
  eq(m({ status: '已提交' }), null, '已提交不可编辑')
  eq(m({ status: '审批中' }), null, '审批中不可编辑')
  for (const p of ['作废审批中', '终止审批中', '变更审批中']) {
    eq(m({ status: '审批通过', pendingAction: p }), null, `${p}不可编辑`)
  }
  for (const s of ['流程作废', '合同作废', '合同终止']) eq(m({ status: s }), null, `${s}不可编辑`)
}

// ==================== 2. 通过：回放改动，状态不变 ====================
function checkPass() {
  const id = createEffective()
  eq(detail(id).status, '审批通过', '前置：已生效')
  throws(
    () => call('PUT', '/admin/crm/contract/update', { data: { ...detail(id), name: 'x' } }),
    '已生效不可直接改',
    '变更审批'
  )
  throws(() => applyChange(id, {}), '无改动拒绝', '未修改')
  eq(detail(id).pendingAction ?? null, null, '无改动不挂标记')

  applyChange(id, { name: '探针变更合同-改', amount: 2000000 })
  const d = detail(id)
  eq(d.name, '探针变更合同', '审批中原合同名称未变')
  eq(d.amount, 1000000, '审批中原合同金额未变')
  eq(d.status, '审批通过', '审批中状态保持生效')
  eq(d.pendingAction, '变更审批中', '挂变更在审标记')
  eq(current(id)?.flowType, '合同变更', '在途审批单为合同变更')
  eq(current(id)?.nodes?.join('>'), '部门经理>法务>总经理', '变更节点链')

  // 在途期间的互斥
  throws(() => applyChange(id, { name: 'y' }), '在途禁止再发起变更', '在途')
  throws(() => POST(`/admin/crm/contract/apply-void/${id}`, { voidReason: 1 }), '在途禁止作废')
  throws(
    () => POST(`/admin/crm/contract/apply-terminate/${id}`, { terminateReason: '探针' }),
    '在途禁止终止'
  )

  // 派生审批流
  const fs = changeFlows(id)
  eq(fs.length, 1, '派生一张变更审批流')
  const f = fs[0]
  eq(f?.status, '审批中', '派生流状态')
  eq(f?.handleable, true, '可就地处理')
  eq(f?.approverId, 1, '审批人为超管')
  const labels = (f?.changes || []).map((c: any) => c.label)
  ok(
    labels.includes('合同名称') && labels.some((l: string) => l.includes('金额')),
    `变更明细含名称与金额：${labels.join('、')}`
  )
  ok(!labels.some((l: string) => l.includes('更新时间')), '变更明细不含系统时间键')
  eq(
    (f?.changes || []).find((c: any) => c.label === '合同名称')?.after,
    '探针变更合同-改',
    '明细新值'
  )
  eq(f?.nodes?.find((n: any) => n.result === '审批中')?.nodeName, '部门经理', '当前待处理节点')

  // 服务端只认登录人、不采信 operatorId：切到非超管（李四）登录再处理，处理完切回超管。
  // 原「仅超级管理员」前置拦截已随不采信 operatorId 删除，非超管现由合同数据范围先行拒绝
  asUser('李四', 3)
  try {
    throws(() => handleFlow(f.id, '通过', 2), '非超管不可处理', '无权访问')
  } finally {
    asAdmin()
  }
  eq(
    changeFlows(id)[0]?.nodes?.find((n: any) => n.result === '审批中')?.nodeName,
    '部门经理',
    '非超管被拒后节点未推进'
  )
  handleFlow(f.id, '通过')
  eq(detail(id).name, '探针变更合同', '中间节点不回放')
  handleFlow(f.id, '通过')
  handleFlow(f.id, '通过')
  const after = detail(id)
  eq(after.name, '探针变更合同-改', '通过后名称生效')
  eq(after.amount, 2000000, '通过后金额生效')
  eq(after.status, '审批通过', '通过后状态不变')
  eq(after.pendingAction ?? null, null, '通过后清标记')
  eq(current(id), null, '通过后无在途')
  eq(changeFlows(id)[0]?.status, '审批通过', '派生流结束为审批通过')
  eq(changeFlows(id)[0]?.handleable, false, '结束后不可再处理')
  // 字段级操作日志由回放产出
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'contract', entityId: id, page: 1, pageSize: 100 }
  })
  const list = logs?.list || logs || []
  ok(
    list.some((l: any) => (l.changes || []).some((c: any) => c.field === 'name')),
    '回放产出名称字段日志'
  )
  ok(
    list.some((l: any) => String(l.summary || '').includes('变更审批通过')),
    '记录变更通过日志'
  )
  // 生效后可再次发起变更
  applyChange(id, { name: '二次变更' })
  eq(detail(id).pendingAction, '变更审批中', '生效后可再次发起变更')
}
// ==================== 3. 驳回：丢弃改动，原合同不受影响 ====================
function checkReject() {
  const id = createEffective('探针驳回合同')
  applyChange(id, { name: '不该生效的名称' })
  const f = changeFlows(id)[0]
  throws(
    () => POST('/admin/sys/approval-flow/handle', { id: f.id, result: '驳回', operatorId: 1 }),
    '驳回须填意见',
    '意见'
  )
  handleFlow(f.id, '驳回')
  const d = detail(id)
  eq(d.name, '探针驳回合同', '驳回后名称不变')
  eq(d.status, '审批通过', '驳回后合同仍生效')
  eq(d.pendingAction ?? null, null, '驳回后清标记')
  eq(changeFlows(id)[0]?.status, '已退回', '派生流结束为已退回')
  eq(rules.contractEditMode(d), 'change', '驳回后可重新发起变更')
}

// ==================== 3a. 在途变更改挂到某客户名下时，该客户不可删 ====================
function checkDeleteTargetCustomer() {
  const c = POST('/admin/crm/customer/add', {
    name: '探针改挂目标客户',
    taxNumber: 'PROBE-TAX-MOVE',
    ownerId: 1,
    approverId: 3,
    approverName: '李四'
  })
  approveCustomerPending(call, c.id)
  const id = createEffective('探针改挂合同')
  applyChange(id, { customerId: c.id })
  const del = () => call('DELETE', `/admin/crm/customer/delete/${c.id}`)
  // 删除守卫文案已统一（引用范围扩到爬虫配置/拜访），见 src/mock/customer.ts deleteCustomerMock
  throws(del, '在途变更改挂进来时拦截删除', '存在关联业务记录')
  // 驳回后合同仍属原客户，目标客户不再被引用
  handleFlow(changeFlows(id)[0].id, '驳回')
  del()
  ok(
    !call('GET', '/admin/crm/customer/options').some((o: any) => o.id === c.id),
    '变更驳回后目标客户可删除'
  )
}

// ==================== 3c. 甲方经营单元须属于合同客户 ====================
const unitsOf = (customerId: number) => {
  const flat = (ns: any[]): any[] => ns.flatMap((n) => [n, ...flat(n.children || [])])
  return flat(
    call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId } }) || []
  )
}
function checkUnitOwnership() {
  // 存量：每份挂了单元的合同，单元都属于合同客户（否则新校验会让这些合同改客户/单元时误报）
  const all = call('GET', '/admin/crm/contract/list', { params: { page: 1, pageSize: 9999 } }).list
  const withUnit = all.filter((c: any) => c.businessUnitId != null)
  ok(withUnit.length >= 5, `存量｜挂单元的合同样本数（实际 ${withUnit.length}）`)
  const bad = withUnit.filter(
    (c: any) => !unitsOf(c.customerId).some((u: any) => u.id === c.businessUnitId)
  )
  eq(bad.length, 0, `存量｜单元归属不一致的合同（${bad.map((c: any) => c.id).join(',')}）`)

  // 取一对「客户 A 的单元」与「另一客户 B」
  const sample = withUnit[0]
  const foreign = withUnit.find((c: any) => c.customerId !== sample.customerId)
  if (!sample || !foreign) return
  const base = {
    contractType: '单项合同',
    name: '探针单元归属',
    renewFlag: '新签',
    amount: 1000,
    renewMode: '无',
    effectiveDate: '2026-01-01',
    expiryDate: '2026-12-31',
    deliveryCategory: '支撑型/自营型',
    terms: '服务内容：探针'
  }
  throws(
    () =>
      POST('/admin/crm/contract/add', {
        ...base,
        customerId: foreign.customerId,
        businessUnitId: sample.businessUnitId
      }),
    '新增｜单元不属于客户时拒绝',
    '不属于所选客户'
  )
  const okRes = POST('/admin/crm/contract/add', {
    ...base,
    customerId: sample.customerId,
    businessUnitId: sample.businessUnitId
  })
  ok(!!(okRes?.id ?? okRes), '新增｜单元属于客户时通过')

  // 变更：只改客户、不换单元 → 旧单元不属于新客户，提交即拒
  const id = createEffective('探针单元变更')
  applyChange(id, { customerId: sample.customerId, businessUnitId: sample.businessUnitId })
  // 变更流三节点（部门经理>法务>总经理）逐个通过才回放
  const fid = changeFlows(id)[0].id
  for (let i = 0; i < 3; i++) handleFlow(fid, '通过')
  eq(detail(id).businessUnitId, sample.businessUnitId, '变更｜同客户单元可改挂')
  throws(
    () => applyChange(id, { customerId: foreign.customerId }),
    '变更｜换客户不换单元时拒绝',
    '不属于所选客户'
  )
  // 只改其他字段不受影响
  applyChange(id, { remark: '探针只改备注' })
  ok(
    changeFlows(id).some((f: any) => f.status === '审批中'),
    '变更｜只改备注不被单元校验拦'
  )
}

// ==================== 3b. 走真实表单往返（toFormModel → toPayload）判改动 ====================
/** 模拟详情编辑态：实体 → 表单模型 → 提交负载；deliveryInfo 模拟表单挂载补默认值/换键序 */
function formPayload(d: any, patch: Record<string, unknown> = {}) {
  const m = { ...model.toFormModel(d, d.ownerName), ...patch }
  const di = { ...(d.deliveryInfo || {}) }
  const reordered = Object.fromEntries(Object.entries(di).reverse())
  // 表单挂载会补出存库里没有的空键
  return model.toPayload(
    m,
    {
      customerName: d.customerName,
      signSubjectName: d.signSubjectName,
      ownerId: d.ownerId,
      ownerName: d.ownerName
    },
    { ...reordered, probeEmptyKey: '' }
  )
}
function checkFormRoundTrip() {
  // 取一份带交付信息的已生效种子
  const list = call('GET', '/admin/crm/contract/list', { params: { page: 1, pageSize: 999 } }).list
  const seed = list.find(
    (c: any) =>
      rules.contractEditMode(c) === 'change' &&
      c.deliveryInfo &&
      Object.keys(c.deliveryInfo).length > 0
  )
  ok(!!seed, '找到有交付信息的已生效种子')
  if (!seed) return
  const d = detail(seed.id)
  throws(
    () => POST(`/admin/crm/contract/apply-change/${seed.id}`, formPayload(d)),
    '表单原样往返判为未修改',
    '未修改'
  )
  POST(`/admin/crm/contract/apply-change/${seed.id}`, formPayload(d, { remark: '探针只改备注' }))
  const f = changeFlows(seed.id).find((x: any) => x.status === '审批中')
  const fields = (f?.changes || []).map((c: any) => c.field)
  eq(fields.join(','), 'remark', '只改备注时明细只有备注')
  for (let i = 0; i < 3; i++) handleFlow(f.id, '通过')
  const after = detail(seed.id)
  eq(after.remark, '探针只改备注', '备注生效')
  eq(after.effectiveDate, d.effectiveDate, '开始日期未被改写')
  eq(JSON.stringify(after.deliveryInfo), JSON.stringify(d.deliveryInfo), '交付信息未被整份覆盖')

  // 签约日期已移出合同字段：实体不再带该键，表单模型与提交载荷也不再产出
  ok(!('signDate' in after), '合同实体不含签约日期')
  ok(!('signDate' in model.toFormModel(after, after.ownerName)), '表单模型不含签约日期')
  ok(!('signDate' in formPayload(after)), '提交载荷不含签约日期')

  // 只改未登记字段（附件）：明细不能为空
  POST(`/admin/crm/contract/apply-change/${seed.id}`, {
    ...formPayload(detail(seed.id)),
    attachments: [{ name: '探针附件.pdf', url: '/x.pdf' }]
  })
  const f2 = changeFlows(seed.id).find((x: any) => x.status === '审批中')
  const att = (f2?.changes || []).find((c: any) => c.field === 'attachments')
  eq(att?.label, '附件', '未登记字段兜底出明细行')
  eq(att?.after, '探针附件.pdf', '附件明细新值')
  handleFlow(f2.id, '驳回')
}

// ==================== 4. 草稿态仍直接保存，不走变更 ====================
function checkDraft() {
  const res = POST('/admin/crm/contract/add', {
    contractType: '单项合同',
    name: '探针草稿',
    renewFlag: '新签',
    customerId: 1,
    customerName: '探针客户',
    amount: 1000,
    renewMode: '无'
  })
  const id = typeof res === 'number' ? res : res?.id
  throws(() => applyChange(id, { name: 'z' }), '草稿不可走变更', '已生效')
  call('PUT', '/admin/crm/contract/update', { data: { ...detail(id), name: '探针草稿-改' } })
  eq(detail(id).name, '探针草稿-改', '草稿直接保存生效')
  eq(detail(id).status, '未提交', '草稿保存后仍未提交（手动提交）')
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  completeBase = await completeContractBase(call)
  rules = await import('@/config/contractRules')
  model = await import('@/views/contract/shared/contractFormModel')
  for (const [name, fn] of [
    ['编辑方式', checkEditMode],
    ['变更通过', checkPass],
    ['变更驳回', checkReject],
    ['改挂客户删除守卫', checkDeleteTargetCustomer],
    ['单元归属校验', checkUnitOwnership],
    ['表单往返', checkFormRoundTrip],
    ['草稿直接保存', checkDraft]
  ] as const) {
    try {
      fn()
    } catch (e: any) {
      failures.push(`[${name}段崩溃] ${e?.message || e}`)
    }
  }
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  const empty = asserted < 50
  if (empty) out(`[空跑警告] 断言数 ${asserted} < 50，本次结果不可采信`)
  if (failures.length) {
    out('失败明细：')
    failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  process.exit(failures.length || empty ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
