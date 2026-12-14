// 客户档案数据范围探针（用户 2026-12-08 确认，修复批 A）
//
// 被测口径：
//   1) 查看范围 = 主客户经理在本人数据范围内 / 本人是协同人员 / 本人属于协同部门（含下级）；
//      列表、详情、关联聚合（线索/商机/合同/招投标/上下级）、关键人、经营单元、审批流程同口径
//   2) 越权一律「无权访问该客户」；上下级客户分区里越权客户只给名称且 accessible=false
//   3) 协同身份不带删除权：「无权删除该客户」
//   4) 删除客户级联物理删除关键人，并逐条留删除日志
// 场景人员按组织档案现场挑选（认人只按人员档案编号），不写死编号；mock 全 @ts-nocheck，须实跑

import { boot, approveCustomerPending } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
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
function noThrow(fn: () => unknown, label: string) {
  asserted++
  try {
    fn()
    passed++
  } catch (e: any) {
    failures.push(`${label}｜意外抛错：${String(e?.message ?? e)}`)
  }
}

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
let audit: any
let org: any
let auditLogMod: any
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
/** 以 personId 身份执行 fn，结束切回超管 */
function as<T>(personId: number, fn: () => T): T {
  audit.setAuditOperator(org.getUserNameByIdMock(personId), personId)
  try {
    return fn()
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }
}
const listIds = (name: string) =>
  (
    (call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 100, name } }) as any)
      .list || []
  ).map((c: any) => Number(c.id)) as number[]
const relations = (id: number) => call('GET', `/admin/crm/customer/relations/${id}`) as any
/**
 * 现场挑场景人员：主客户经理 O、协同人员 U、协同部门 D 及其成员 M、无关人员 X。
 * U/M/X 都必须在职、非超管，且不是 O 的上级（否则按原口径就能看到，测不出协同路径）；
 * U、X 不在 D 部门树内，X 与 U/M 不同人
 */
function pickCast() {
  const users: any[] = org.getUserListMock({ page: 1, pageSize: 9999 }).list || []
  const active = users.filter((u) => Number(u.id) !== 1 && org.isUserActiveMock(u.id))
  const owner = active[0]
  if (!owner) throw new Error('探针前提不成立：没有可用的非超管在职人员')
  const O = Number(owner.id)
  const cands = active
    .map((u) => Number(u.id))
    .filter((id) => id !== O && !org.isUserSubordinateMock(id, O))
  const M = cands.find((id) => org.getUserDepartmentMock(id))
  const D = M == null ? null : org.getUserDepartmentMock(M).id
  const outside = cands.filter((id) => id !== M && !org.isUserInDepartmentTreeMock(id, D))
  const [U, X] = outside
  if (M == null || D == null || U == null || X == null) {
    throw new Error(`探针前提不成立：人员不足 O=${O} M=${M} D=${D} U=${U} X=${X}`)
  }
  return { O, U, D, M, X }
}

/** 以超管建客户并审批通过，返回客户 id */
function createApproved(data: any) {
  const created = call('POST', '/admin/crm/customer/add', { data })
  approveCustomerPending(call, created.id)
  return Number(created.id)
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  org = await import('@/mock/organization')
  auditLogMod = audit
  audit.setAuditOperator('超级管理员', 1)

  const { O, U, D, M, X } = pickCast()
  out(`场景人员：主客户经理#${O} 协同人员#${U} 协同部门#${D}(成员#${M}) 无关人员#${X}`)

  // 主客户：主客户经理 O，协同人员 U + 协同部门 D
  const NAME = '探针数据范围客户'
  const cid = createApproved({
    name: NAME,
    shortName: '探针范围',
    taxNumber: 'PROBE-SCOPE-001',
    ownerId: O,
    assignees: [
      { type: 'user', id: U },
      { type: 'dept', id: D }
    ]
  })
  // 下级客户：主客户经理 X，无协同归属——U/M 看主客户时它应只露名称
  const childId = createApproved({
    name: '探针数据范围下级客户',
    shortName: '探针范围下级',
    taxNumber: 'PROBE-SCOPE-002',
    ownerId: X,
    parentId: cid
  })
  // 两位关键人，审批通过后才能删客户
  const kpIds = ['探针范围关键人甲', '探针范围关键人乙'].map(
    (name, i) =>
      call('POST', '/admin/crm/customer/key-person/add', {
        data: { customerId: cid, name, phone: `1390000990${i}` }
      }).id
  )
  approveCustomerPending(call, cid)

  // ---------- 1. 协同人员 / 协同部门成员：列表可见、详情及各分区可打开 ----------
  for (const [who, pid] of [
    ['协同人员', U],
    ['协同部门成员', M]
  ] as const) {
    as(pid, () => {
      ok(listIds(NAME).includes(cid), `范围｜${who}在列表看到客户`)
      noThrow(() => call('GET', `/admin/crm/customer/detail/${cid}`), `范围｜${who}打开客户详情`)
      const rel = relations(cid)
      ok(Number(rel?.customer?.id) === cid, `范围｜${who}取得详情聚合`)
      noThrow(
        () => call('GET', '/admin/crm/customer/key-person/list', { params: { customerId: cid } }),
        `范围｜${who}打开关键人分区`
      )
      noThrow(
        () =>
          call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId: cid } }),
        `范围｜${who}打开经营单元分区`
      )
      noThrow(
        () =>
          call('GET', '/admin/sys/approval-flow/list', {
            params: { entityType: 'customer', entityId: cid }
          }),
        `范围｜${who}打开审批流程分区`
      )
      // 上下级客户分区：下级客户不在其范围内，只露名称且不可打开
      const sub = (rel?.subCustomers || []).find((s: any) => Number(s.id) === childId)
      ok(!!sub, `范围｜${who}上下级分区含下级客户`)
      ok(sub?.accessible === false, `范围｜${who}看越权下级客户 accessible=false`)
      ok(sub?.name === '探针数据范围下级客户', `范围｜${who}看越权下级客户仍显示名称`)
      ok(!sub?.code && !sub?.ownerName, `范围｜${who}看越权下级客户不露编号与客户经理`)
      throws(() => relations(childId), '无权访问该客户', `范围｜${who}打开越权下级客户详情被拒`)
      // 协同身份不带删除权
      throws(
        () => call('DELETE', `/admin/crm/customer/delete/${cid}`),
        '无权删除该客户',
        `删除｜${who}不能删除客户`
      )
    })
  }

  // ---------- 2. 无关人员：列表看不到，详情及各分区一律被拒 ----------
  as(X, () => {
    ok(!listIds(NAME).includes(cid), '范围｜无关人员列表看不到客户')
    throws(
      () => call('GET', `/admin/crm/customer/detail/${cid}`),
      '无权访问该客户',
      '范围｜无关人员打开客户详情被拒'
    )
    throws(() => relations(cid), '无权访问该客户', '范围｜无关人员取详情聚合被拒')
    throws(
      () => call('GET', '/admin/crm/customer/key-person/list', { params: { customerId: cid } }),
      '无权访问该客户',
      '范围｜无关人员打开关键人分区被拒'
    )
    throws(
      () => call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId: cid } }),
      '无权访问该客户',
      '范围｜无关人员打开经营单元分区被拒'
    )
    // 下级客户是 X 自己的：上下级分区里它的上级（主客户）越权，只露名称
    const parent = (relations(childId)?.parentCustomers || [])[0]
    ok(Number(parent?.id) === cid, '范围｜下级客户经理看到直接上级')
    ok(parent?.accessible === false, '范围｜下级客户经理看越权上级 accessible=false')
  })

  // ---------- 3. 主客户经理与超管：范围不变 ----------
  as(O, () => {
    ok(listIds(NAME).includes(cid), '范围｜主客户经理在列表看到客户')
    const sub = (relations(cid)?.subCustomers || []).find((s: any) => Number(s.id) === childId)
    ok(sub?.accessible === false, '范围｜主客户经理看非下属名下下级客户 accessible=false')
  })
  const superSub = (relations(cid)?.subCustomers || []).find((s: any) => Number(s.id) === childId)
  ok(superSub?.accessible === true, '范围｜超管看下级客户 accessible=true')
  ok(!!superSub?.code, '范围｜超管看下级客户带编号')
  ok(listIds(NAME).includes(cid), '范围｜超管在列表看到客户')

  // ---------- 4. 删除客户级联物理删除关键人并留日志 ----------
  ok(kpIds.length === 2, '删除｜前提：建出两位关键人')
  // 有下级客户时删除保护不变
  throws(
    () => call('DELETE', `/admin/crm/customer/delete/${cid}`),
    '存在下级客户',
    '删除｜有下级客户仍拦截'
  )
  ok(
    kpIds.every((id) => {
      try {
        call('GET', '/admin/crm/customer/key-person/delivery-projects', {
          params: { keyPersonId: id }
        })
        return true
      } catch {
        return false
      }
    }),
    '删除｜被拦截时关键人不受影响'
  )
  call('DELETE', `/admin/crm/customer/delete/${childId}`)
  noThrow(() => call('DELETE', `/admin/crm/customer/delete/${cid}`), '删除｜超管删除客户成功')
  for (const id of kpIds) {
    throws(
      () =>
        call('GET', '/admin/crm/customer/key-person/delivery-projects', {
          params: { keyPersonId: id }
        }),
      '关键人不存在',
      `删除｜客户删除后关键人#${id}不存在`
    )
    const logs: any[] = auditLogMod.getAuditLogsMock({
      entityType: 'customerKeyPerson',
      entityId: id
    })
    ok(
      logs.some(
        (l) => l.action === 'delete' && String(l.summary).includes('删除客户时级联删除关键人')
      ),
      `删除｜关键人#${id}有级联删除操作日志`
    )
  }

  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 30) out(`  ✗ 断言数 ${asserted} 低于阈值 30，探针疑似空跑`)
  process.exit(failures.length || asserted < 30 ? 1 : 0)
}
main().catch((e) => {
  out(`探针异常：${e?.stack || e}`)
  process.exit(1)
})
