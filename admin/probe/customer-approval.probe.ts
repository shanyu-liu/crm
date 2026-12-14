// 客户审批探针：客户 / 关键人 / 经营单元 的新增与编辑审批闭环
//
// 为什么必须实跑：mock 全 @ts-nocheck，「下游可不可选」「待生效变更是否没写进原记录」
// 「审批流 Tab 能否看到」都是纯数据层行为，vue-tsc / eslint 零感知。
// 全部经注册表调端点，顺带验证路由注册与改路由（update 改走审批分流）本身。

import { boot } from './entry'
import { readFileSync } from 'node:fs'
import path from 'node:path'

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
function throws(fn: () => unknown, msgPart: string, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但正常返回`)
  } catch (e: any) {
    const msg = String(e?.message ?? e)
    if (msg.includes(msgPart)) passed++
    else failures.push(`${label}｜错误信息不含「${msgPart}」，实际：${msg}`)
  }
}

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

// 审批人取固定默认值，请求体里的审批人服务端不认；保留展开只为验证「带了也不写进记录」
const APPROVER = { approverId: 3, approverName: '李四' }
const flatten = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...flatten(n.children || [])])

const options = () => call('GET', '/admin/crm/customer/options') as any[]
const tree = (params?: any) => flatten(call('GET', '/admin/crm/customer/tree', { params }) as any[])
const detail = (id: number) => call('GET', `/admin/crm/customer/relations/${id}`).customer
const flows = (customerId: number) =>
  call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'customer', entityId: customerId }
  }) as any[]
// boot() 之后在 main 里 await import：mock 侧登录人切换与人员档案查名
let audit: any
let org: any
let snapshotMods: any
// B 批断言用：审批流筛选函数（页面同款）、客户审批 mock、审批状态口径、字段定义
let kpApproval: any
let approvalMod: any
let approvalApi: any
let defsMod: any
/**
 * 以人员 personId 的身份处理审批单：服务端只认 mock 侧当前登录人、不认请求体里的 operatorId，
 * 故先切换登录人，处理完切回超管。extra 用于防回退断言在请求体里夹带伪造字段
 */
function handle(id: number, result: string, personId: number, comment = '', extra: any = {}) {
  const name = org.getUserNameByIdMock(personId)
  if (!name) throw new Error(`探针前提不成立：人员档案无编号 ${personId}`)
  audit.setAuditOperator(name, personId)
  try {
    return call('POST', '/admin/sys/approval-flow/handle', {
      data: { id, result, comment, ...extra }
    })
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }
}
/** 取某客户名下指定类别、审批中的那张单 */
const pendingFlow = (customerId: number, category: string) =>
  flows(customerId).find((f) => f.category === category && f.status === '审批中')
// ==================== 1. 客户新增 → 驳回 → 修改重提 → 通过 ====================

function probeCustomerCreate() {
  // 负责人设为王五（id 4）：王五能访问这张单的数据，才测得到「非审批人」守卫而非被数据范围先拦下
  const base = {
    name: '探针审批客户',
    shortName: '探针审批',
    taxNumber: 'PROBE-TAX-001',
    ownerId: 4,
    ownerName: '王五'
  }
  // 请求体带审批人（超管）也不认，只取节点默认值（main 里已换成李四）
  const created = call('POST', '/admin/crm/customer/add', {
    data: { ...base, approverId: 1, approverName: '超级管理员' }
  })
  const id = created.id
  eq(created.approvalStatus, '审批中', '客户新增｜入库即审批中')
  ok(!('approverId' in detail(id)), '客户新增｜审批人键未写进客户记录')
  ok(!options().some((o) => o.id === id), '客户新增｜审批中不进下拉选项')
  ok(!tree().some((c) => c.id === id), '客户新增｜审批中不进默认客户树')
  ok(
    tree({ includePending: true }).some((c) => c.id === id),
    '客户新增｜includePending 树可见'
  )
  const listed = call('GET', '/admin/crm/customer/list', { params: { name: base.name } }).list
  eq(listed[0]?.approvalStatus, '审批中', '客户新增｜客户列表可见且带审批中')

  const f1 = pendingFlow(id, '客户新增')
  ok(!!f1, '客户新增｜审批流程派生出「客户新增」单')
  if (!f1) return
  eq(f1.handleable, true, '客户新增｜审批中可处理')
  eq(f1.approverId, 3, '客户新增｜审批人 id 透传')
  eq(f1.nodes?.[1]?.approver, '李四', '客户新增｜审批节点显示审批人')
  throws(() => handle(f1.id, '通过', 4), '指定审批人', '客户新增｜以非审批人王五登录处理被拒')
  // 防回退：登录人是王五，请求体伪造 operatorId=1（超管）/ =3（审批人李四）都不能获得处理权
  throws(
    () => handle(f1.id, '通过', 4, '', { operatorId: 1 }),
    '指定审批人',
    '防回退｜王五请求体传 operatorId=1 不能冒充超管代审'
  )
  throws(
    () => handle(f1.id, '通过', 4, '', { operatorId: 3 }),
    '指定审批人',
    '防回退｜王五请求体传 operatorId=3 不能替审批人处理'
  )
  eq(pendingFlow(id, '客户新增')?.id, f1.id, '防回退｜伪造 operatorId 被拒后该单仍审批中')
  throws(() => handle(f1.id, '驳回', 3), '审批意见', '客户新增｜驳回必填意见')
  handle(f1.id, '驳回', 3, '税号待核实')
  eq(detail(id).approvalStatus, '已驳回', '客户新增｜驳回后记录为已驳回')
  ok(!options().some((o) => o.id === id), '客户新增｜驳回后仍不可选')
  throws(() => handle(f1.id, '通过', 3), '已处理', '客户新增｜已处理单不能重复处理')
  const done = flows(id).find((f) => f.id === f1.id)
  eq(done?.status, '已退回', '客户新增｜驳回映射为审批流「已退回」')
  eq(done?.nodes?.[1]?.comment, '税号待核实', '客户新增｜驳回意见落到节点')

  // 驳回后修改重提：写入修改并重新发起新增审批
  const r = call('PUT', '/admin/crm/customer/update', {
    data: { id, taxNumber: 'PROBE-TAX-002', ...APPROVER }
  })
  eq(r.pending, true, '客户重提｜返回 pending')
  eq(detail(id).taxNumber, 'PROBE-TAX-002', '客户重提｜修改已写入（新增未生效故直接改）')
  eq(detail(id).approvalStatus, '审批中', '客户重提｜重回审批中')
  const f2 = pendingFlow(id, '客户新增')
  ok(!!f2 && f2.id !== f1.id, '客户重提｜生成新一轮新增单')
  eq(flows(id).filter((f) => f.category === '客户新增').length, 2, '客户重提｜两轮新增单都保留')
  throws(
    () => call('PUT', '/admin/crm/customer/update', { data: { id, remark: 'x', ...APPROVER } }),
    '新增审批中',
    '客户重提｜审批中禁止再改'
  )
  if (f2) handle(f2.id, '通过', 1)
  eq(detail(id).approvalStatus, '审批通过', '客户新增｜超级管理员可代审通过')
  ok(
    options().some((o) => o.id === id),
    '客户新增｜通过后进下拉选项'
  )
  ok(
    tree().some((c) => c.id === id),
    '客户新增｜通过后进默认客户树'
  )
  return id
}
// ==================== 2. 客户编辑：待生效变更 ====================

function probeCustomerUpdate(id: number) {
  const before = detail(id)
  // 原样提交（含读取派生字段）不算改动，不生成申请
  const same = call('PUT', '/admin/crm/customer/update', { data: { ...before, ...APPROVER } })
  eq(same.pending, false, '客户变更｜无改动不生成申请')
  const other = options().find((o) => o.id !== id)
  const otherTax = detail(other.id).taxNumber
  throws(
    () =>
      call('PUT', '/admin/crm/customer/update', { data: { id, taxNumber: otherTax, ...APPROVER } }),
    '税号已存在',
    '客户变更｜提交即校验税号唯一（不等到审批通过）'
  )
  const r = call('PUT', '/admin/crm/customer/update', {
    data: { id, remark: '探针备注', parentId: other.id, ...APPROVER }
  })
  eq(r.pending, true, '客户变更｜返回 pending')
  eq(detail(id).remark, before.remark, '客户变更｜审批前原记录不变')
  eq(detail(id).pendingChange, true, '客户变更｜详情带 pendingChange')
  ok(
    options().some((o) => o.id === id),
    '客户变更｜审批中原数据仍可选'
  )
  throws(
    () => call('PUT', '/admin/crm/customer/update', { data: { id, remark: 'y', ...APPROVER } }),
    '变更审批中',
    '客户变更｜在途变更禁止再改'
  )
  const f = pendingFlow(id, '客户变更')
  ok(!!f, '客户变更｜派生「客户变更」单')
  if (!f) return
  const labels = (f.changes || []).map((c: any) => c.label)
  ok(labels.includes('备注'), `客户变更｜变更明细含备注（实际：${labels.join('、')}）`)
  ok(labels.includes('上级客户'), '客户变更｜变更明细含派生的上级客户')
  handle(f.id, '通过', 3)
  eq(detail(id).remark, '探针备注', '客户变更｜通过后写入')
  eq(detail(id).parentId, other.id, '客户变更｜通过后上级写入')
  eq(detail(id).pendingChange, false, '客户变更｜通过后无在途变更')

  // 驳回丢弃
  call('PUT', '/admin/crm/customer/update', { data: { id, remark: '会被驳回', ...APPROVER } })
  handle(pendingFlow(id, '客户变更').id, '驳回', 3, '不同意')
  eq(detail(id).remark, '探针备注', '客户变更｜驳回后改动丢弃')

  // 整行回传（含 parentCode 等派生列）：只改备注时明细只有备注一行
  const row = detail(id)
  call('PUT', '/admin/crm/customer/update', { data: { ...row, remark: '整行回传', ...APPROVER } })
  const whole = pendingFlow(id, '客户变更')
  eq((whole?.changes || []).length, 1, '客户变更｜整行回传只比出实际改动的一行')
  handle(whole.id, '通过', 3)
  eq(detail(id).remark, '整行回传', '客户变更｜整行回传通过后写入改动键')

  // 非国企联动：类别改国企时变更明细与真实写入同口径（非国企字段显示为空而非旧值）
  call('PUT', '/admin/crm/customer/update', {
    data: { id, category: '民营', establishDate: '2001-01-01', ...APPROVER }
  })
  handle(pendingFlow(id, '客户变更').id, '通过', 3)
  call('PUT', '/admin/crm/customer/update', { data: { id, category: '国企', ...APPROVER } })
  const soe = pendingFlow(id, '客户变更')
  const est = (soe?.changes || []).find((c: any) => c.field === 'establishDate')
  ok(!est || est.after === '空', `客户变更｜改国企明细不显示将被清空字段的旧值（${est?.after}）`)
  handle(soe.id, '通过', 3)
  eq(detail(id).establishDate || '', '', '客户变更｜改国企后非国企字段已清空')

  // set-parent 不走审批但受守卫：在途变更时拒绝、未通过客户不能当上级
  call('PUT', '/admin/crm/customer/update', { data: { id, remark: '在途', ...APPROVER } })
  throws(
    () => call('PUT', '/admin/crm/customer/set-parent', { data: { id, parentId: null } }),
    '审批中',
    'set-parent｜在途变更时拒绝'
  )
  handle(pendingFlow(id, '客户变更').id, '驳回', 3, '探针')
  const fresh = call('POST', '/admin/crm/customer/add', {
    data: { name: '探针未通过上级', taxNumber: 'PROBE-TAX-PARENT', ownerId: 1, ...APPROVER }
  })
  throws(
    () => call('PUT', '/admin/crm/customer/set-parent', { data: { id, parentId: fresh.id } }),
    '尚未审批通过',
    'set-parent｜未通过客户不能当上级'
  )
  throws(
    () =>
      call('PUT', '/admin/crm/customer/update', { data: { id, parentId: fresh.id, ...APPROVER } }),
    '尚未审批通过',
    '客户变更｜未通过客户不能当上级'
  )
  handle(pendingFlow(fresh.id, '客户新增').id, '驳回', 3, '探针')
  // 驳回后不改字段也能重提
  const re = call('PUT', '/admin/crm/customer/update', { data: { id: fresh.id, ...APPROVER } })
  eq(re.pending, true, '客户重提｜驳回后不改字段也可重提')
  eq(detail(fresh.id).approvalStatus, '审批中', '客户重提｜不改字段重提后回到审批中')
}
// ==================== 3. 关键人：新增 / 状态直改 / 变更 / 删除守卫 ====================

function probeKeyPerson(customerId: number) {
  const list = () =>
    call('GET', '/admin/crm/customer/key-person/list', { params: { customerId } }) as any[]
  const kp = call('POST', '/admin/crm/customer/key-person/add', {
    data: { customerId, name: '探针关键人', phone: '13900000000', ...APPROVER }
  })
  eq(list().find((p) => p.id === kp.id)?.approvalStatus, '审批中', '关键人新增｜列表可见带审批中')
  throws(
    () => call('DELETE', `/admin/crm/customer/key-person/delete/${kp.id}`),
    '审批中',
    '关键人删除｜审批中禁止删除'
  )
  handle(pendingFlow(customerId, '关键人新增').id, '通过', 3)
  eq(list().find((p) => p.id === kp.id)?.approvalStatus, '审批通过', '关键人新增｜通过')

  // 整行回传（含 deliveryProjectCount 等派生列）只改状态：直接生效，不走审批
  const row = list().find((p) => p.id === kp.id)
  const r1 = call('PUT', '/admin/crm/customer/key-person/update', { data: { ...row, status: 0 } })
  eq(r1.pending, false, '关键人状态｜仅切换状态直接生效')
  eq(list().find((p) => p.id === kp.id)?.status, 0, '关键人状态｜已停用')

  const r2 = call('PUT', '/admin/crm/customer/key-person/update', {
    data: { ...row, phone: '13911111111', ...APPROVER }
  })
  eq(r2.pending, true, '关键人变更｜改电话走审批')
  eq(list().find((p) => p.id === kp.id)?.phone, '13900000000', '关键人变更｜审批前不变')
  eq(list().find((p) => p.id === kp.id)?.pendingChange, true, '关键人变更｜列表带 pendingChange')
  const f = pendingFlow(customerId, '关键人变更')
  ok(
    (f?.changes || []).some((c: any) => c.label === '联系电话'),
    '关键人变更｜明细含联系电话'
  )
  handle(f.id, '通过', 3)
  eq(list().find((p) => p.id === kp.id)?.phone, '13911111111', '关键人变更｜通过后写入')
  call('DELETE', `/admin/crm/customer/key-person/delete/${kp.id}`)
  ok(!list().some((p) => p.id === kp.id), '关键人删除｜审批完成后可删')
}

// ==================== 4. 经营单元：新增 / 下游过滤 / 变更 ====================

function probeBusinessUnit(customerId: number) {
  const unitTree = (params: any = {}) =>
    flatten(
      call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId, ...params } })
    )
  const parent = call('POST', '/admin/crm/customer/business-unit/add', {
    data: { customerId, name: '探针分公司', unitType: '分公司', ...APPROVER }
  })
  ok(
    unitTree().some((u) => u.id === parent.id),
    '经营单元新增｜单元 Tab 可见'
  )
  ok(
    !unitTree({ approvedOnly: true }).some((u) => u.id === parent.id),
    '经营单元新增｜下游候选不可选'
  )
  handle(pendingFlow(customerId, '经营单元新增').id, '通过', 3)
  ok(
    unitTree({ approvedOnly: true }).some((u) => u.id === parent.id),
    '经营单元新增｜通过后可选'
  )

  const child = call('POST', '/admin/crm/customer/business-unit/add', {
    data: { customerId, name: '探针科室', unitType: '科室', ...APPROVER }
  })
  handle(pendingFlow(customerId, '经营单元新增').id, '通过', 3)
  const row = unitTree().find((u) => u.id === child.id)
  throws(
    () =>
      call('PUT', '/admin/crm/customer/business-unit/update', {
        data: { ...row, parentId: child.id, ...APPROVER }
      }),
    '自身',
    '经营单元变更｜提交即拦截自环'
  )
  const r = call('PUT', '/admin/crm/customer/business-unit/update', {
    data: { ...row, parentId: parent.id, ...APPROVER }
  })
  eq(r.pending, true, '经营单元变更｜改上级走审批')
  eq(unitTree().find((u) => u.id === child.id)?.parentId ?? null, null, '经营单元变更｜审批前不变')
  const f = pendingFlow(customerId, '经营单元变更')
  const ch = (f?.changes || []).find((c: any) => c.label === '上级单元')
  eq(ch?.after, '探针分公司', '经营单元变更｜明细上级单元显示名称而非 id')
  handle(f.id, '通过', 3)
  eq(unitTree().find((u) => u.id === child.id)?.parentId, parent.id, '经营单元变更｜通过后写入')
}
// ==================== 4b. 变更审批申请内容读提交时快照（FIX-9 1-2） ====================

/** 审批中心详情里的申请内容（超管查看） */
const centerForm = (sourceType: string, sourceId: number) =>
  (
    call('GET', '/admin/crm/approval-center/detail', {
      params: { sourceType, sourceId, operatorId: 1 }
    }) as any
  ).form?.entity
/** 申请单 id：审批流实例 id 减号段基数 */
const reqIdOf = (flow: any) => flow.id - 800000

function probeContentSnapshot(customerId: number) {
  const customerMod = snapshotMods.customer
  // 客户：提交变更后原记录被别处改（直调写入函数绕过审批），申请内容仍是提交时的值
  const shortBefore = detail(customerId).shortName
  call('PUT', '/admin/crm/customer/update', {
    data: { id: customerId, remark: '快照备注', ...APPROVER }
  })
  const fc = pendingFlow(customerId, '客户变更')
  ok(!!fc, '快照｜客户变更单已生成')
  if (!fc) return
  customerMod.updateCustomerMock(customerId, { shortName: '别处改的简称' })
  const ce = centerForm('customer', reqIdOf(fc))
  eq(ce?.remark, '快照备注', '快照｜客户变更申请内容含拟改备注')
  eq(ce?.shortName, shortBefore, '快照｜客户原记录被别处改后申请内容不变')
  handle(fc.id, '驳回', 3, '探针')

  // 关键人
  const kpList = () =>
    call('GET', '/admin/crm/customer/key-person/list', { params: { customerId } }) as any[]
  const kp = call('POST', '/admin/crm/customer/key-person/add', {
    data: { customerId, name: '快照关键人', phone: '13900000001', ...APPROVER }
  })
  handle(pendingFlow(customerId, '关键人新增').id, '通过', 3)
  const kpRow = kpList().find((p) => p.id === kp.id)
  call('PUT', '/admin/crm/customer/key-person/update', {
    data: { ...kpRow, phone: '13922222222', ...APPROVER }
  })
  const fk = pendingFlow(customerId, '关键人变更')
  snapshotMods.keyPerson.updateKeyPersonMock(kp.id, { name: '别处改的姓名' })
  const ke = centerForm('keyPerson', reqIdOf(fk))
  eq(ke?.phone, '13922222222', '快照｜关键人变更申请内容含拟改电话')
  eq(ke?.name, '快照关键人', '快照｜关键人原记录被别处改后申请内容不变')
  handle(fk.id, '驳回', 3, '探针')

  // 经营单元
  const unit = call('POST', '/admin/crm/customer/business-unit/add', {
    data: { customerId, name: '快照单元', unitType: '分公司', ...APPROVER }
  })
  handle(pendingFlow(customerId, '经营单元新增').id, '通过', 3)
  call('PUT', '/admin/crm/customer/business-unit/update', {
    data: { id: unit.id, customerId, name: '快照单元改名', unitType: '分公司', ...APPROVER }
  })
  const fu = pendingFlow(customerId, '经营单元变更')
  snapshotMods.businessUnit.updateBusinessUnitMock(unit.id, {
    name: '快照单元',
    unitType: '科室'
  })
  const ue = centerForm('businessUnit', reqIdOf(fu))
  eq(ue?.name, '快照单元改名', '快照｜经营单元变更申请内容含拟改名称')
  eq(ue?.unitType, '分公司', '快照｜经营单元原记录被别处改后申请内容不变')
  handle(fu.id, '驳回', 3, '探针')
}

// ==================== 5. 删除客户作废在途申请 + 存量与其他实体不受影响 ====================

function probeDeleteAndBaseline() {
  // 存量客户无 approvalStatus，必须视为已通过：否则全系统下拉一夜清空
  const optCount = options().length
  ok(optCount >= 40, `存量｜下拉选项数（实际 ${optCount}，需≥40）`)
  ok(
    tree().every((c) => c.approvalStatus === '审批通过'),
    '存量｜默认树全部为审批通过'
  )

  const c = call('POST', '/admin/crm/customer/add', {
    data: { name: '探针待删客户', taxNumber: 'PROBE-TAX-DEL', ownerId: 1, ...APPROVER }
  })
  call('POST', '/admin/crm/customer/key-person/add', {
    data: { customerId: c.id, name: '待删关键人', ...APPROVER }
  })
  eq(flows(c.id).filter((f) => f.status === '审批中').length, 2, '删除｜删除前两张在途单')
  // 名下有审批中的申请一律拦截删除：报出全部在途类别，且不落任何副作用
  const del = () => call('DELETE', `/admin/crm/customer/delete/${c.id}`)
  throws(del, '审批中的客户/关键人申请', '删除｜客户与关键人都在途时拦截')
  ok(!!detail(c.id), '删除｜被拦截时客户仍在')
  eq(flows(c.id).filter((f) => f.status === '审批中').length, 2, '删除｜被拦截时在途单原样保留')
  // 只剩关键人在途也要拦：守卫按客户名下全部申请判定，不只看客户自身
  handle(pendingFlow(c.id, '客户新增').id, '通过', 3)
  throws(del, '审批中的关键人申请', '删除｜仅关键人在途仍拦截')
  handle(pendingFlow(c.id, '关键人新增').id, '通过', 3)
  // 审批全部完成后可删；关键人本身不是客户引用，不应再挡删除
  del()
  ok(!tree({ includePending: true }).some((x) => x.id === c.id), '删除｜审批完成后可删除')
  ok(
    flows(c.id).every((f) => f.status !== '审批中'),
    '删除｜删除后无残留审批中单据'
  )

  // C 批：没有发起入口的演示审批类别已从种子去掉，客户审批流只剩申请单派生的类别
  const DEMO_CATS = ['等级调整', '信用额度']
  const allFlows = [1, 2, 3, 4, 5].flatMap((cid) => flows(cid))
  ok(
    !allFlows.some((f) => DEMO_CATS.includes(f.category) || /等级调整|信用额度/.test(f.flowName)),
    'C批｜客户审批流程无演示类别（等级调整/信用额度）'
  )
}

// ==================== 6. 客户档案修复 B 批：关键人 / 经营单元 ====================

/** 读组件源码做静态断言（只读隐藏按钮、计数口径是模板/组件层行为，端点测不到） */
function readSrc(rel: string) {
  return readFileSync(path.resolve(process.cwd(), 'src', rel), 'utf8')
}

/** 取 #actions 插槽内某个按钮的开标签（按按钮文字反查） */
function buttonTagOf(src: string, text: string) {
  const end = src.indexOf(`>${text}</ElButton`)
  const start = src.lastIndexOf('<ElButton', end)
  return end > 0 && start >= 0 ? src.slice(start, end) : ''
}

function probeKeyPersonFixB(customerId: number) {
  const kpTab = readSrc('views/customer/archive/components/KeyPersonTab.vue')
  // 按钮权限接入后，只读条件并入 canWrite（!props.readonly && 按钮权限），删除 / 变更按钮走 canDelete / canEdit
  ok(
    /const canWrite = \(action: string\) => !props\.readonly && /.test(kpTab),
    'B1｜关键人写操作判断含只读条件'
  )
  ok(
    /const canDelete = computed\(\(\) => canWrite\(/.test(kpTab) &&
      /v-if="canDelete"/.test(buttonTagOf(kpTab, '删除')),
    'B1｜只读模式关键人删除按钮隐藏'
  )
  ok(
    /const canEdit = computed\(\(\) => canWrite\(/.test(kpTab) &&
      /v-if="canEdit"/.test(buttonTagOf(kpTab, '变更')),
    'B1｜只读模式关键人变更按钮隐藏'
  )

  // 重名关键人：审批记录按编号互不串
  const list = () =>
    call('GET', '/admin/crm/customer/key-person/list', { params: { customerId } }) as any[]
  const add = (phone: string) =>
    call('POST', '/admin/crm/customer/key-person/add', {
      data: { customerId, name: '探针重名人', phone, ...APPROVER }
    })
  const a = add('13900000011')
  handle(pendingFlow(customerId, '关键人新增').id, '通过', 3)
  const b = add('13900000012')
  handle(pendingFlow(customerId, '关键人新增').id, '通过', 3)
  const kpFlows = (id: number) => kpApproval.getKeyPersonApprovalFlows(flows(customerId), id)
  eq(kpFlows(a.id).length, 1, 'B2｜重名关键人甲只看到自己的新增审批单')
  eq(kpFlows(b.id).length, 1, 'B2｜重名关键人乙只看到自己的新增审批单')
  ok(kpFlows(a.id)[0]?.id !== kpFlows(b.id)[0]?.id, 'B2｜重名关键人审批单互不串')
  ok(
    flows(customerId).every((f) => f.targetId != null),
    'B2｜客户名下审批单都带标的编号'
  )

  // 改名后旧审批单仍可见
  const rowA = list().find((p) => p.id === a.id)
  call('PUT', '/admin/crm/customer/key-person/update', {
    data: { ...rowA, name: '探针改名人', ...APPROVER }
  })
  handle(pendingFlow(customerId, '关键人变更').id, '通过', 3)
  eq(list().find((p) => p.id === a.id)?.name, '探针改名人', 'B2｜改名审批通过已写入')
  const afterRename = kpFlows(a.id)
  eq(afterRename.length, 2, 'B2｜改名后新增单与变更单都归属本人')
  ok(
    afterRename.some((f) => f.category === '关键人新增' && f.subject === '探针重名人'),
    'B2｜改名前提交的新增审批单仍可见'
  )
  eq(kpFlows(b.id).length, 1, 'B2｜改名单不串到同名另一人')

  // 存量缺编号单的回填：同客户下姓名唯一才回填，重名不回填
  const resolve = approvalMod.resolveLegacyTargetId
  const c = add('13900000013')
  handle(pendingFlow(customerId, '关键人新增').id, '通过', 3)
  eq(resolve('customerKeyPerson', customerId, '探针重名人'), null, 'B2｜存量回填｜重名不回填')
  call('DELETE', `/admin/crm/customer/key-person/delete/${c.id}`)
  eq(resolve('customerKeyPerson', customerId, '探针重名人'), b.id, 'B2｜存量回填｜姓名唯一回填')
  eq(resolve('customerKeyPerson', customerId, '不存在的人'), null, 'B2｜存量回填｜查无不回填')

  // 分区标题取总数：组件按不带筛选的口径上报，端点总数与筛选结果不同
  ok(
    /getKeyPersonList\(\{ customerId: props\.customerId \}\)/.test(kpTab) &&
      !/list\.value\.length,\s*\(count\) => emit\('count-change'/.test(kpTab),
    'B6｜关键人分区标题按总数上报，不取筛选后列表长度'
  )
  const total = list().length
  const filtered = (
    call('GET', '/admin/crm/customer/key-person/list', {
      params: { customerId, name: '探针改名' }
    }) as any[]
  ).length
  ok(total > filtered && filtered >= 1, `B6｜总数 ${total} 与筛选结果 ${filtered} 可区分`)
  const buTab = readSrc('views/customer/archive/components/BusinessUnitTab.vue')
  ok(
    /getBusinessUnitTree\(\{ customerId: props\.customerId \}\)/.test(buTab),
    'B6｜经营单元分区标题同为总数口径'
  )
}

function probeBusinessUnitFixB(customerId: number) {
  const unitTree = () =>
    flatten(call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId } }))
  const unitDetail = (id: number) =>
    call('GET', `/admin/crm/customer/business-unit/detail/${id}`, { params: {} })
  // 电话格式：与关键人同一规则，页面字段定义与服务端都校验
  const defs = defsMod.mockDictDefinitions as any[]
  const kpRule = defs.find((d) => d.id === 146)?.validation?.regexCustom
  const buRule = defs.find((d) => d.id === 1217)?.validation?.regexCustom
  ok(!!kpRule && kpRule === buRule, 'B5｜经营单元联系电话页面校验规则与关键人一致')
  throws(
    () =>
      call('POST', '/admin/crm/customer/business-unit/add', {
        data: {
          customerId,
          name: '探针坏电话',
          unitType: '部门',
          managerPhone: '12345',
          ...APPROVER
        }
      }),
    '联系电话格式不正确',
    'B5｜新增经营单元非法电话被拒'
  )
  ok(!unitTree().some((u) => u.name === '探针坏电话'), 'B5｜非法电话被拒后不入库')
  const unit = call('POST', '/admin/crm/customer/business-unit/add', {
    data: {
      customerId,
      name: '探针B单元',
      unitType: '部门',
      managerPhone: '025-88123400',
      ...APPROVER
    }
  })
  handle(pendingFlow(customerId, '经营单元新增').id, '通过', 3)
  const row = unitTree().find((u) => u.id === unit.id)
  throws(
    () =>
      call('PUT', '/admin/crm/customer/business-unit/update', {
        data: { ...row, managerPhone: '8888', ...APPROVER }
      }),
    '联系电话格式不正确',
    'B5｜变更经营单元非法电话被拒'
  )
  const seedBad = (unitTree() as any[]).concat(
    flatten(call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId: 1 } }))
  )
  ok(
    seedBad.every((u) => !u.managerPhone || new RegExp(buRule).test(u.managerPhone)),
    'B5｜存量单元电话均满足新规则'
  )

  // 在途变更显示「变更审批中」：列表与详情同口径
  const r = call('PUT', '/admin/crm/customer/business-unit/update', {
    data: { ...row, managerPhone: '13900000099', ...APPROVER }
  })
  eq(r.pending, true, 'B4｜合法电话变更转审批')
  const label = approvalApi.customerApprovalLabel
  eq(label(unitTree().find((u) => u.id === unit.id)), '变更审批中', 'B4｜列表审批状态为变更审批中')
  eq(label(unitDetail(unit.id).unit), '变更审批中', 'B4｜详情审批状态为变更审批中')
  ok(approvalApi.isApprovalLocked(unitDetail(unit.id).unit), 'B4｜在途变更编辑删除仍锁定')
  const buDetail = readSrc('views/customer/archive/components/BusinessUnitDetailDialog.vue')
  ok(/<ApprovalStatusTag :record="detail\.unit"/.test(buDetail), 'B4｜详情页渲染审批状态')

  // 经营单元详情能看到本单元审批单（挂在客户名下，按单元编号筛）
  const d = unitDetail(unit.id).unit
  eq(d.customerId, customerId, 'B3｜详情带所属客户编号供取审批流')
  const unitFlows = kpApproval.getBusinessUnitApprovalFlows(flows(d.customerId), d.id)
  eq(unitFlows.length, 2, 'B3｜经营单元详情可见本单元新增与变更两张审批单')
  ok(
    unitFlows.every((f: any) => f.category.startsWith('经营单元')),
    'B3｜经营单元详情不混入其它对象的审批单'
  )
  ok(
    /entity-type="customer"/.test(buDetail) && /:flow-filter="filterUnitFlows"/.test(buDetail),
    'B3｜详情按所属客户取审批流并按单元筛选'
  )
  handle(pendingFlow(customerId, '经营单元变更').id, '驳回', 3, '探针')
}

// ==================== 7. 客户档案修复 C 批：客户经理必填 / 部门一致 / 税号 / 所在地 / 客户编码 ====================

/** C 批断言：服务端校验与列表查询口径，外加列表模板与源码零残留的静态核对 */
async function probeCustomerFixC() {
  const base = { shortName: '探针C', ...APPROVER }
  // 不填客户经理被拒（新增不再默认成超级管理员）
  throws(
    () =>
      call('POST', '/admin/crm/customer/add', {
        data: { name: '探针C无经理', taxNumber: 'PROBE-C-0', ...base }
      }),
    '请选择客户经理',
    'C批｜新增不填客户经理被拒'
  )
  const ownerDept = org.getUserDepartmentMock(4)
  const otherDeptId = ownerDept?.id === 1 ? 2 : 1
  throws(
    () =>
      call('POST', '/admin/crm/customer/add', {
        data: {
          name: '探针C错部门',
          taxNumber: 'PROBE-C-1',
          ownerId: 4,
          departmentId: otherDeptId,
          ...base
        }
      }),
    '所属部门须与客户经理所在部门一致',
    'C批｜新增所属部门与客户经理不一致被拒'
  )
  // 部门不传：服务端按客户经理档案带出，请求体里的姓名不被信任
  const created = call('POST', '/admin/crm/customer/add', {
    data: {
      name: '探针C正常',
      taxNumber: 'pRoBe-C-TaX-778899',
      ownerId: 4,
      ownerName: '伪造姓名',
      ...base
    }
  })
  const d = detail(created.id)
  eq(d.ownerName, org.getUserNameByIdMock(4), 'C批｜客户经理姓名按档案取')
  eq(d.departmentId, ownerDept?.id ?? null, 'C批｜所属部门取客户经理所在部门')
  // 编辑清空客户经理被拒（提交变更申请时即校验）：先让新增审批通过，否则被在途守卫先拦
  handle(pendingFlow(created.id, '客户新增').id, '通过', 3)
  throws(
    () =>
      call('PUT', '/admin/crm/customer/update', {
        data: { id: created.id, ownerId: null, ...APPROVER }
      }),
    '请选择客户经理',
    'C批｜编辑清空客户经理被拒'
  )
  // 审查 MEDIUM-1：客户经理不变时提交清空的部门，部门按档案重取，不会落成空值
  if (ownerDept?.id != null) {
    let res: any
    try {
      res = call('PUT', '/admin/crm/customer/update', {
        data: { id: created.id, ownerId: 4, departmentId: '', ...APPROVER }
      })
    } catch {
      res = { rejected: true }
    }
    const f1 = pendingFlow(created.id, '客户变更')
    if (f1) handle(f1.id, '通过', 3)
    ok(res?.rejected || res?.pending === false || !!f1, 'C批｜编辑清空所属部门被拦或视为无改动')
    eq(
      detail(created.id).departmentId,
      ownerDept.id,
      'C批｜编辑清空所属部门后部门仍取客户经理所在部门'
    )
  }
  // 审查 MEDIUM-2：客户经理不变时伪造的 ownerName/departmentName 不落库（按档案重取）
  call('PUT', '/admin/crm/customer/update', {
    data: {
      id: created.id,
      ownerId: 4,
      ownerName: '伪造姓名',
      departmentName: '伪造部门',
      remark: '探针C改备注',
      ...APPROVER
    }
  })
  const flowC = pendingFlow(created.id, '客户变更')
  if (flowC) handle(flowC.id, '通过', 3)
  const d2 = detail(created.id)
  eq(d2.ownerName, org.getUserNameByIdMock(4), 'C批｜编辑伪造客户经理姓名不落库')
  eq(d2.departmentName, ownerDept?.name ?? '', 'C批｜编辑伪造部门名称不落库')
  // 客户编码彻底去除：记录无 customerCode 键，客户编号 KH- 正常
  ok(!('customerCode' in d), 'C批｜新增客户记录无客户编码字段')
  ok(/^KH-/.test(String(d.code || '')), `C批｜客户编号 KH- 开头（实际 ${d.code}）`)
  const all = call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 100 } }).list
  ok(
    all.length > 0 && all.every((c: any) => !('customerCode' in c)),
    'C批｜列表记录均无客户编码字段'
  )
  ok(
    all.every((c: any) => /^KH-/.test(String(c.code || ''))),
    'C批｜列表客户编号均为 KH- 开头'
  )
  // 税号：去首尾空格、不区分大小写、包含匹配
  const byTax = (kw: string) =>
    call('GET', '/admin/crm/customer/list', { params: { taxNumber: kw, page: 1, pageSize: 100 } })
      .list
  ok(
    byTax('  c-tax-7788 ').some((c: any) => c.id === created.id),
    'C批｜税号部分匹配+忽略大小写+去空格命中'
  )
  eq(byTax('PROBE-C-TAX-000000').length, 0, 'C批｜税号不匹配时不命中')
  // 列表「客户所在地」候选列：模板走省/市拼接插槽，格式化与导出同一函数
  const regionMod: any = await import('@/views/customer/archive/components/customerRegion')
  eq(
    regionMod.formatCustomerRegion({ province: '浙江省', city: '杭州市' }),
    '浙江省 / 杭州市',
    'C批｜所在地格式为「省 / 市」'
  )
  const listSrc = readSrc('views/customer/archive/index.vue')
  ok(
    /#col:region="\{ row \}"[\s\S]{0,80}formatCustomerRegion\(/.test(listSrc),
    'C批｜列表所在地列走 formatCustomerRegion 插槽'
  )
  const exportSrc = readSrc('views/customer/archive/exportConfig.ts')
  ok(
    /region:[^\n]*formatCustomerRegion\(row\)/.test(exportSrc),
    'C批｜导出所在地与列表同一格式化函数'
  )
  // 客户编码零残留：客户档案相关源码不再出现客户编码文案与生成逻辑
  const files = [
    'mock/customer.ts',
    'api/customer.ts',
    'mock/auditFieldLabels.ts',
    'utils/pinyin.ts'
  ]
  const hits = files.filter((f) => /客户编码|genCustomerCode|该客户编码已存在/.test(readSrc(f)))
  eq(hits.join(','), '', 'C批｜客户编码生成/校验/文案零残留')
}

// ==================== 主流程 ====================

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  org = await import('@/mock/organization')
  // 审批人取固定默认值（超管）；换成李四以验证「只认节点审批人、非审批人被拒」
  const approverMock: any = await import('@/mock/approverConfig')
  const customerFlow = approverMock.mockApproverConfigs.find((c: any) => c.flowKey === 'customer')
  customerFlow.nodes[0].approverId = 3
  probeDeleteAndBaseline()
  const id = probeCustomerCreate()
  if (id) {
    probeCustomerUpdate(id)
    probeKeyPerson(id)
    probeBusinessUnit(id)
    snapshotMods = {
      customer: await import('@/mock/customer'),
      keyPerson: await import('@/mock/customerKeyPerson'),
      businessUnit: await import('@/mock/customerBusinessUnit')
    }
    probeContentSnapshot(id)
    kpApproval = await import('@/views/customer/archive/components/keyPersonApproval')
    approvalMod = await import('@/mock/customerApproval')
    approvalApi = await import('@/api/customerApproval')
    defsMod = await import('@/mock/dictionary')
    probeKeyPersonFixB(id)
    probeBusinessUnitFixB(id)
  }
  await probeCustomerFixC()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  // 防空跑：任一段提前 return 都会让断言数掉下去
  const MIN = 70
  if (asserted < MIN) out(`[空跑警告] 断言数 ${asserted} < ${MIN}，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length || asserted < MIN ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
