// 收入合同重构探针（状态机 / 挂靠规则 / 派生字段 / 种子合法性）
//
// 为什么必须实跑：mock/contract.ts、contractFlow.ts 全 @ts-nocheck，
// 状态值写错、守卫漏判、派生字段算错都不会被 vue-tsc / eslint 捕获。
// 写端点会改内存种子，故每段都新建合同自给自足，不依赖其他段的副作用。

import { boot, completeContractBase } from './entry'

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

function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
/** 期望抛错：返回错误文案；未抛错记失败 */
function throws(fn: () => unknown, label: string, includes?: string): string {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
    return ''
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes)) {
      failures.push(`${label}｜错误文案不含「${includes}」：${msg}`)
    } else passed++
    return msg
  }
}

const detail = (id: number) => call('GET', `/admin/crm/contract/detail/${id}`)
const current = (id: number) => call('GET', `/admin/crm/contract/approval/current/${id}`)

// 必填齐全的新建合同基线负载（main 中 boot 后取）
let completeBase: Record<string, unknown> = {}

/** 新建一份独立单项合同（未提交） */
function create(patch: Record<string, unknown> = {}): number {
  const res = call('POST', '/admin/crm/contract/add', {
    data: {
      // 必填齐全的基线（主体/部门/项目/交付信息等），送审才能过完整性校验
      ...completeBase,
      contractType: '单项合同',
      name: '探针合同',
      renewFlag: '新签',
      amount: 1000000,
      grossProfit: 123456,
      renewMode: '无',
      effectiveDate: '2026-01-01',
      expiryDate: '2026-12-31',
      deliveryCategory: '支撑型/自营型',
      terms: '服务内容：探针',
      ...patch
    }
  })
  return typeof res === 'number' ? res : res?.id
}

/** 把在途审批逐节点处理完 */
function runApproval(id: number, result: '通过' | '驳回' = '通过') {
  let task = current(id)
  let guard = 0
  while (task && guard++ < 10) {
    call('POST', `/admin/crm/contract/approval/handle/${task.id}`, {
      data: { result, comment: '探针意见' }
    })
    if (result === '驳回') break
    task = current(id)
  }
}
const POST = (url: string, data: unknown = {}) => call('POST', url, { data })
/** 档案归档：提交即归档，不走审批；归档人取合同上的归档人，提交方无需传 */
const archive = (id: number, archiveType: '原件' | '扫描件') =>
  POST('/admin/crm/contract/archive/apply', {
    contractId: id,
    archiveType,
    // 原件填原件数量与是否复印件；扫描件须带附件
    ...(archiveType === '原件'
      ? { paperCount: 2, copyFlag: '是' }
      : { attachments: ['探针扫描件.pdf'] })
  })

// ==================== 1. 种子合法性 ====================
function checkSeeds() {
  const { CONTRACT_TYPES, CONTRACT_STATUSES, checkContractParent } = rules
  const list = call('GET', '/admin/crm/contract/list', { params: { page: 1, pageSize: 999 } }).list
  stats.seeds = list.length
  const byId = new Map(list.map((c: any) => [c.id, c]))
  for (const c of list) {
    ok(CONTRACT_TYPES.includes(c.contractType), `种子#${c.id} 类型非法：${c.contractType}`)
    ok(CONTRACT_STATUSES.includes(c.status), `种子#${c.id} 状态非法：${c.status}`)
    const parent: any = c.parentId == null ? null : byId.get(c.parentId)
    eq(checkContractParent(c.contractType, parent?.contractType ?? null), '', `种子#${c.id} 挂靠`)
    ok(!('legalReview' in c) && !('contractRelation' in c), `种子#${c.id} 残留废弃字段`)
    ok(
      c.amount == null || c.amount === 0 || c.amount >= 1000,
      `种子#${c.id} 金额疑似仍为万元：${c.amount}`
    )
    // 归档状态与标记一致：扫描件已归档 ⇒ archiveScan=是
    if (c.status === '扫描件已归档') eq(c.archiveScan, '是', `种子#${c.id} 扫描件已归档但标记为否`)
    if (c.pendingAction) {
      ok(rules.PENDING_ACTIONS.includes(c.pendingAction), `种子#${c.id} pendingAction 非法`)
      ok(!!current(c.id), `种子#${c.id} 有在审标记却无在途审批单`)
    }
    if (c.renewMode === '自动顺延一次') ok(c.renewMonths > 0, `种子#${c.id} 顺延月数缺失`)
    else eq(c.renewMonths, null, `种子#${c.id} 非顺延却有月数`)
  }
  stats.seedTypes = new Set(list.map((c: any) => c.contractType)).size
  stats.seedStatuses = new Set(list.map((c: any) => c.status)).size
}

// ==================== 2. 合同审批主流程 ====================
function checkApprovalFlow() {
  const id = create()
  eq(detail(id).status, '未提交', '新建状态')
  POST(`/admin/crm/contract/submit-approval/${id}`)
  eq(detail(id).status, '已提交', '提交后状态')
  throws(
    () => call('PUT', '/admin/crm/contract/update', { data: { id, name: 'x' } }),
    '已提交不可编辑',
    '不可编辑'
  )
  const task = current(id)
  eq(task?.nodes?.join('>'), '部门经理>法务>总经理', '审批节点含法务固定节点')
  POST(`/admin/crm/contract/approval/handle/${task.id}`, { result: '通过' })
  eq(detail(id).status, '审批中', '首节点处理后进入审批中')
  POST(`/admin/crm/contract/approval/handle/${task.id}`, { result: '通过' })
  eq(detail(id).status, '审批中', '中间节点不改状态')
  POST(`/admin/crm/contract/approval/handle/${task.id}`, { result: '通过' })
  eq(detail(id).status, '审批通过', '末节点通过')
  eq(current(id), null, '流程结束后无在途审批')

  // 驳回 → 可编辑 → 再提交
  const id2 = create()
  POST(`/admin/crm/contract/submit-approval/${id2}`)
  throws(
    () => POST(`/admin/crm/contract/approval/handle/${current(id2).id}`, { result: '驳回' }),
    '驳回无意见',
    '意见'
  )
  runApproval(id2, '驳回')
  eq(detail(id2).status, '已驳回', '驳回后状态')
  call('PUT', '/admin/crm/contract/update', { data: { id: id2, name: '探针合同-改' } })
  eq(detail(id2).name, '探针合同-改', '已驳回可编辑')
  POST(`/admin/crm/contract/submit-approval/${id2}`)
  eq(detail(id2).status, '已提交', '驳回后可重新提交')
  throws(() => POST(`/admin/crm/contract/submit-approval/${id2}`), '重复提交', '审批')
}
// ==================== 3. 流程作废 / 合同作废 / 合同终止 / 归档 ====================
function checkVoidTerminateArchive() {
  // 流程作废：未提交可、审批通过不可
  const a = create()
  POST(`/admin/crm/contract/process-void/${a}`, { voidReason: 1 })
  eq(detail(a).status, '流程作废', '未提交可流程作废')
  const b = create()
  POST(`/admin/crm/contract/submit-approval/${b}`)
  throws(
    () => POST(`/admin/crm/contract/process-void/${b}`, { voidReason: 1 }),
    '已提交不可流程作废',
    '流程作废'
  )
  runApproval(b)
  throws(
    () => POST(`/admin/crm/contract/process-void/${b}`, { voidReason: 1 }),
    '审批通过不可流程作废'
  )

  // 合同作废：审批期间状态不变，只挂 pendingAction；驳回清标记
  POST(`/admin/crm/contract/apply-void/${b}`, { voidReason: 2, voidReasonDesc: '探针' })
  eq(detail(b).status, '审批通过', '作废审批中状态保持')
  eq(detail(b).pendingAction, '作废审批中', '作废审批中标记')
  throws(
    () => POST(`/admin/crm/contract/apply-terminate/${b}`, { terminateReason: 'x' }),
    '在途时不可再发起终止'
  )
  runApproval(b, '驳回')
  eq(detail(b).pendingAction, null, '作废驳回清标记')
  eq(detail(b).status, '审批通过', '作废驳回状态保持')
  POST(`/admin/crm/contract/apply-void/${b}`, { voidReason: 2 })
  runApproval(b)
  eq(detail(b).status, '合同作废', '作废通过')
  eq(detail(b).pendingAction, null, '作废通过清标记')

  // 原件归档只回写标记不改状态；扫描件归档改状态
  const c = create()
  POST(`/admin/crm/contract/submit-approval/${c}`)
  runApproval(c)
  archive(c, '原件')
  eq(detail(c).status, '审批通过', '原件归档不改状态')
  eq(detail(c).archiveOriginal, '是', '原件归档回写标记')
  throws(
    () => POST(`/admin/crm/contract/apply-void/${c}`, { voidReason: 1 }),
    '已归档不可作废',
    '请走合同终止流程'
  )
  throws(() => archive(c, '原件'), '原件不可重复归档', '该合同原件已归档')
  archive(c, '扫描件')
  eq(detail(c).status, '扫描件已归档', '扫描件归档改状态')
  eq(detail(c).archiveScan, '是', '扫描件归档回写标记')

  // 已归档只能终止
  throws(() => POST(`/admin/crm/contract/apply-terminate/${c}`, {}), '终止原因必填', '终止原因')
  POST(`/admin/crm/contract/apply-terminate/${c}`, { terminateReason: '探针终止' })
  eq(detail(c).status, '扫描件已归档', '终止审批中状态保持')
  eq(detail(c).pendingAction, '终止审批中', '终止审批中标记')
  runApproval(c)
  eq(detail(c).status, '合同终止', '终止通过')
  throws(
    () => POST(`/admin/crm/contract/apply-terminate/${c}`, { terminateReason: 'x' }),
    '已终止不可再终止'
  )

  // 未审批通过不可归档
  const d = create()
  throws(
    () => POST('/admin/crm/contract/archive/apply', { contractId: d, archiveType: '原件' }),
    '未通过不可归档',
    '审批通过'
  )

  // 作废与归档互斥：已归档不可作废、作废在途不可归档，否则作废通过后会出现「已归档 + 合同作废」
  const e = create()
  POST(`/admin/crm/contract/submit-approval/${e}`)
  runApproval(e)
  archive(e, '扫描件')
  // 档案归档提交即归档，不产生在途审批单；作废入口被「已归档」拦下
  eq(current(e), null, '扫描件归档后无在途审批')
  throws(
    () => POST(`/admin/crm/contract/apply-void/${e}`, { voidReason: 1 }),
    '扫描件已归档不可作废',
    '请走合同终止流程'
  )
  const f = create()
  POST(`/admin/crm/contract/submit-approval/${f}`)
  runApproval(f)
  POST(`/admin/crm/contract/apply-void/${f}`, { voidReason: 1 })
  // 作废审批单在途：归档入口按在途标记拦下
  throws(() => archive(f, '扫描件'), '作废在途不可归档', '作废审批中，不能发起归档')
  // 末节点复核：绕过入口直接写归档标记，模拟脏数据，作废通过必须被拦且不留半改状态
  contractMock.findContractMock(f).archiveScan = '是'
  throws(() => runApproval(f), '已归档作废末节点被拦', '请走合同终止')
  eq(detail(f).status, '审批通过', '末节点被拦状态不变')
  eq(detail(f).pendingAction, '作废审批中', '末节点被拦标记保留')
  ok(!!current(f), '末节点被拦审批单仍在途')
}

// ==================== 4. 挂靠规则与派生字段 ====================
function checkParentAndDerived() {
  const frame = create({ contractType: '框架合同', amount: 5000000 })
  const single = create({ contractType: '单项合同' })
  throws(() => create({ contractType: '子合同' }), '子合同必须关联主合同', '必须关联')
  throws(
    () => create({ contractType: '子合同', parentId: single }),
    '子合同不能挂单项合同',
    '只能挂靠'
  )
  throws(
    () => create({ contractType: '单项合同', parentId: frame }),
    '独立类型不能挂靠',
    '独立签订'
  )
  const sub = create({ contractType: '子合同', parentId: frame })
  const order = create({ contractType: '订单', parentId: sub })
  ok(!!order, '订单可挂子合同')
  eq(detail(sub).parentName, '探针合同', '主合同名称派生')
  ok(String(detail(sub).parentCode || '').length > 0, '主合同编号派生')
  // 有下级时不可改成不可被挂靠的类型
  throws(
    () =>
      call('PUT', '/admin/crm/contract/update', {
        data: { id: frame, contractType: '订单', parentId: sub }
      }),
    '有下级不可改类型'
  )

  // 含增补合计：只算审批通过的增补
  const s1 = create({ contractType: '增补', parentId: frame, amount: 300000 })
  eq(detail(frame).totalWithSupplement, 5000000, '未通过的增补不计入')
  POST(`/admin/crm/contract/submit-approval/${s1}`)
  runApproval(s1)
  eq(detail(frame).totalWithSupplement, 5300000, '通过的增补计入含增补合计')

  // 顺延月数：自动顺延一次必填，其他方式置空
  throws(() => create({ renewMode: '自动顺延一次' }), '顺延月数必填', '顺延月数')
  const r = create({ renewMode: '自动顺延一次', renewMonths: 6 })
  eq(detail(r).renewMonths, 6, '顺延月数落库')
  const r2 = create({ renewMode: '无', renewMonths: 6 })
  eq(detail(r2).renewMonths, null, '非顺延忽略月数')

  // 写入白名单：状态不能经表单改写
  const w = create({ status: '审批通过', archiveScan: '是', pendingAction: '作废审批中' })
  eq(detail(w).status, '未提交', '新建忽略传入状态')
  eq(detail(w).archiveScan, '否', '新建忽略传入归档标记')
  eq(detail(w).pendingAction, null, '新建忽略传入在审标记')

  // 毛利率口径
  eq(rules.calcGrossProfitRate(1000000, 123456), '12.35%', '毛利率四舍五入两位')
  eq(rules.calcGrossProfitRate(0, 1), '', '金额为0毛利率为空')
}

// ==================== 5. 疑点修复：审批人配置 / 归档 / 批量归档 / 报备审批人 ====================
let auditMock: any
let approverMock: any
const asUser = (name: string, id: number) => auditMock.setAuditOperator(name, id)
/** 按 id 取归档记录（归档列表端点；提交即归档，记录无审批状态） */
const archiveRecord = (archiveId: number) =>
  call('GET', '/admin/crm/contract/archive/list', {
    params: { page: 1, pageSize: 9999 }
  }).list.find((a: any) => a.id === archiveId)
// 审批人后续接入公司 BPM，原型无「审批人设置」页与修改接口：探针直接改固定默认值来验证「只认节点审批人」
const setApprover = (nodeName: string, approverId: number) => {
  const node = approverMock.mockApproverConfigs
    .find((c: any) => c.flowKey === 'contract')
    .nodes.find((n: any) => n.nodeName === nodeName)
  node.approverId = approverId
}
function checkApproverConfig() {
  // 合同审批「部门经理」节点换成李四：非指定人被拒，本人可处理，记录写本人；超管代审记「代 XX」
  setApprover('部门经理', 3)
  // 审批前先过数据范围（本人/上级/超管）：合同由王五经办，其部门上级李四可见，王五本人又不是审批人
  asUser('王五', 4)
  const id = create({ name: '探针审批人配置' })
  POST(`/admin/crm/contract/submit-approval/${id}`)
  const task = current(id)
  throws(
    () => POST(`/admin/crm/contract/approval/handle/${task.id}`, { result: '通过' }),
    '非审批人被拒',
    '仅指定审批人'
  )
  asUser('李四', 3)
  POST(`/admin/crm/contract/approval/handle/${task.id}`, { result: '通过' })
  asUser('超级管理员', 1)
  eq(current(id)?.currentNode, '法务', '本人通过后推进到法务')
  const hist = call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'contract', entityId: id }
  }).find((f: any) => f.category === '合同审批')
  eq(hist?.nodes?.[0]?.approver, '李四', '审批记录写实际处理人')
  // 法务节点换成李四，再由超管代审，记「代」
  setApprover('法务', 3)
  POST(`/admin/crm/contract/approval/handle/${task.id}`, { result: '通过' })
  const hist2 = call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'contract', entityId: id }
  }).find((f: any) => f.category === '合同审批')
  eq(hist2?.nodes?.[1]?.approver, '超级管理员（代 李四）', '超管代审记「代 XX」')
  setApprover('部门经理', 1)
  setApprover('法务', 1)
}
function checkArchiveFixes() {
  const id = create({ name: '探针归档' })
  POST(`/admin/crm/contract/submit-approval/${id}`)
  runApproval(id)
  // 归档人取合同上的归档人（档案 3 = 李四），提交方传入的 archivistId 不起作用
  contractMock.findContractMock(id).archivistId = 3
  const originalPayload = {
    contractId: id,
    archiveType: '原件',
    paperCount: 1,
    copyFlag: '是',
    archivistId: 1
  }
  const rec = POST('/admin/crm/contract/archive/apply', originalPayload)
  eq(rec.archivistName, '李四', '归档人取合同上的归档人、不认提交方')
  eq(rec.applicant, '超级管理员', '操作人取登录人')
  // 提交即归档：不产生审批单、不挂在途标记，立即回写合同
  eq(current(id), null, '原件归档提交后无在途审批')
  eq(detail(id).pendingAction ?? null, null, '原件归档不挂在途标记')
  eq(detail(id).archiveOriginal, '是', '提交后立即回写原件标记')
  eq(detail(id).archiveStatus, '已归档', '提交后归档状态为已归档')
  throws(
    () => POST('/admin/crm/contract/archive/apply', originalPayload),
    '同类已归档重复提交被拒',
    '原件已归档'
  )
  // 合同改了归档人，已有归档记录上的归档人仍是提交时的人
  contractMock.findContractMock(id).archivistId = 1
  eq(archiveRecord(rec.id)?.archivistName, '李四', '归档记录上的归档人固定为提交时的人')
  // 重新归档：不能改类型；按新内容覆盖登记信息
  const reUrl = `/admin/crm/contract/archive/re-archive/${rec.id}`
  throws(
    () => POST(reUrl, { archiveType: '扫描件', attachments: ['探针扫描件.pdf'] }),
    '重新归档改类型被拒',
    '不能修改归档类型'
  )
  POST(reUrl, { archiveType: '原件', paperCount: 3, copyFlag: '是' })
  eq(archiveRecord(rec.id)?.paperCount, 3, '重新归档覆盖原件数量')
  eq(current(id), null, '重新归档不产生在途审批')
  // 批量归档：识别不落库；提交即归档，立即回写扫描件标记并推进状态
  const code = detail(id).code
  const r = POST('/admin/crm/contract/archive/batch-recognize', {
    fileNames: [`${code}扫描件.pdf`, '无编号.pdf']
  })
  eq(r.matched, 1, '按编号匹配到 1 份')
  eq(r.failures?.[0]?.reason, '未识别到合同编号', '失败附原因')
  eq(detail(id).archiveScan === '是', false, '识别不落库')
  const batchBody = { archiveType: '扫描件', items: r.items }
  const [batchRecId] = POST('/admin/crm/contract/archive/batch-confirm', batchBody)
  ok(!!archiveRecord(batchRecId), '批量归档记录已落库')
  eq(current(id), null, '批量归档不产生在途审批')
  const after = detail(id)
  eq(after.archiveScan, '是', '批量提交后立即回写扫描件标记')
  eq(after.status, '扫描件已归档', '批量提交后推进状态')
  throws(
    () => POST('/admin/crm/contract/archive/batch-confirm', batchBody),
    '扫描件已归档后重复批量归档被拒',
    '该合同扫描件已归档'
  )
  // 删除归档记录：按剩余记录回写合同标记，扫描件删光后状态退回审批通过
  POST(`/admin/crm/contract/archive/delete/${batchRecId}`)
  eq(detail(id).archiveScan, '否', '删除扫描件记录后回写扫描件标记')
  eq(detail(id).status, '审批通过', '删除扫描件记录后状态退回审批通过')
  POST(`/admin/crm/contract/archive/delete/${rec.id}`)
  eq(detail(id).archiveOriginal, '否', '删除原件记录后回写原件标记')
  eq(detail(id).archiveStatus, '待归档', '记录删光后归档状态为待归档')
}
function checkBlankDraft() {
  const base = {
    applyContent: '探针报备',
    applyItem: '无合同报备',
    expectedSignDate: '2026-12-01',
    unsignedReason: '探针',
    businessContent: 'x',
    ourSignSubject: 'x',
    partnerSignSubject: 'x',
    invoiceContent: 'x',
    invoiceTaxRate: '6%',
    taxMgmtFeeStandard: 'x',
    settleMode: 'x',
    needAdvance: '否'
  }
  // 审批前先过数据范围（本人/上级/超管）：申请人王五，审批人取其部门上级李四，二者都能看到该报备
  asUser('王五', 4)
  // 审批人取固定默认值（超管），请求体自带的审批人不认
  const applyUrl = '/admin/crm/contract/blank-draft-approval/apply'
  const recDefault = POST(applyUrl, { ...base, approverId: 3 })
  eq(recDefault.approver, '超级管理员', '报备审批人取默认值、不认请求体')
  // 下面验「只认节点审批人」：把默认值临时换成李四（同合同 setApprover 做法）
  const blankFlow = approverMock.mockApproverConfigs.find((c: any) => c.flowKey === 'blankDraft')
  const blankNode = blankFlow.nodes[0]
  blankNode.approverId = 3
  const rec = POST(applyUrl, base)
  blankNode.approverId = 1
  eq(rec.applicant, '王五', '报备申请人取登录人')
  eq(rec.approver, '李四', '审批人取档案姓名')
  const flows = call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'blankDraftApproval', entityId: rec.id }
  })
  eq(flows.length, 1, '新报备有审批流程')
  throws(
    () => POST(`/admin/crm/contract/blank-draft-approval/handle/${rec.id}`, { result: '通过' }),
    '报备页非审批人被拒',
    '仅指定审批人'
  )
  asUser('李四', 3)
  POST(`/admin/crm/contract/blank-draft-approval/handle/${rec.id}`, {
    result: '通过',
    comment: '探针同意'
  })
  asUser('超级管理员', 1)
  const node = call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'blankDraftApproval', entityId: rec.id }
  })[0]?.nodes?.[1]
  eq(node?.comment, '探针同意', '审批意见写进审批记录')
  eq(node?.approver, '李四', '审批记录写处理人')
}

// ==================== 6. 关联招投标项目「无」（新增/编辑/送审/批量起拟同口径） ====================
async function checkBiddingNone() {
  // 选「无」：表单哨兵值经 toPayload 转为 null，服务端新增可提交，送审完整性不判缺项
  const { toPayload } = await import('@/views/contract/shared/contractFormModel')
  const { NO_BIDDING_VALUE } = await import('@/views/contract/shared/contractBiddingOptions')
  const extra = { customerName: '', signSubjectName: '', ownerId: 1, ownerName: '超级管理员' }
  const payload = toPayload({ biddingId: NO_BIDDING_VALUE as any }, extra, {})
  eq(payload.biddingId, null, '[无] 表单选「无」提交负载 biddingId=null')
  const id = create({ biddingId: payload.biddingId })
  eq(detail(id).biddingId ?? null, null, '[无] 选「无」新增成功且不关联项目')
  POST(`/admin/crm/contract/submit-approval/${id}`)
  eq(detail(id).status, '已提交', '[无] 选「无」送审不被完整性拦截')
  // 编辑：已关联项目的草稿改选「无」可保存；「无」文案/哨兵值直传服务端也归一为 null
  const id2 = create()
  ok(detail(id2).biddingId != null, '[无] 基线草稿已关联项目')
  call('PUT', '/admin/crm/contract/update', { data: { id: id2, biddingId: NO_BIDDING_VALUE } })
  eq(detail(id2).biddingId ?? null, null, '[无] 编辑改选「无」保存为不关联')
  eq(
    detail(create({ biddingId: '无' })).biddingId ?? null,
    null,
    '[无] 服务端「无」文案归一为 null'
  )
  throws(() => create({ biddingId: 'abc' }), '[无] 非法项目取值被拒', '取值非法')
  // 选具体项目仍须「未作废且已中标」：把基线已中标项目经真实作废入口作废（结果仍为已中标），测完恢复
  const { getBiddingState } = await import('@/mock/biddingEditGuard')
  const wonId = completeBase.biddingId as number
  POST(`/admin/crm/bidding/void/${wonId}`)
  const st: any = getBiddingState(wonId)
  ok(st?.voided === true && st?.bidResult === '已中标', '[无] 样本项目已作废且结果仍为已中标')
  throws(() => create({ biddingId: wonId }), '[无] 新增选已作废中标项目被拒', '已作废')
  const id3 = create({ biddingId: null })
  throws(
    () => call('PUT', '/admin/crm/contract/update', { data: { id: id3, biddingId: wonId } }),
    '[无] 编辑改选已作废中标项目被拒',
    '已作废'
  )
  POST(`/admin/crm/bidding/restore/${wonId}`)
  eq((getBiddingState(wonId) as any)?.voided, false, '[无] 样本项目已恢复')
  // 批量起拟：该列必填，填「无」通过且不关联；空值仍报必填
  const imp: any = await import('@/views/contract/draft/importConfig')
  const field = (await imp.loadContractImportFields()).find((f: any) => f.prop === 'biddingRef')
  eq(field?.required, true, '[无] 批量起拟关联招投标项目列必填')
  await imp.preloadContractRefs([])
  const rowErrors = (ref: string) => {
    const p: Record<string, unknown> = { biddingRef: ref, contractType: '单项合同' }
    const errs: string[] = imp.enrichContractRow(p, {}) as string[]
    return { p, bidErrs: errs.filter((e) => e.includes('招投标')) }
  }
  const none = rowErrors('无')
  eq(none.bidErrs.join('；'), '', '[无] 批量起拟填「无」无招投标错误')
  eq(none.p.biddingId, null, '[无] 批量起拟填「无」biddingId=null')
  ok(
    rowErrors('').bidErrs.some((e) => e.includes('请填写关联招投标项目')),
    '[无] 批量起拟空值报必填'
  )
}

// ==================== 7. 归档不锁合同，在途审批拦归档 ====================
const ALL_PAGE = { page: 1, pageSize: 9999 }
const listAll = () => call('GET', '/admin/crm/contract/list', { params: ALL_PAGE }).list
function checkArchivePendingLock() {
  const { canApplyVoid, canApplyTerminate } = rules
  const effective = () => {
    const id = create()
    POST(`/admin/crm/contract/submit-approval/${id}`)
    runApproval(id)
    return id
  }
  // 归档提交即归档：不产生审批单、不挂在途标记；已归档后作废入口关闭、终止入口仍可用
  const a = effective()
  archive(a, '原件')
  const d = detail(a)
  eq(current(a), null, '[归档] 原件归档后无在途审批')
  eq(d.pendingAction ?? null, null, '[归档] 原件归档后详情不挂在途标记')
  const row = listAll().find((c: any) => c.id === a)
  eq(row?.pendingAction ?? null, null, '[归档] 原件归档后列表行不挂在途标记')
  ok(!canApplyVoid(d), '[归档] 已归档后作废入口不可用')
  ok(canApplyTerminate(d), '[归档] 已归档后终止入口可用')
  // 变更/顺延/作废/终止任一在途：单条归档与批量归档都被拦，提示带在途类型
  const b = effective()
  const bContract = contractMock.findContractMock(b)
  const bCode = detail(b).code
  // try/finally 保证循环中途异常时也复位在途标记，不污染后续断言
  try {
    for (const pending of ['作废审批中', '终止审批中', '变更审批中', '顺延审批中']) {
      bContract.pendingAction = pending
      throws(
        () => archive(b, '原件'),
        `[归档] ${pending}时单条归档被拒`,
        `合同${pending}，不能发起归档`
      )
      throws(
        () =>
          POST('/admin/crm/contract/archive/batch-confirm', {
            archiveType: '扫描件',
            items: [{ contractId: b, fileName: `${bCode}扫描件.pdf` }]
          }),
        `[归档] ${pending}时批量归档被拒`,
        `${bCode}：合同${pending}`
      )
    }
  } finally {
    bContract.pendingAction = null
  }
  eq(detail(b).archiveOriginal === '是', false, '[归档] 在途被拒时不回写原件标记')
  eq(detail(b).archiveScan === '是', false, '[归档] 在途被拒时不回写扫描件标记')
  // 任一审批在途：已有归档记录的重新归档与删除同样被拦，记录与合同归档标记、状态均不变
  const r = effective()
  const rRec = archive(r, '扫描件')
  const rContract = contractMock.findContractMock(r)
  const reArchiveBody = { archiveType: '扫描件', attachments: ['探针扫描件-重新归档.pdf'] }
  // try/finally 保证循环中途异常时也复位在途标记，不污染后续断言
  try {
    for (const pending of ['作废审批中', '终止审批中', '变更审批中', '顺延审批中']) {
      rContract.pendingAction = pending
      throws(
        () => POST(`/admin/crm/contract/archive/re-archive/${rRec.id}`, reArchiveBody),
        `[归档] ${pending}时重新归档被拒`,
        `合同${pending}，不能重新归档`
      )
      throws(
        () => POST(`/admin/crm/contract/archive/delete/${rRec.id}`),
        `[归档] ${pending}时删除归档记录被拒`,
        `合同${pending}，不能删除归档记录`
      )
    }
  } finally {
    rContract.pendingAction = null
  }
  ok(!!archiveRecord(rRec.id), '[归档] 在途被拒后归档记录仍在')
  eq(detail(r).archiveScan, '是', '[归档] 在途被拒后扫描件标记不变')
  eq(detail(r).status, '扫描件已归档', '[归档] 在途被拒后合同状态不变')
  // 在途解除后两项操作恢复可用
  POST(`/admin/crm/contract/archive/re-archive/${rRec.id}`, reArchiveBody)
  eq(detail(r).status, '扫描件已归档', '[归档] 在途解除后重新归档成功且状态不变')
  POST(`/admin/crm/contract/archive/delete/${rRec.id}`)
  ok(!archiveRecord(rRec.id), '[归档] 在途解除后删除归档记录成功')
  eq(detail(r).status, '审批通过', '[归档] 在途解除后删除扫描件记录状态退回审批通过')
  // 已终止合同可发起原件归档（ARCHIVABLE_STATUSES 含合同终止），提交即回写、状态不变
  const t = effective()
  POST(`/admin/crm/contract/apply-terminate/${t}`, { terminateReason: '探针终止后归档' })
  runApproval(t)
  eq(detail(t).status, '合同终止', '[归档] 样本合同已终止')
  archive(t, '原件')
  eq(current(t), null, '[归档] 已终止合同原件归档无在途审批')
  eq(detail(t).archiveOriginal, '是', '[归档] 已终止合同原件归档立即回写')
  eq(detail(t).status, '合同终止', '[归档] 已终止合同归档后状态不变')
  archive(t, '扫描件')
  eq(detail(t).archiveScan, '是', '[归档] 已终止合同扫描件归档立即回写')
  eq(detail(t).status, '合同终止', '[归档] 已终止合同扫描件归档后状态仍为合同终止')
  // 全部合同（种子 + 本段新建）：不再有归档类在途审批单，也不再出现「归档审批中」标记
  const allContracts = listAll()
  ok(allContracts.length > 0, '[归档] 合同列表非空（防止下方否定断言空跑）')
  const archiveFlows = ['合同归档', '归档作废', '恢复归档有效']
  ok(
    !allContracts.some((c: any) => archiveFlows.includes(current(c.id)?.flowType)),
    '[归档] 全部合同无归档类在途审批单'
  )
  ok(
    !allContracts.some((c: any) => c.pendingAction === '归档审批中'),
    '[归档] 全部合同无「归档审批中」标记'
  )
}

const stats = { seeds: 0, seedTypes: 0, seedStatuses: 0 }
let rules: any
let contractMock: any

async function main() {
  reg = await boot()
  completeBase = await completeContractBase(call)
  rules = await import('@/config/contractRules')
  // boot 已加载 mock/index，此处再取单模块不会撞 TDZ
  contractMock = await import('@/mock/contract')
  auditMock = await import('@/mock/auditLog')
  approverMock = await import('@/mock/approverConfig')
  for (const [name, fn] of [
    ['种子', checkSeeds],
    ['审批主流程', checkApprovalFlow],
    ['作废终止归档', checkVoidTerminateArchive],
    ['挂靠与派生', checkParentAndDerived],
    ['审批人配置', checkApproverConfig],
    ['归档与批量归档', checkArchiveFixes],
    ['报备审批人', checkBlankDraft],
    ['关联招投标项目无', checkBiddingNone],
    ['归档与在途互斥', checkArchivePendingLock]
  ] as const) {
    try {
      await fn()
    } catch (e: any) {
      failures.push(`[${name}段崩溃] ${e?.message || e}`)
    }
  }
  out(`种子合同：${stats.seeds}｜类型覆盖：${stats.seedTypes}/7｜状态覆盖：${stats.seedStatuses}/9`)
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  const empty = asserted < 200
  if (empty) out(`[空跑警告] 断言数 ${asserted} < 200，本次结果不可采信`)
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
