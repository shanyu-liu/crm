// FIX-9 三条修复的回归探针（mock 全 @ts-nocheck，只能实跑）：
//   12-3) 待立项保存草稿不算已立项：草稿只关联项目、商机保持已分配、待办不关；提交立项审批才置已立项
//   9-1)  商机超时释放跳过转招投标审批在途的商机
//   13-2) 延期审批校验所属招投标项目已作废 / 立项审批在途，提示与超期反馈一致
//   审查 HIGH)   草稿作废解除商机关联、可重建、被替代草稿不能恢复
//   审查 MEDIUM) 保存草稿后改派，草稿投标负责人随之同步

import { boot } from './entry'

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
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
/** 断言抛错且文案含 msgPart，避免端点未注册等无关错误也算通过 */
function throwsMsg(fn: () => unknown, msgPart: string, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes(msgPart)) passed++
    else failures.push(`${label}｜报错文案不符｜实际=${msg}`)
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const oppDetail = (id: number) => call('GET', `/admin/crm/opportunity/detail/${id}`) as any
const oppList = () =>
  (call('GET', '/admin/crm/opportunity/list', { params: { page: 1, pageSize: 1000 } }) as any)
    .list as any[]
const pendingInit = () =>
  (
    call('GET', '/admin/crm/opportunity/bidding-pending-init/list', {
      params: { page: 1, pageSize: 1000 }
    }) as any
  ).list as any[]
const reminders = () => call('GET', '/admin/crm/reminder/list') as any[]
const createTodos = (oppId: number) =>
  reminders().filter(
    (r) =>
      r.status === 1 &&
      r.sourceType === 'opportunity' &&
      r.sourceId === oppId &&
      r.content.includes('请创建招投标项目')
  )
const addBidding = (data: any) => call('POST', '/admin/crm/bidding/add', { data }) as any
const submitInit = (id: number) => call('POST', `/admin/crm/bidding/init-approval/submit/${id}`)
const approve = (requestId: number) =>
  call('POST', '/admin/crm/approval-center/handle', {
    data: {
      sourceType: 'opportunityConvert',
      sourceId: requestId,
      action: 'approve',
      comment: '探针审批通过',
      operatorId: 1
    }
  })

/** 取一条谈判中商机转招投标并审批通过，再指定超管为投标负责人，返回 id */
function prepareAssigned(skip: number[] = []): number {
  const pick = oppList().find(
    (o) => o.stage === 3 && o.convertStatus !== 'pending' && !skip.includes(o.id)
  )
  if (!pick) throw new Error('种子缺少可转招投标的谈判中商机')
  const { requestId } = call('POST', `/admin/crm/opportunity/convert-to-bidding/${pick.id}`) as any
  approve(requestId)
  call('POST', '/admin/crm/opportunity/bidding-assign/assign', {
    data: { opportunityId: pick.id, assigneeId: 1, assigneeName: '超级管理员' }
  })
  return pick.id
}

// 提交立项审批所需必填（项目名称/所属客户/投标单位/标的性质）
const FULL = { customerId: 3, bidderUnit: '中城工联上海', bidType: '新标' }
/** 12-3) 保存草稿不算已立项；提交立项审批才置已立项；驳回仍为已立项；有草稿不能再建第二个 */
function probeDraftNotInitiated() {
  const a = prepareAssigned()
  eq(createTodos(a).length, 1, '12-3｜指定后有一条「请创建招投标项目」待办')
  const draft = addBidding({ submitMode: 'draft', opportunityId: a, name: '探针草稿立项' })
  let opp = oppDetail(a)
  eq(opp.biddingAssignStatus, '已分配', '12-3｜保存草稿后商机仍为已分配')
  eq(opp.biddingId, draft.id, '12-3｜保存草稿后商机关联草稿项目')
  eq(createTodos(a).length, 1, '12-3｜保存草稿后立项待办未关闭')
  const row = pendingInit().find((o) => o.id === a)
  ok(
    !!row && row.biddingAssignStatus === '已分配' && row.biddingId === draft.id,
    '12-3｜待立项列表该行为已分配且带草稿项目（前端据此显示「继续编辑项目」）'
  )
  throwsMsg(
    () => addBidding({ submitMode: 'draft', opportunityId: a, name: '探针第二个项目' }),
    '不能重复创建招投标项目',
    '12-3｜已有草稿项目的商机不能再新建第二个项目'
  )
  call('PUT', '/admin/crm/bidding/update', { data: { id: draft.id, ...FULL } })
  submitInit(draft.id)
  opp = oppDetail(a)
  eq(opp.biddingAssignStatus, '已立项', '12-3｜提交立项审批后商机置已立项')
  eq(createTodos(a).length, 0, '12-3｜提交立项审批后立项待办关闭')
  // 驳回：商机不退回，仍为已立项；重新提交不重复记立项日志
  const req = (
    call('GET', '/admin/crm/bidding/init-approval/list', {
      params: { page: 1, pageSize: 500 }
    }) as any
  ).list.find((r: any) => r.biddingId === draft.id)
  call('POST', '/admin/crm/bidding/init-approval/handle', {
    data: { id: req.id, result: '驳回', comment: '探针驳回', operatorId: 1 }
  })
  eq(oppDetail(a).biddingAssignStatus, '已立项', '12-3｜立项审批驳回后商机仍为已立项')
  const logCount = () =>
    (
      call('GET', '/admin/sys/audit-log/list', {
        params: { entityType: 'opportunity', entityId: a }
      }) as any[]
    ).filter((l: any) => String(l.summary).includes('商机已立项')).length
  const before = logCount()
  submitInit(draft.id)
  eq(logCount(), before, '12-3｜驳回后重新提交不重复记商机立项日志')

  // 新建即提交：商机直接置已立项
  const b = prepareAssigned([a])
  addBidding({ submitMode: 'submit', opportunityId: b, name: '探针直接提交', ...FULL })
  eq(oppDetail(b).biddingAssignStatus, '已立项', '12-3｜新建并提交立项审批后商机置已立项')
  eq(createTodos(b).length, 0, '12-3｜新建并提交后立项待办关闭')
}

const auditSummaries = (entityType: string, entityId: number) =>
  (call('GET', '/admin/sys/audit-log/list', { params: { entityType, entityId } }) as any[]).map(
    (l: any) => String(l.summary)
  )

/** 审查 HIGH) 草稿作废解除商机关联；作废后可重建；被替代的草稿不能恢复 */
function probeDraftVoidUnlink(skip: number[]) {
  const a = prepareAssigned(skip)
  const draft = addBidding({ submitMode: 'draft', opportunityId: a, name: '探针作废草稿' })
  call('POST', `/admin/crm/bidding/void/${draft.id}`)
  const opp = oppDetail(a)
  eq(opp.biddingId ?? null, null, 'HIGH｜草稿作废后商机解除项目关联')
  eq(opp.biddingAssignStatus, '已分配', 'HIGH｜草稿作废后商机仍为已分配')
  ok(
    auditSummaries('opportunity', a).some((s) =>
      s.includes(`招投标项目草稿已作废，解除关联（项目 #${draft.id}）`)
    ),
    'HIGH｜草稿作废后商机记解除关联日志'
  )
  const row = pendingInit().find((o) => o.id === a)
  ok(
    !!row && row.biddingAssignStatus === '已分配' && row.biddingId == null,
    'HIGH｜待立项页该行恢复为可创建（已分配且无关联项目）'
  )
  // 恢复（无替代项目）：重新关联；再作废一次回到解除状态，供下面验证重建
  call('POST', `/admin/crm/bidding/restore/${draft.id}`)
  eq(oppDetail(a).biddingId, draft.id, 'HIGH｜无替代项目时恢复草稿，商机重新关联')
  call('POST', `/admin/crm/bidding/void/${draft.id}`)
  let rebuilt: any = null
  try {
    rebuilt = addBidding({ submitMode: 'draft', opportunityId: a, name: '探针重建项目' })
  } catch {
    rebuilt = null
  }
  ok(!!rebuilt?.id, 'HIGH｜草稿作废后可重建新项目')
  if (!rebuilt?.id) return a
  eq(oppDetail(a).biddingId, rebuilt.id, 'HIGH｜重建后商机关联新项目')
  throwsMsg(
    () => call('POST', `/admin/crm/bidding/restore/${draft.id}`),
    '来源商机已关联其他招投标项目，不能恢复',
    'HIGH｜恢复已被另建项目替代的草稿被拒'
  )
  const old = call('GET', `/admin/crm/bidding/detail/${draft.id}`) as any
  eq(old?.voided, true, 'HIGH｜恢复被拒后旧草稿仍为作废')
  eq(oppDetail(a).biddingId, rebuilt.id, 'HIGH｜恢复被拒后商机关联不变')
  return a
}

/** 审查 MEDIUM) 保存草稿后改派：草稿投标负责人同步，新负责人能打开详情 */
async function probeDraftReassign(skip: number[]) {
  const { getUserListMock } = await import('@/mock/organization')
  const { setAuditOperator } = await import('@/mock/auditLog')
  const { currentUserCanAccessData } = await import('@/mock/currentDataScope')
  // 选一个看不到超管数据的启用人员：同步前他按数据范围打不开超管名下的草稿
  const target = getUserListMock({ status: 1, pageSize: 3000 }).list.find((p: any) => {
    setAuditOperator(p.name, p.id)
    return p.id !== 1 && !currentUserCanAccessData(1)
  })
  setAuditOperator('超级管理员', 1)
  ok(!!target, 'MEDIUM｜存在看不到超管数据的人员样本')
  if (!target) return
  const a = prepareAssigned(skip)
  const draft = addBidding({ submitMode: 'draft', opportunityId: a, name: '探针改派草稿' })
  eq(draft.ownerId, 1, 'MEDIUM｜草稿负责人初始为超管')
  call('POST', '/admin/crm/opportunity/bidding-assign/assign', {
    data: { opportunityId: a, assigneeId: target.id }
  })
  const d = call('GET', `/admin/crm/bidding/detail/${draft.id}`) as any
  eq(d.ownerId, target.id, 'MEDIUM｜改派后草稿投标负责人同步为新负责人')
  eq(d.ownerName, target.name, 'MEDIUM｜改派后草稿负责人姓名取档案')
  ok(
    auditSummaries('bidding', draft.id).some((s) =>
      s.includes(`随商机改派，投标负责人由 超级管理员 改为 ${target.name}`)
    ),
    'MEDIUM｜草稿项目记随商机改派日志'
  )
  const asTarget = () => {
    let opened: any = null
    let row: any = null
    setAuditOperator(target.name, target.id)
    try {
      opened = call('GET', `/admin/crm/bidding/detail/${draft.id}`)
      row = pendingInit().find((o) => o.id === a)
    } catch {
      /* 由下方断言记录失败 */
    } finally {
      setAuditOperator('超级管理员', 1)
    }
    return { opened, row }
  }
  const seen = asTarget()
  eq(seen.opened?.id, draft.id, 'MEDIUM｜新负责人能打开草稿详情')
  ok(!!seen.row && seen.row.biddingId === draft.id, 'MEDIUM｜新负责人待立项页该行带草稿项目')

  // 先作废、再改派、最后恢复：作废期间商机无关联，改派不同步；恢复重新关联后须补同步
  const b = prepareAssigned(skip)
  const draft2 = addBidding({ submitMode: 'draft', opportunityId: b, name: '探针作废后改派' })
  call('POST', `/admin/crm/bidding/void/${draft2.id}`)
  call('POST', '/admin/crm/opportunity/bidding-assign/assign', {
    data: { opportunityId: b, assigneeId: target.id }
  })
  call('POST', `/admin/crm/bidding/restore/${draft2.id}`)
  eq(oppDetail(b).biddingId, draft2.id, 'MEDIUM｜作废后改派再恢复，商机重新关联草稿')
  const d2 = call('GET', `/admin/crm/bidding/detail/${draft2.id}`) as any
  eq(d2.ownerId, target.id, 'MEDIUM｜作废后改派再恢复，草稿负责人同步为商机当前投标负责人')
  let opened2: any = null
  setAuditOperator(target.name, target.id)
  try {
    opened2 = call('GET', `/admin/crm/bidding/detail/${draft2.id}`)
  } catch {
    opened2 = null
  } finally {
    setAuditOperator('超级管理员', 1)
  }
  eq(opened2?.id, draft2.id, 'MEDIUM｜作废后改派再恢复，新负责人能打开草稿详情')
}

/** 9-1) 商机超时释放跳过转招投标审批在途的商机 */
function probeStaleReleaseLocked() {
  const all = oppList()
  const locked = all.find((o) => o.convertApprovalStatus === '审批中' && o.stage === 1 && o.ownerId)
  ok(!!locked, '9-1｜存在待跟进且转招投标审批中的商机样本')
  const control = all.find(
    (o) =>
      o.stage === 1 &&
      o.ownerId &&
      !o.biddingId &&
      o.convertApprovalStatus !== '审批中' &&
      o.auditStatus !== 1 &&
      o.auditStatus !== 3
  )
  ok(!!control, '9-1｜存在对照组（待跟进、未在途）商机样本')
  if (!locked || !control) return
  // 开启商机超时释放、阈值 1 天：种子跟进时间都早于今天，候选全部超时
  call('PUT', '/admin/crm/stale-lead-release-rule', {
    data: { opportunityEnabled: true, opportunityDays: 1 }
  })
  oppList()
  call('PUT', '/admin/crm/stale-lead-release-rule', { data: { opportunityEnabled: false } })
  eq(oppDetail(control.id).ownerId ?? null, null, '9-1｜对照组未在途商机已被超时释放（扫描生效）')
  eq(oppDetail(locked.id).ownerId, locked.ownerId, '9-1｜转招投标审批中商机未被超时释放')
}

/** 13-2) 延期申请与延期审批校验所属项目已作废 / 立项审批在途，提示与超期反馈一致 */
async function probeExtensionGuard() {
  const fee = await import('@/mock/biddingFee')
  const bidding = await import('@/mock/bidding')
  const extensions = fee
    .getFeeListMock({ pageSize: 3000 })
    .list.flatMap((f: any) => fee.getExtensionListMock(f.id))
  const pending = extensions.find((e: any) => {
    const f = fee.getFeeDetailMock(e.feeId)
    return (
      e.status === '待审核' &&
      !f.isVoided &&
      bidding.getBiddingDetailMock(f.biddingId).approvalStatus === '审批通过'
    )
  })
  ok(!!pending, '13-2｜存在待审核延期样本')
  if (!pending) return
  const biddingId = fee.getFeeDetailMock(pending.feeId).biddingId
  const guard = await import('@/mock/biddingEditGuard')
  const { isInitLocked } = await import('@/mock/biddingInitApproval')
  // 与 bidding.ts 注册的在途查询同口径；探针临时把本项目视为「审批中」，结束后换回
  const realLock = (id: number) => {
    const row = bidding.getBiddingRowsForSeedAlign().find((x: any) => x.id === id)
    return row && isInitLocked(row) ? row.approvalStatus : null
  }
  const review = () =>
    call('POST', '/admin/crm/bidding/fee/extension/review', {
      data: { id: pending.id, pass: true }
    })
  const apply = () =>
    call('POST', '/admin/crm/bidding/fee/extension/add', {
      data: { feeId: pending.feeId, newDueDate: '2099-01-01', reason: '探针' }
    })
  guard.registerBiddingInitLockResolver((id: number) =>
    id === Number(biddingId) ? '审批中' : realLock(id)
  )
  // 文案与超期反馈共用 assertBiddingWritable：「项目立项审批审批中，审批完成前不可写入项目信息」
  throwsMsg(review, '审批完成前不可写入项目信息', '13-2｜立项审批在途时延期审批被拒')
  throwsMsg(apply, '审批完成前不可写入项目信息', '13-2｜立项审批在途时延期申请被拒')
  guard.registerBiddingInitLockResolver(realLock)
  // 已作废：走真实作废接口，验完恢复
  call('POST', `/admin/crm/bidding/void/${biddingId}`)
  throwsMsg(review, '项目已作废，不可编辑任何信息', '13-2｜项目已作废时延期审批被拒')
  throwsMsg(apply, '项目已作废，不可编辑任何信息', '13-2｜项目已作废时延期申请被拒')
  call('POST', `/admin/crm/bidding/restore/${biddingId}`)
  eq(pending.status, '待审核', '13-2｜被拒后延期申请仍为待审核')
  // 守卫已复原：同一条延期可正常审批通过（守卫缺失时前面已被误审，这里报错不崩溃）
  try {
    review()
  } catch {
    /* 由下一条断言记录失败 */
  }
  eq(pending.status, '已通过', '13-2｜项目恢复正常后延期审批可通过')
}

async function main() {
  reg = await boot()
  // 等种子微任务（立项对齐、转化时间补齐）跑完再取数
  await Promise.resolve()
  probeDraftNotInitiated()
  // 已转招投标的商机 stage=4，prepareAssigned 只挑谈判中商机，不会重复选中
  probeDraftVoidUnlink([])
  await probeDraftReassign([])
  await probeExtensionGuard()
  // 超时释放放最后：D59 后释放范围含谈判中，先跑会把谈判中商机全部退回公海，prepareAssigned 无样本可挑
  probeStaleReleaseLocked()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 43) out(`  ✗ 断言数 ${asserted} 低于阈值 43，探针疑似空跑`)
  process.exit(failures.length || asserted < 43 ? 1 : 0)
}
main().catch((err) => {
  out(`CRASH ${err?.stack || err}`)
  process.exit(1)
})
