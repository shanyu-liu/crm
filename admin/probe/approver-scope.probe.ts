// 审批人不受数据范围限制探针（2026-12-01 用户裁决）：mock 全 @ts-nocheck，只能实跑
//   场景人员：审批人李四(3，北京分公司负责人) / 负责人·申请人郑十(12，上海分公司销售部) / 无关人王五(4，北京技术部)
//   李四与郑十互不在对方数据范围内（本人 + 所有层级下属 + 超管）
//   1) 立项审批：项目负责人郑十，末节点审批人李四 → 李四能在立项列表、审批中心、审批流程看到并处理通过；
//      李四直接打开项目详情（非审批场景）仍被数据范围拒绝
//   2) 无合同报备：审批人临时配成李四、郑十发起 → 李四能看到列表/详情/审批流程并在审批中心处理通过
//   3) 无关人王五：看不到审批单、取不到详情、处理被拒、业务数据访问被拒
//   5) 存量记录人员编号回填：编号与姓名同指一人，可唯一解析的都已补上
//   5b) 在途单据：申请人编号不为空，且申请人对该记录有数据范围（能在「我发起的」看到、能撤回）
//   5a) 已处理审批记录的处理人编号：编号与处理人同指一人，可唯一解析的都已补上；输出各模块仍缺编号条数
//   6) 同名冒领：造第二个张伟，撤回原张伟的材料审核 / 作废申请必须被拒；「我发起的」看不到原张伟的单
//   6b) 「我已审批」只按处理人编号：新张伟看不到原张伟处理过的单；代审单只归超管不归被代审人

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
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch (e: any) {
    if (includes && !String(e?.message).includes(includes)) {
      failures.push(`${label}｜错误信息不符：${e?.message}`)
    } else passed++
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
let audit: any
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const APPROVER = { id: 3, name: '李四' }
const OWNER = { id: 12, name: '郑十' }
const OUTSIDER = { id: 4, name: '王五' }
const asUser = (u: { id: number; name: string }) => audit.setAuditOperator(u.name, u.id)
const asAdmin = () => audit.setAuditOperator('超级管理员', 1)

const center = (view: string, op: number, sourceType: string) =>
  (
    call('GET', '/admin/crm/approval-center/list', {
      params: { view, sourceType, current: '1', size: '1000', operatorId: String(op) }
    }) as any
  ).records as any[]
const centerDetail = (sourceType: string, sourceId: number, op: number) =>
  call('GET', '/admin/crm/approval-center/detail', {
    params: { sourceType, sourceId: String(sourceId), operatorId: String(op) }
  }) as any
const centerHandle = (sourceType: string, sourceId: number, op: number, action = 'approve') =>
  call('POST', '/admin/crm/approval-center/handle', {
    data: { sourceType, sourceId, action, comment: '探针审批人范围外处理', operatorId: op }
  })
const flows = (entityType: string, entityId: number) =>
  call('GET', '/admin/sys/approval-flow/list', { params: { entityType, entityId } }) as any[]
/** 0) 前提：李四与郑十互不在对方数据范围内，王五访问不到郑十的数据 */
async function probePremise() {
  const org: any = await import('@/mock/organization')
  eq(org.isUserSubordinateMock(APPROVER.id, OWNER.id), false, '前提｜郑十不是李四的下属')
  eq(org.isUserSubordinateMock(OUTSIDER.id, OWNER.id), false, '前提｜郑十不是王五的下属')
}

/** 1) 立项审批：末节点审批人李四不在项目负责人郑十的数据范围内 */
function probeBiddingInit() {
  asUser(OWNER)
  const b = call('POST', '/admin/crm/bidding/add', {
    data: {
      submitMode: 'submit',
      name: '探针审批人范围外立项',
      customerId: 3,
      bidderUnit: '中城工联上海',
      bidType: '新标',
      ownerId: OWNER.id,
      ownerName: OWNER.name
    }
  }) as any
  asAdmin()
  const req = (
    call('GET', '/admin/crm/bidding/init-approval/list', {
      params: { page: 1, pageSize: 500 }
    }) as any
  ).list.find((r: any) => r.biddingId === b.id)
  ok(!!req, '立项｜郑十提交的申请单已生成')
  if (!req) return
  // 首节点（超管）通过，流转到李四
  centerHandle('biddingInit', req.id, 1)

  asUser(APPROVER)
  const mine = (
    call('GET', '/admin/crm/bidding/init-approval/list', {
      params: { page: 1, pageSize: 500, pendingMine: 1, operatorId: APPROVER.id }
    }) as any
  ).list.find((r: any) => r.id === req.id)
  ok(!!mine, '立项｜李四在立项审批列表「待我审批」看到该单')
  ok(
    center('pending', APPROVER.id, 'biddingInit').some((t) => t.sourceId === req.id),
    '立项｜李四在审批中心待我审批看到该单'
  )
  const d = centerDetail('biddingInit', req.id, APPROVER.id)
  eq(d.form?.entity?.id, b.id, '立项｜李四打开审批详情取到项目快照')
  ok(
    d.related.some((blk: any) => blk.kind === 'customerBrief' && blk.entity),
    '立项｜李四在审批详情看到所属客户'
  )
  ok(
    flows('bidding', b.id).some((f: any) => f.category === '投标立项'),
    '立项｜李四能查看该项目的立项审批流程'
  )
  throws(
    () => call('GET', `/admin/crm/bidding/detail/${b.id}`),
    '立项｜李四直接打开项目详情（非审批场景）仍被数据范围拒绝',
    '无权访问'
  )

  asUser(OUTSIDER)
  ok(
    !center('pending', OUTSIDER.id, 'biddingInit').some((t) => t.sourceId === req.id),
    '立项｜无关人王五在审批中心看不到该单'
  )
  throws(
    () => centerDetail('biddingInit', req.id, OUTSIDER.id),
    '立项｜王五取审批详情被拒',
    '审批单'
  )
  throws(() => centerHandle('biddingInit', req.id, OUTSIDER.id), '立项｜王五处理被拒', '审批人')
  throws(
    () => call('GET', `/admin/crm/bidding/detail/${b.id}`),
    '立项｜王五访问项目详情被拒',
    '无权访问'
  )
  throws(() => flows('bidding', b.id), '立项｜王五查看项目审批流程被拒', '无权访问')

  asUser(APPROVER)
  centerHandle('biddingInit', req.id, APPROVER.id)
  ok(
    center('handled', APPROVER.id, 'biddingInit').some((t) => t.sourceId === req.id),
    '立项｜李四处理后在「我已审批」看到该单'
  )
  // 放行只在审批处理期间生效，处理完不残留
  throws(
    () => call('GET', `/admin/crm/bidding/detail/${b.id}`),
    '立项｜处理完后李四直接访问项目仍被拒（放行不残留）',
    '无权访问'
  )
  asAdmin()
  eq(call('GET', `/admin/crm/bidding/detail/${b.id}`).approvalStatus, '审批通过', '立项｜审批通过')
}
/** 2) 无合同报备：审批人临时配成李四，申请人郑十 */
async function probeBlankDraft() {
  const approverMock: any = await import('@/mock/approverConfig')
  const node = approverMock.mockApproverConfigs
    .find((c: any) => c.flowKey === 'blankDraft')
    .nodes.find((n: any) => n.nodeName === '审批')
  const prev = { approverId: node.approverId, approverName: node.approverName }
  Object.assign(node, { approverId: APPROVER.id, approverName: APPROVER.name })
  let rec: any
  try {
    asUser(OWNER)
    rec = call('POST', '/admin/crm/contract/blank-draft-approval/apply', {
      data: {
        applyContent: '探针审批人范围外报备',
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
    }) as any
  } finally {
    // 申请单已落定审批人编号，配置立即还原，不污染其余探针
    Object.assign(node, prev)
  }
  eq(rec?.approverId, APPROVER.id, '报备｜申请单审批人为李四')
  if (!rec) return

  asUser(APPROVER)
  const listed = (
    call('GET', '/admin/crm/contract/blank-draft-approval/list', {
      params: { page: 1, pageSize: 500 }
    }) as any
  ).list
  ok(
    listed.some((a: any) => a.id === rec.id),
    '报备｜李四在报备列表看到范围外申请人的单'
  )
  eq(
    (call('GET', `/admin/crm/contract/blank-draft-approval/detail/${rec.id}`) as any).id,
    rec.id,
    '报备｜李四打开报备详情'
  )
  ok(flows('blankDraftApproval', rec.id).length === 1, '报备｜李四查看报备审批流程')
  ok(
    center('pending', APPROVER.id, 'blankDraft').some((t) => t.sourceId === rec.id),
    '报备｜李四在审批中心待我审批看到该单'
  )
  eq(
    centerDetail('blankDraft', rec.id, APPROVER.id).form?.entity?.id,
    rec.id,
    '报备｜李四打开审批中心详情'
  )

  asUser(OUTSIDER)
  ok(
    !(
      call('GET', '/admin/crm/contract/blank-draft-approval/list', {
        params: { page: 1, pageSize: 500 }
      }) as any
    ).list.some((a: any) => a.id === rec.id),
    '报备｜无关人王五在报备列表看不到该单'
  )
  throws(
    () => call('GET', `/admin/crm/contract/blank-draft-approval/detail/${rec.id}`),
    '报备｜王五打开报备详情被拒',
    '不存在'
  )
  throws(() => flows('blankDraftApproval', rec.id), '报备｜王五查看报备审批流程被拒', '无权访问')
  throws(
    () => centerDetail('blankDraft', rec.id, OUTSIDER.id),
    '报备｜王五取审批中心详情被拒',
    '审批单'
  )
  throws(
    () =>
      call('POST', `/admin/crm/contract/blank-draft-approval/handle/${rec.id}`, {
        data: { result: '通过' }
      }),
    '报备｜王五直接调处理接口被拒',
    '无权访问'
  )

  asUser(APPROVER)
  centerHandle('blankDraft', rec.id, APPROVER.id)
  asAdmin()
  const after = call('GET', `/admin/crm/contract/blank-draft-approval/detail/${rec.id}`) as any
  eq(after.status, '审批通过', '报备｜李四在审批中心处理通过')
  eq(after.handlerName, APPROVER.name, '报备｜处理人记李四本人（非代审）')
}

/** 3) 放行不越界：审批人放行只对本单，李四访问郑十名下的其他业务数据仍被拒 */
function probeNoLeak() {
  asUser(APPROVER)
  const clue = call('GET', '/admin/crm/clue/list', { params: { page: 1, pageSize: 1000 } }) as any
  ok(Array.isArray(clue.list), '放行｜李四可正常调线索列表')
  ok(
    !clue.list.some((c: any) => Number(c.ownerId) === OWNER.id),
    '放行｜李四的线索列表不含郑十名下线索'
  )
  asAdmin()
}

/**
 * 4) 撤回防回退：撤回只认登录人，不采信 operatorId 形参
 *    非申请人登录后直接调撤回函数并冒传申请人编号，必须被拒且单据状态不变；申请人本人撤回作正向对照
 */
async function probeWithdrawForge() {
  const initMock: any = await import('@/mock/biddingInitApproval')
  const draftMock: any = await import('@/mock/blankDraftApproval')

  // 立项审批：郑十提交，王五 / 李四冒传郑十编号撤回
  asUser(OWNER)
  const b = call('POST', '/admin/crm/bidding/add', {
    data: {
      submitMode: 'submit',
      name: '探针撤回防回退立项',
      customerId: 3,
      bidderUnit: '中城工联上海',
      bidType: '新标',
      ownerId: OWNER.id,
      ownerName: OWNER.name
    }
  }) as any
  asAdmin()
  const initStatus = () =>
    initMock
      .getInitApprovalListMock({ page: 1, pageSize: 100000 })
      .list.find((r: any) => r.biddingId === b.id)?.status
  const req = initMock
    .getInitApprovalListMock({ page: 1, pageSize: 100000 })
    .list.find((r: any) => r.biddingId === b.id)
  ok(!!req, '撤回防回退｜立项申请单已生成')
  if (req) {
    const before = initStatus()
    // 刚提交为「已提交」，同属在途锁定态
    ok(['已提交', '审批中'].includes(before), `撤回防回退｜立项申请单在途（${before}）`)
    for (const u of [OUTSIDER, APPROVER]) {
      asUser(u)
      throws(
        () => initMock.withdrawInitApprovalMock(req.id, OWNER.id),
        `撤回防回退｜${u.name}冒传申请人编号撤回立项被拒`,
        '仅申请人本人可撤回'
      )
    }
    asAdmin()
    eq(initStatus(), before, '撤回防回退｜冒撤后立项单状态不变')
    asUser(OWNER)
    initMock.withdrawInitApprovalMock(req.id, 0)
    asAdmin()
    eq(initStatus(), '已撤回', '撤回防回退｜申请人本人撤回立项成功（不依赖形参）')
  }

  // 无合同报备：郑十发起，王五冒传郑十编号撤回
  asUser(OWNER)
  const rec = call('POST', '/admin/crm/contract/blank-draft-approval/apply', {
    data: {
      applyContent: '探针撤回防回退报备',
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
  }) as any
  ok(!!rec, '撤回防回退｜报备申请单已生成')
  if (rec) {
    asAdmin()
    const draftStatus = () =>
      (call('GET', `/admin/crm/contract/blank-draft-approval/detail/${rec.id}`) as any).status
    eq(draftStatus(), '审批中', '撤回防回退｜报备申请单在途')
    asUser(OUTSIDER)
    throws(
      () => draftMock.withdrawBlankDraftApprovalMock(rec.id, OWNER.id),
      '撤回防回退｜王五冒传申请人编号撤回报备被拒',
      '仅申请人本人可撤回'
    )
    asAdmin()
    eq(draftStatus(), '审批中', '撤回防回退｜冒撤后报备单状态不变')
    asUser(OWNER)
    draftMock.withdrawBlankDraftApprovalMock(rec.id, 0)
    asAdmin()
    eq(draftStatus(), '已撤回', '撤回防回退｜申请人本人撤回报备成功（不依赖形参）')
  }
  asAdmin()
}

/**
 * 5) 存量记录人员编号回填：加载期按唯一姓名补编号后
 *    - 已有编号的记录 (编号, 姓名) 指向同一个人
 *    - 仍缺编号的记录，其姓名在档案里查不到或重名（能唯一解析的都已补上，回填没有漏）
 */
async function probeIdBackfill() {
  const org: any = await import('@/mock/organization')
  const baseline: any = await import('@/mock/auditBaseline')
  const fee: any = await import('@/mock/biddingFee')
  const voidStore: any = await import('@/mock/data/biddingVoid.store')
  const flow: any = await import('@/mock/contractFlow')
  asAdmin()
  const fees = baseline.getBaselineSpec('biddingFee').records()
  const sub = (fn: string) => fees.flatMap((f: any) => fee[fn](f.id, { internal: true }))
  const drafts = baseline.getBaselineSpec('blankDraftApproval').records()
  const groups: [string, any[], string, string][] = [
    ['费用申请', fees, 'applicantId', 'applicant'],
    ['费用延期', sub('getExtensionListMock'), 'applicantId', 'applicant'],
    ['费用转化', sub('getConversionListMock'), 'applicantId', 'applicant'],
    ['标书材料', baseline.getBaselineSpec('biddingMaterial').records(), 'uploaderId', 'uploader'],
    ['作废申请', voidStore.mockVoidApplies, 'applicantId', 'applicant'],
    ['合同审批单', flow.listContractApprovalTasksMock(), 'initiatorId', 'initiator'],
    ['无合同报备申请人', drafts, 'applicantPersonId', 'applicant'],
    ['无合同报备审批人', drafts, 'approverId', 'approver']
  ]
  for (const [label, rows, idKey, nameKey] of groups) {
    ok(rows.length > 0, `回填｜${label}有记录（防空跑）`)
    const drift = rows.filter(
      (r) => r[idKey] != null && org.getUserNameByIdMock(r[idKey]) !== r[nameKey]
    )
    eq(drift.length, 0, `回填｜${label}已有编号与姓名指向同一人`)
    const missed = rows.filter(
      (r) => r[idKey] == null && org.uniqueUserIdByName(r[nameKey]) != null
    )
    eq(missed.length, 0, `回填｜${label}可按唯一姓名解析的都已补编号`)
  }
}

/** 补编号后仍缺处理人编号的条数（按模块），main 末尾输出供汇报 */
const handlerIdMissing: [string, number, number][] = []

/**
 * 5a) 已处理审批记录的处理人编号：「我已审批」只按编号认人
 *    - 有编号的：编号指向的人就是处理人（代审文本取括号前本人）
 *    - 缺编号的：处理人姓名在档案里查不到或重名（能唯一解析的都已补上）
 *    须在造重名张伟之前跑：重名后按唯一姓名解析会变成 null
 */
async function probeHandlerIdBackfill() {
  const org: any = await import('@/mock/organization')
  const init: any = await import('@/mock/biddingInitApproval')
  const cost: any = await import('@/mock/biddingCostApproval')
  const clue: any = await import('@/mock/clueConvertApproval')
  const cust: any = await import('@/mock/customerApproval')
  const oppConv: any = await import('@/mock/opportunityConvertApproval')
  const oppDup: any = await import('@/mock/opportunityDuplicateApproval')
  const voidStore: any = await import('@/mock/data/biddingVoid.store')
  const resultStore: any = await import('@/mock/data/biddingResultApproval.store')
  const fee: any = await import('@/mock/biddingFee')
  const flow: any = await import('@/mock/contractFlow')
  const draft: any = await import('@/mock/blankDraftApproval')
  const material: any = await import('@/mock/biddingMaterial')
  asAdmin()
  const ALL = { page: 1, pageSize: 100000, scope: 'all' }
  const done = (r: any) => r.status !== '审批中'
  const contractIds = [
    ...new Set(flow.listContractApprovalTasksMock().map((t: any) => t.contractId))
  ]
  // [模块, 已处理记录, 编号字段, 取处理人姓名]
  const groups: [string, any[], string, (r: any) => string][] = [
    [
      '立项审批',
      init
        .getInitApprovalListMock(ALL)
        .list.flatMap((r: any) => r.nodes)
        .filter((n: any) => n.result === '通过' || n.result === '退回'),
      'handlerId',
      (n) => n.handler
    ],
    [
      '成本测算',
      cost
        .listBiddingCostApprovalRequests()
        .flatMap((r: any) => r.nodes)
        .filter((n: any) => ['通过', '驳回', '退回'].includes(n.result)),
      'handlerId',
      (n) => n.handler
    ],
    ['线索转商机', clue.listClueConvertRequests().filter(done), 'handlerId', (r) => r.handler],
    ['客户类审批', cust.listCustomerApprovalRequests().filter(done), 'handlerId', (r) => r.handler],
    [
      '商机转招投标',
      oppConv.listOpportunityConvertRequests().filter(done),
      'handlerId',
      (r) => r.handler
    ],
    [
      '重复商机创建',
      oppDup.listOpportunityDuplicateRequestsMock().filter(done),
      'handlerId',
      (r) => r.handler
    ],
    ['招投标作废', voidStore.mockVoidApplies.filter(done), 'handlerId', (r) => r.handler],
    [
      '开标结果提交',
      resultStore.mockBiddingResultSubmissions.filter(done),
      'handlerId',
      (r) => r.handler
    ],
    [
      '投标费用',
      fee
        .listAllFeeApprovalFlowsMock()
        .filter((f: any) => f.status !== '审批中' && f.nodes?.[1]?.approver)
        .map((f: any) => f.nodes[1]),
      'handlerId',
      (n) => n.approver
    ],
    [
      '合同审批',
      contractIds
        .flatMap((id) => flow.getApprovalHistoryMock(id))
        .filter((h: any) => h.result !== '待审批' && h.approver),
      'handlerId',
      (h) => h.approver
    ],
    [
      '无合同报备',
      draft
        .getBlankDraftApprovalListMock(ALL)
        .list.filter((a: any) => a.status !== '审批中' && a.handlerName),
      'handlerId',
      (a) => a.handlerName
    ],
    [
      '材料审核',
      material.listMaterialAuditRecordsMock().filter((m: any) => m.auditor),
      'auditorId',
      (m) => m.auditor
    ],
    [
      '证照借阅',
      material.getBorrowListMock(ALL).list.filter((b: any) => b.approver),
      'handlerId',
      (b) => b.approver
    ]
  ]
  for (const [label, rows, idKey, nameOf] of groups) {
    const drift = rows.filter(
      (r) =>
        r[idKey] != null && org.getUserNameByIdMock(r[idKey]) !== org.handlerBaseName(nameOf(r))
    )
    eq(drift.length, 0, `处理人编号｜${label}已有编号与处理人姓名指向同一人`)
    const missing = rows.filter((r) => r[idKey] == null)
    const missed = missing.filter(
      (r) => org.uniqueUserIdByName(org.handlerBaseName(nameOf(r))) != null
    )
    eq(missed.length, 0, `处理人编号｜${label}可按唯一姓名解析的都已补编号`)
    handlerIdMissing.push([label, missing.length, rows.length])
  }
  ok(
    handlerIdMissing.reduce((s, [, , n]) => s + n, 0) > 100,
    '处理人编号｜已处理记录总数足够（防空跑）'
  )
}

/**
 * 5b) 在途单据申请人可撤回：审批中心全部在途单，申请人编号都不为空，
 *     且申请人登录后在「我发起的」里能看到这张单（各来源列表按数据范围过滤，看得到即有数据范围）
 *     无合同报备的 applicantId 是登录账号编号，认人编号取记录上的 applicantPersonId
 */
async function probeInflightApplicantScope() {
  const org: any = await import('@/mock/organization')
  const baseline: any = await import('@/mock/auditBaseline')
  asAdmin()
  const drafts = baseline.getBaselineSpec('blankDraftApproval').records()
  const personIdOf = (t: any) =>
    t.sourceType === 'blankDraft'
      ? (drafts.find((d: any) => d.id === Number(t.sourceId))?.applicantPersonId ?? null)
      : t.applicantId
  const byKey = new Map<string, any>()
  for (const view of ['initiated', 'pending', 'handled']) {
    const res = call('GET', '/admin/crm/approval-center/list', {
      params: { view, current: '1', size: '1000' }
    }) as any
    res.records.forEach((t: any) => byKey.set(t.key, t))
  }
  const inflight = [...byKey.values()].filter((t) => t.status === '待审批')
  ok(inflight.length > 100, `在途申请人｜在途单数量 ${inflight.length}（防空跑）`)
  const noId = inflight.filter((t) => personIdOf(t) == null).map((t) => t.key)
  eq(noId.length, 0, `在途申请人｜申请人编号都不为空（缺：${noId.join(',')}）`)
  // 按申请人分组，每人只切一次登录、取一次「我发起的」
  const byPerson = new Map<number, string[]>()
  inflight.forEach((t) => {
    const pid = personIdOf(t)
    if (pid == null) return
    byPerson.set(Number(pid), [...(byPerson.get(Number(pid)) || []), t.key])
  })
  const noScope: string[] = []
  for (const [pid, keys] of byPerson) {
    const name = org.getUserNameByIdMock(pid)
    if (!name) {
      noScope.push(...keys.map((k) => `${k}(档案无编号${pid})`))
      continue
    }
    asUser({ id: pid, name })
    try {
      const mine = new Set(
        (
          call('GET', '/admin/crm/approval-center/list', {
            params: { view: 'initiated', current: '1', size: '1000' }
          }) as any
        ).records.map((t: any) => t.key)
      )
      keys.filter((k) => !mine.has(k)).forEach((k) => noScope.push(`${k}(${name})`))
    } finally {
      asAdmin()
    }
  }
  eq(noScope.length, 0, `在途申请人｜申请人对记录有数据范围（缺：${noScope.join(',')}）`)
}

/**
 * 6) 同名冒领防回退：新建一个与种子张伟同名、编号不同的人员，以他登录去撤回原张伟的单，
 *    必须被拒且状态不变；原张伟本人撤回作正向对照。覆盖标书材料（含审批中心入口）与作废申请
 *    （放在最后跑：造出重名后按唯一姓名解析张伟会变成 null）
 */
async function probeSameNameForge() {
  const org: any = await import('@/mock/organization')
  const baseline: any = await import('@/mock/auditBaseline')
  const materialMock: any = await import('@/mock/biddingMaterial')
  const biddingMock: any = await import('@/mock/bidding')
  const voidStore: any = await import('@/mock/data/biddingVoid.store')
  asAdmin()
  const oldId = org.getUserIdByNameMock('张伟')
  org.addUserMock({ name: '张伟', username: 'zhangwei_forge', departmentId: 41, positionId: 4 })
  const users = org.getUserRowsForMockAudit().filter((u: any) => u.name === '张伟')
  const newId = users.find((u: any) => u.id !== oldId)?.id
  ok(typeof newId === 'number' && newId !== oldId, '同名｜已造出编号不同的第二个张伟')
  eq(org.uniqueUserIdByName('张伟'), null, '同名｜重名后按姓名不再唯一解析')
  const OLD = { id: oldId, name: '张伟' }
  const NEW = { id: newId, name: '张伟' }

  // 「我发起的」只按申请人编号认人：新张伟看不到原张伟的单
  const initiatedKeys = (u: { id: number; name: string }) => {
    asUser(u)
    try {
      return (
        call('GET', '/admin/crm/approval-center/list', {
          params: { view: 'initiated', current: '1', size: '1000' }
        }) as any
      ).records.map((t: any) => t.key) as string[]
    } finally {
      asAdmin()
    }
  }
  const oldKeys = initiatedKeys(OLD)
  ok(oldKeys.length > 0, '同名｜原张伟「我发起的」有单（防空跑）')
  const leaked = initiatedKeys(NEW).filter((k) => oldKeys.includes(k))
  eq(leaked.length, 0, `同名｜新张伟「我发起的」看不到原张伟的单（漏出：${leaked.join(',')}）`)

  await probeSameNameHandled(OLD, NEW)

  // 标书材料：原张伟上传、待审核
  const material = baseline
    .getBaselineSpec('biddingMaterial')
    .records()
    .find((m: any) => !m.deleted && m.auditStatus === '待审核' && m.uploader === '张伟')
  ok(!!material, '同名｜找到原张伟上传的待审核材料')
  if (material) {
    eq(material.uploaderId, oldId, '同名｜材料上传人编号是原张伟')
    asUser(NEW)
    throws(
      () => materialMock.withdrawMaterialAuditMock(material.id, oldId),
      '同名｜新张伟直接撤回原张伟的材料被拒',
      '仅申请人本人可撤回'
    )
    throws(
      () =>
        call('POST', '/admin/crm/approval-center/handle', {
          data: { sourceType: 'materialAudit', sourceId: material.id, action: 'withdraw' }
        }),
      '同名｜新张伟经审批中心撤回原张伟的材料被拒',
      '仅申请人本人可撤回'
    )
    eq(material.auditStatus, '待审核', '同名｜冒撤后材料仍待审核')
    asUser(OLD)
    materialMock.withdrawMaterialAuditMock(material.id, 0)
    eq(material.auditStatus, '已撤回', '同名｜原张伟本人撤回材料成功')
  }

  // 作废申请：原张伟发起、审批中
  const apply = voidStore.mockVoidApplies.find(
    (a: any) => a.applicant === '张伟' && a.status === '审批中'
  )
  ok(!!apply, '同名｜找到原张伟发起的在途作废申请')
  if (apply) {
    eq(apply.applicantId, oldId, '同名｜作废申请人编号是原张伟')
    const state = () => voidStore.deriveVoidState(apply.targetType, apply.targetId).voidStatus
    asUser(NEW)
    throws(
      () => biddingMock.withdrawVoidMock(apply.targetType, apply.targetId, oldId),
      '同名｜新张伟撤回原张伟的作废申请被拒',
      '仅申请人本人可撤回'
    )
    eq(state(), '作废审批中', '同名｜冒撤后作废申请仍在审批中')
    // 正向对照：种子把张伟的申请挂在他数据范围外的项目上，临时把项目负责人转给原张伟，跑完还原
    const bidding = baseline
      .getBaselineSpec('bidding')
      .records()
      .find((b: any) => b.id === Number(apply.biddingId))
    const prev = { ownerId: bidding?.ownerId, ownerName: bidding?.ownerName }
    if (bidding) Object.assign(bidding, { ownerId: oldId, ownerName: '张伟' })
    try {
      asUser(OLD)
      biddingMock.withdrawVoidMock(apply.targetType, apply.targetId, 0)
    } finally {
      if (bidding) Object.assign(bidding, prev)
    }
    eq(apply.status, '已撤回', '同名｜原张伟本人撤回作废申请成功')
  }
  asAdmin()
}

/**
 * 6b) 「我已审批」只按处理人编号认人：报备审批人临时配成原张伟，郑十发起两单——
 *    一单原张伟本人处理、一单超管代审（处理人文本「超级管理员（代 张伟）」）。
 *    原张伟「我已审批」看得到本人处理的、看不到代审的；同名的新张伟两单都看不到；超管看得到代审的
 */
async function probeSameNameHandled(
  OLD: { id: number; name: string },
  NEW: { id: number; name: string }
) {
  const approverMock: any = await import('@/mock/approverConfig')
  const node = approverMock.mockApproverConfigs
    .find((c: any) => c.flowKey === 'blankDraft')
    .nodes.find((n: any) => n.nodeName === '审批')
  const prev = { approverId: node.approverId, approverName: node.approverName }
  const apply = (tag: string) =>
    call('POST', '/admin/crm/contract/blank-draft-approval/apply', {
      data: {
        applyContent: `探针同名已审批-${tag}`,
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
    }) as any
  let self: any
  let proxy: any
  Object.assign(node, { approverId: OLD.id, approverName: OLD.name })
  try {
    asUser(OWNER)
    self = apply('本人处理')
    proxy = apply('超管代审')
  } finally {
    Object.assign(node, prev)
    asAdmin()
  }
  eq(self?.approverId, OLD.id, '同名已审批｜申请单审批人是原张伟')
  if (!self || !proxy) return
  asUser(OLD)
  centerHandle('blankDraft', self.id, OLD.id)
  asAdmin()
  centerHandle('blankDraft', proxy.id, 1)
  const rec = (id: number) =>
    call('GET', `/admin/crm/contract/blank-draft-approval/detail/${id}`) as any
  eq(rec(self.id).handlerId, OLD.id, '同名已审批｜本人处理记原张伟编号')
  eq(rec(proxy.id).handlerName, '超级管理员（代 张伟）', '同名已审批｜代审处理人文本')
  eq(rec(proxy.id).handlerId, 1, '同名已审批｜代审记超管本人编号')
  const handledIds = (u: { id: number; name: string }) => {
    asUser(u)
    try {
      return center('handled', u.id, 'blankDraft').map((t) => Number(t.sourceId))
    } finally {
      asAdmin()
    }
  }
  const oldHandled = handledIds(OLD)
  ok(oldHandled.includes(self.id), '同名已审批｜原张伟「我已审批」看到本人处理的单')
  ok(!oldHandled.includes(proxy.id), '同名已审批｜原张伟「我已审批」看不到超管代审的单')
  const newHandled = handledIds(NEW)
  ok(
    !newHandled.includes(self.id) && !newHandled.includes(proxy.id),
    '同名已审批｜同名不同编号的新张伟「我已审批」看不到原张伟处理过的单'
  )
  ok(
    handledIds({ id: 1, name: '超级管理员' }).includes(proxy.id),
    '同名已审批｜超管「我已审批」看到自己代审的单'
  )
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  await probePremise()
  probeBiddingInit()
  await probeBlankDraft()
  probeNoLeak()
  await probeWithdrawForge()
  await probeIdBackfill()
  // 须在 probeSameNameForge 之前：造出重名后原张伟按姓名解析不再唯一
  await probeHandlerIdBackfill()
  await probeInflightApplicantScope()
  await probeSameNameForge()
  asAdmin()
  out(
    `补编号后仍缺处理人编号（模块 缺/已处理）：${handlerIdMissing
      .map(([label, miss, total]) => `${label} ${miss}/${total}`)
      .join('；')}`
  )
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 25) out(`  ✗ 断言数 ${asserted} 低于阈值 25，探针疑似空跑`)
  process.exit(failures.length || asserted < 25 ? 1 : 0)
}
main()
