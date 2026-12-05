// 审批中心「申请部门」探针：每个申请人取各自所在部门，同名人员不互相串用
//
//   1) 待我审批每条的申请部门 = 该申请人（按 ID / 姓名唯一）档案的部门
//   2) 新增一个与「张伟」同名、部门不同的用户后：
//      - 按 ID 取：两个张伟各取各的部门
//      - 只记了姓名的历史单：仍归初始档案里的原张伟，不被新同名用户抢走
//      - ID 撞上姓名不符的档案：留空，不显示他人部门
//   3) 以新张伟身份提交立项审批：审批中心该单显示新张伟的部门，原张伟的单仍显示原部门

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const list = (view = 'pending') =>
  (
    call('GET', '/admin/crm/approval-center/list', {
      params: { view, current: '1', size: '1000', operatorId: '1' }
    }) as any
  ).records as any[]

async function main() {
  reg = await boot()
  const org: any = await import('@/mock/organization')
  const audit: any = await import('@/mock/auditLog')
  const deptOf = org.getPersonDepartmentNameMock

  // 1) 种子（无重名）：每条都与档案部门一致
  const before = list()
  let withDept = 0
  before.forEach((t) => {
    eq(t.applicantDeptName, deptOf(t.applicantId, t.applicantName), `种子 ${t.key} 申请部门`)
    if (t.applicantDeptName) withDept++
  })
  out(`待我审批 ${before.length} 条，有部门 ${withDept} 条`)
  const zw = before.find((t) => t.applicantName === '张伟')
  eq(zw?.applicantDeptName, '市场部', '种子张伟 → 市场部')

  // 2) 造同名用户：张伟（技术支持部 41）
  const oldZhang = org.getUserIdByNameMock('张伟')
  org.addUserMock({ name: '张伟', username: 'zhangwei_2', departmentId: 41, positionId: 4 })
  const users = call('GET', '/admin/sys/user/list', { params: { current: 1, size: 1000 } }) as any
  const all = (users.records || users.list || []) as any[]
  const newZhang = all.find((u) => u.name === '张伟' && u.id !== oldZhang)?.id
  eq(typeof newZhang, 'number', '同名用户已建')
  const newDept = deptOf(newZhang, '张伟')
  eq(deptOf(oldZhang, '张伟'), '市场部', '原张伟按 ID → 市场部')
  eq(newDept !== '' && newDept !== '市场部', true, `新张伟按 ID → 自己的部门（${newDept}）`)
  eq(deptOf(null, '张伟'), '市场部', '只有姓名的历史单 → 仍归原张伟，不被新同名用户抢走')
  eq(deptOf(oldZhang, '李娜'), '', 'ID 与姓名不符 → 留空')

  // 3) 以新张伟身份提交立项审批
  audit.setAuditOperator('张伟', newZhang)
  // 投标负责人取申请人本人：提交立项审批已加数据范围校验（本人 + 所有下属 + 超管），
  // 负责人写超管的话新张伟访问不到自己刚建的项目，提交被拒
  const b = call('POST', '/admin/crm/bidding/add', {
    data: {
      submitMode: 'submit',
      name: '探针同名申请人项目',
      customerId: 3,
      bidderUnit: '中城工联上海',
      bidType: '新标',
      ownerId: newZhang,
      ownerName: '张伟'
    }
  }) as any
  audit.setAuditOperator('超级管理员', 1)
  // 种子在途单已全部补上申请人编号（撤回只按编号认人），不再有仅姓名的张伟单：
  // 探针自造一条仅姓名的历史作废申请（超管待我审批可见），验证它仍归原张伟部门，断言完即移除
  const voidStore: any = await import('@/mock/data/biddingVoid.store')
  const nameOnly = {
    id: voidStore.allocVoidApplyId(),
    biddingId: 0,
    targetType: 'probeNameOnly',
    targetId: 0,
    targetLabel: '探针仅姓名历史单',
    reason: '探针',
    applicant: '张伟',
    applicantId: null,
    applyTime: '2026-01-01 09:00',
    approver: '超级管理员',
    approverId: 1,
    handler: '',
    status: '审批中',
    comment: '',
    handleTime: null
  }
  voidStore.mockVoidApplies.push(nameOnly)
  const after = list()
  voidStore.mockVoidApplies.splice(voidStore.mockVoidApplies.indexOf(nameOnly), 1)
  const mine = after.find((t) => t.sourceType === 'biddingInit' && t.title === '探针同名申请人项目')
  eq(mine?.applicantId, newZhang, '新提交单带申请人 ID')
  eq(mine?.applicantDeptName, newDept, '新张伟提交的单 → 新张伟部门')
  const fee = after.find((t) => t.applicantName === '张伟' && t.applicantId === oldZhang)
  const seedZhang = after.filter((t) => t.applicantName === '张伟' && t.applicantId == null)
  out(`重名后：原张伟带 ID 的单 ${fee ? 1 : 0} 条，仅姓名的历史单 ${seedZhang.length} 条`)
  eq(seedZhang.length > 0, true, '存在仅姓名的张伟历史单（防空跑）')
  seedZhang.forEach((t) => eq(t.applicantDeptName, '市场部', `历史单 ${t.key} 仍显示原张伟部门`))
  if (b?.id == null) failures.push('立项项目未建成')

  // 4) 登录账号绑定人员档案（普通用户 账号 id=2 → 档案 personId=214）：登录后操作人编号记档案编号，
  //    申请单的申请人编号与申请部门都按档案取，不再用账号编号与账号自带部门
  const auth: any = await import('@/mock/auth')
  const accountRow = auth.MOCK_USERS.find((a: any) => a.username === 'user')
  auth.mockLogin('user', '123456')
  // 提交载体用无合同报备：报备申请按当前操作人编号记申请人，验证点不变
  call('POST', '/admin/crm/contract/blank-draft-approval/apply', {
    data: {
      applyContent: '探针普通账号项目',
      applyItem: '探针申请事项',
      expectedSignDate: '2099-12-31',
      unsignedReason: '探针',
      businessContent: '探针',
      ourSignSubject: '探针我方',
      partnerSignSubject: '探针贵司',
      invoiceContent: '探针',
      invoiceTaxRate: '6%',
      taxMgmtFeeStandard: '探针',
      settleMode: '探针',
      needAdvance: '否'
    }
  })
  audit.setAuditOperator('超级管理员', 1)
  const acc = list().find((t) => t.title === '探针普通账号项目')
  eq(acc?.applicantId, accountRow.personId, '普通账号提交单带档案编号（非账号编号 2）')
  eq(
    acc?.applicantDeptName,
    org.getUserDepartmentMock(accountRow.personId)?.name,
    '普通账号 → 绑定档案的部门'
  )
  eq(deptOf(3, '市场专员'), '市场部', '账号 id=3 市场专员 → 市场部（不串到档案 id=3 李四）')
  eq(deptOf(3, '李四'), '北京分公司', '档案 id=3 李四 → 北京分公司')
  // 5) 顺延申请单：姓名与 ID 成对取当前操作人
  // （续签已改为由原合同起拟新合同，走合同主表与合同审批，不再有续签申请单）
  const flow: any = await import('@/mock/contractFlow')
  audit.setAuditOperator('张伟', newZhang)
  // 同名人员：currentUser 认传入编号对应的那个张伟，不按姓名取首个
  const cu: any = await import('@/mock/currentUser')
  eq(cu.currentUser().id, newZhang, '同名人员 → currentUser 认传入编号的张伟')
  // 顺延须为可顺延的已生效合同、且新日期晚于当前到期日：从合同主表挑一份能过守卫的
  const contractMod: any = await import('@/mock/contract')
  let extend: any = null
  // 顺延已加数据范围校验（本人 + 所有下属 + 超管）：新张伟名下没有合同，候选合同的负责人
  // 先临时转给新张伟再试，过不了守卫就还原，避免污染其余合同
  for (const c of contractMod.mockContracts) {
    const prev = { ownerId: c.ownerId, ownerName: c.ownerName }
    c.ownerId = newZhang
    c.ownerName = '张伟'
    try {
      extend = flow.extendContractMock({ contractId: c.id, newExpiryDate: '2099-12-31' })
      break
    } catch {
      // 未生效或有在途审批的合同过不了顺延守卫，还原负责人后换下一份
      Object.assign(c, prev)
    }
  }
  if (!extend) throw new Error('找不到可顺延的合同，探针前提不成立')
  audit.setAuditOperator('超级管理员', 1)
  eq(extend.applicant, '张伟', '顺延申请人=当前操作人')
  eq(extend.applicantId, newZhang, '顺延带申请人 ID')
  eq(deptOf(extend.applicantId, extend.applicant), newDept, '顺延申请人 → 新张伟部门')

  audit.setAuditOperator('某人')
  eq(audit.getAuditOperatorId(), null, '只传姓名时清空 ID')
  audit.setAuditOperator('张伟', newZhang)
  const authMod: any = await import('@/mock/auth')
  authMod.mockLogout()
  eq(audit.getAuditOperator(), '超级管理员', '退出登录后操作人回到默认')
  audit.setAuditOperator('超级管理员', 1)

  out(`断言 ${passed}/${asserted}`)
  if (asserted < 10) failures.push(`断言数 ${asserted} 过少，探针不可采信`)
  if (failures.length) {
    failures.forEach((f) => out('FAIL ' + f))
    process.exit(1)
  }
  out('ALL PASS')
}

main().catch((e) => {
  out('CRASH ' + (e?.stack || e))
  process.exit(1)
})
