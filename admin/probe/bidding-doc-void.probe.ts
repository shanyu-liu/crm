// 招投标子记录作废审批探针（招标文件 / 开标结果 / 竞对，统一作废、不提供删除）
//
// 被测对象（全是运行时数据关系，mock @ts-nocheck 故静态检查零感知）：
//   1) 上传招标文件回写项目三个时间 + 文件快照/上传人
//   2) 文件作废：申请→驳回恢复正常→再申请→通过后已作废；最新文件作废才回退项目时间
//   3) 拒绝路径：空原因、重复申请、驳回无意见、已作废再申请；删除端点已下线
//   4) 已投标后上传不改截止时间（冻结）；开标时间只在基本信息里改且不冻结，上传/登记结果都不改它
//   5) 开标结果作废：已签合同拒绝；审批中禁改结果；通过后退回已投标并清空
//   6) 竞对作废：通过后保留留痕标「已作废」；三类各自派生进审批流程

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
function throws(fn: () => unknown, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch {
    passed++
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

const list = () =>
  (call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 500 } }) as any).list
const detail = (id: number) => call('GET', `/admin/crm/bidding/detail/${id}`) as any
const docs = (id: number) => call('GET', `/admin/crm/bidding/document/list/${id}`) as any[]
const comps = (id: number) => call('GET', `/admin/crm/bidding/competitor/list/${id}`) as any[]
const upload = (data: any) => call('POST', '/admin/crm/bidding/document/upload', { data }) as any
/** 按位置传参上传：项目、文件名、截止/开标/公告时间 */
const up = (biddingId: number, fileName: string, d: string, o: string | null, a: string) =>
  upload({
    biddingId,
    docType: '招标文件',
    fileName,
    fileSize: 1,
    bidDeadline: d,
    openTime: o,
    announceTime: a
  })
const applyV = (targetType: string, targetId: number, reason: string) =>
  call('POST', '/admin/crm/bidding/void/apply', { data: { targetType, targetId, reason } })
const approveV = (targetType: string, targetId: number, pass: boolean, comment = '') =>
  call('POST', '/admin/crm/bidding/void/approve', {
    data: { targetType, targetId, pass, comment }
  })
/** 开标一览表附件：中标/未中标登记必填 */
const SUMMARY_SHEET = [{ name: '开标一览表.xlsx', size: 1 }]
// 开标结果改为先提交审批、通过后才落库（main 中加载，与 mock 共用同一模块实例）
let submissions: any[] = []
/** 项目在途的开标结果提交审批（取最近一条：探针刚提交的那条排在种子之后） */
const pendingSubmit = (id: number) =>
  [...submissions].reverse().find((a) => a.biddingId === id && a.status === '审批中')
/** 提交开标结果并以超级管理员审批通过，返回落库的结果条目 id */
function registerApproved(id: number, data: any): number {
  call('POST', `/admin/crm/bidding/result/register/${id}`, { data })
  const apply = pendingSubmit(id)
  if (!apply) throw new Error(`未找到项目 ${id} 在途的开标结果提交审批`)
  call('POST', '/admin/crm/approval-center/handle', {
    data: {
      sourceType: 'biddingResultSubmit',
      sourceId: apply.id,
      action: 'approve',
      comment: '探针审批通过',
      operatorId: 1
    }
  })
  const resultId = apply.resultId ?? apply.createdResultId
  if (resultId == null) throw new Error(`项目 ${id} 审批通过后未带出开标结果条目 id`)
  return resultId
}
/** 项目的开标结果条目（含读取时派生的作废状态） */
const itemsOf = (id: number) => (detail(id).openResults || []) as any[]
const flows = (id: number, category: string) =>
  (
    call('GET', '/admin/sys/approval-flow/list', {
      params: { entityType: 'bidding', entityId: id }
    }) as any[]
  ).filter((f) => f.category === category)

/**
 * 项目可写入：未作废，且不在立项审批在途（已提交/审批中）。
 * 立项在途锁定项目内全部写入（含子记录作废申请），挑样本时须一并排除，否则被立项守卫先拦
 */
const writable = (id: number) => {
  const d = detail(id)
  return !d.voided && !['已提交', '审批中'].includes(d.approvalStatus)
}
/** 审批通过、尚未登记投标结果的项目（原「已投标、无结果」样本） */
const noResultList = () =>
  list().filter((x: any) => x.approvalStatus === '审批通过' && !x.bidResult)

// ==================== 1~3. 招标文件 ====================

function probeDoc() {
  const target = list().find((b: any) => !b.bidResult && writable(b.id))
  ok(!!target, '应存在未出结果的可写项目样本')
  if (!target) return
  const id = target.id
  // 开标时间只在基本信息里完善：上传带了开标时间也不改项目值
  const openBefore = detail(id).openTime ?? null
  up(id, 'A.pdf', '2026-11-01 17:00:00', '2026-11-02 09:00:00', '2026-10-01')
  up(id, 'B.pdf', '2026-12-01 17:00:00', null, '2026-10-15')
  const d = detail(id)
  eq(d.bidDeadline, '2026-12-01 17:00:00', '上传B后项目截止时间=B')
  eq(d.openTime ?? null, openBefore, '上传不改开标时间')
  eq(d.announceTime, '2026-10-15', '上传B后公告时间=B')
  const all = docs(id)
  const A = all.find((x) => x.fileName === 'A.pdf')
  const B = all.find((x) => x.fileName === 'B.pdf')
  ok(!!A && !!B, '两份文件都在列表')
  if (!A || !B) return
  eq(B.bidDeadline, '2026-12-01 17:00:00', 'B 快照截止时间')
  ok(
    docs(id).every((x) => !('openTime' in x)),
    '招标文件(含种子)不带开标时间'
  )
  eq(A.uploader, '超级管理员', 'A 上传人')
  eq(A.voidStatus, '正常', 'A 初始状态正常')
  ok(
    all.every((x) => !!x.uploader),
    '全部文件(含种子)都有上传人'
  )
  ok(!reg.matchMock('DELETE', `/admin/crm/bidding/document/delete/${A.id}`), '文件删除端点已下线')

  // 作废非最新的 A：项目时间不动（项目值本就取自 B）
  applyV('document', A.id, '重复上传')
  approveV('document', A.id, true)
  eq(docs(id).find((x) => x.id === A.id)?.voidStatus, '已作废', 'A 作废后=已作废且保留')
  eq(detail(id).bidDeadline, '2026-12-01 17:00:00', '作废非最新文件不改项目时间')

  up(id, 'C.pdf', '2027-01-01 17:00:00', '2027-01-02 09:00:00', '2026-12-01')
  const C = docs(id).find((x) => x.fileName === 'C.pdf')
  throws(() => applyV('document', C.id, '  '), '空原因应拒绝')
  applyV('document', C.id, '招标方发布更正公告')
  eq(docs(id).find((x) => x.id === C.id)?.voidStatus, '作废审批中', '申请后C=作废审批中')
  throws(() => applyV('document', C.id, '重复'), '审批中重复申请应拒绝')
  throws(() => approveV('document', C.id, false, ''), '驳回无意见应拒绝')
  eq(flows(id, '招标文件作废').at(-1)?.status, '审批中', '派生审批流=审批中')
  eq(detail(id).bidDeadline, '2027-01-01 17:00:00', '审批中项目时间不动')

  approveV('document', C.id, false, '公告未生效')
  eq(docs(id).find((x) => x.id === C.id)?.voidStatus, '正常', '驳回后C恢复正常')
  eq(flows(id, '招标文件作废').at(-1)?.status, '已退回', '驳回派生=已退回')

  // 作废最新的 C：回退到 B（A 已作废不参与）
  applyV('document', C.id, '招标方发布更正公告')
  approveV('document', C.id, true)
  const d2 = detail(id)
  eq(d2.bidDeadline, '2026-12-01 17:00:00', '作废最新C后截止回退到B')
  eq(d2.openTime ?? null, openBefore, '作废最新C不回退开标时间')
  eq(d2.announceTime, '2026-10-15', '作废最新C后公告回退到B')
  eq(flows(id, '招标文件作废').length, 3, '三轮申请各派生1条')
  throws(() => applyV('document', C.id, 'x'), '已作废文件不可再申请')
  eq(docs(id).length, all.length + 1, '作废不减少文件条数（留痕）')
}

// ==================== 4. 不再冻结（裁决：任何状态下截止时间都可修改） ====================

function probeFrozen() {
  // 已有投标结果的项目原先会冻结截止时间，现在照常可改
  const b = list().find(
    (x: any) => x.bidResult && x.bidResult !== '已中标' && writable(x.id) && !pendingSubmit(x.id)
  )
  ok(!!b, '应存在已出结果的可写样本')
  if (!b) return
  const before = detail(b.id)
  up(b.id, 'F.pdf', '2030-01-01 00:00:00', '2030-01-02 00:00:00', '2029-12-01')
  const after = detail(b.id)
  eq(after.bidDeadline, '2030-01-01 00:00:00', '出结果后上传可改截止时间')
  eq(after.openTime, before.openTime, '上传不改开标时间')
  eq(after.announceTime, '2029-12-01', '出结果后公告时间可改')
  const f = docs(b.id).find((x) => x.fileName === 'F.pdf')
  eq(f?.bidDeadline, '2030-01-01 00:00:00', '文件快照记录本次截止时间')
  call('PUT', '/admin/crm/bidding/update', {
    data: { id: b.id, openTime: '2031-03-03 09:00:00', bidDeadline: '2031-01-01 00:00:00' }
  })
  const edited = detail(b.id)
  eq(edited.openTime, '2031-03-03 09:00:00', '出结果后基本信息可改开标时间')
  eq(edited.bidDeadline, '2031-01-01 00:00:00', '出结果后基本信息可改截止时间')
  // 登记结果不接收开标时间，结果明细也不再带开标时间
  // 挑未签合同的中标项目：已签合同的结果改判会被拦，测不到开标时间
  const won = list().find(
    (x: any) => x.bidResult === '已中标' && detail(x.id).winContractId == null
  )
  ok(!!won, '应存在未签合同的已中标样本')
  if (won) {
    const ot = detail(won.id).openTime ?? null
    ok(!('openTime' in (detail(won.id).openResult || {})), '开标结果明细不含开标时间')
    registerApproved(won.id, {
      resultId: itemsOf(won.id)[0]?.id,
      result: 1,
      winAmount: detail(won.id).winAmount ?? 100,
      openSummaryAttachments: SUMMARY_SHEET,
      openTime: '2032-02-02 09:00:00'
    })
    eq(detail(won.id).openTime ?? null, ot, '登记结果不改开标时间')
    ok(!('openTime' in (detail(won.id).openResult || {})), '登记后结果明细仍不含开标时间')
  }
}

// ==================== 5. 开标结果 ====================

function probeResult() {
  const all = list()
  ok(!reg.matchMock('DELETE', '/admin/crm/bidding/result/delete/1'), '结果删除端点已下线')
  const signed = all.find(
    (b: any) =>
      b.bidResult === '已中标' && detail(b.id).winContractId != null && itemsOf(b.id).length === 1
  )
  ok(!!signed, '应存在已中标且已签合同样本')
  if (signed) {
    const sid = itemsOf(signed.id)[0].id
    throws(() => applyV('result', sid, '误登记'), '已签合同的唯一中标结果不可申请作废')
    eq(detail(signed.id).bidResult, '已中标', '拒绝后投标结果不变')
  }
  // 排除已有在途「新增结果」提交审批的项目（种子演示数据）：同一项目新增结果同时只允许一张在途
  const lost = all.find(
    (b: any) =>
      ['未中标', '已废标', '已流标'].includes(b.bidResult) &&
      itemsOf(b.id).length === 1 &&
      !pendingSubmit(b.id)
  )
  ok(!!lost, '应存在非中标结果样本')
  if (lost) {
    const prev = lost.bidResult
    const lid = itemsOf(lost.id)[0].id
    applyV('result', lid, '结果登记错误')
    eq(itemsOf(lost.id)[0].voidStatus, '作废审批中', '申请后条目=作废审批中')
    eq(detail(lost.id).resultVoidStatus, '作废审批中', '申请后项目汇总=作废审批中')
    eq(detail(lost.id).bidResult, prev, '审批中投标结果不变')
    throws(
      () =>
        call('POST', `/admin/crm/bidding/result/register/${lost.id}`, {
          data: { resultId: lid, result: 1, winAmount: 1 }
        }),
      '审批中禁止改该条结果'
    )
    eq(flows(lost.id, '开标结果作废').length, 1, '结果作废派生审批流')
    const resultLogs = () =>
      call('GET', '/admin/sys/audit-log/list', {
        params: { entityType: 'biddingResult', entityId: lost.id }
      }) as any[]
    const nBefore = resultLogs().length
    approveV('result', lid, true)
    // 审批通过与清空结果并为一条：摘要含审批结论，明细同时有作废状态与被清空的结果字段
    const rl = resultLogs()
    eq(rl.length, nBefore + 1, '结果作废审批通过只记一条日志')
    ok(
      /作废审批「.*」：通过/.test(rl[0].summary) && /已作废/.test(rl[0].summary),
      '该条摘要含审批结论与清空结果'
    )
    ok(
      rl[0].changes.some((c: any) => c.label === '作废状态'),
      '该条明细带作废状态前后值'
    )
    const d = detail(lost.id)
    eq(d.bidResult, '', '通过后投标结果为空')
    eq(d.openResult, null, '开标结果明细清空')
    eq(d.openResults.length, 0, '结果条目清空')
    eq(d.failReason, '', '废标原因清空')
    eq(d.resultVoidStatus, '正常', '退回后结果作废状态复位')
    throws(() => applyV('result', lid, 'x'), '已移除的条目申请作废应拒绝')
    // 重新登记后是新条目（新 id），历史通过申请不能让它显示已作废
    registerApproved(lost.id, { result: 2, openSummaryAttachments: SUMMARY_SHEET })
    const re = itemsOf(lost.id)
    eq(re.length, 1, '重新登记得到一条新结果')
    ok(re[0]?.id !== lid, '新结果条目 id 不复用')
    eq(re[0]?.voidStatus, '正常', '重新登记的结果不受历史作废影响')
  }
  out(`结果样本：已签=${signed?.id} 非中标=${lost?.id}`)
}

// ==================== 5b. 多条开标结果（按中标标段） ====================

function probeMultiResult() {
  // 提交即审批通过：校验类拒绝仍在提交环节抛出，不会生成在途申请
  const reg = (id: number, data: any) =>
    registerApproved(id, { openSummaryAttachments: SUMMARY_SHEET, ...data })
  // 审批通过且无结果、也无在途新增结果审批的项目：从零登记多条
  const b = noResultList().find((x: any) => itemsOf(x.id).length === 0 && !pendingSubmit(x.id))
  ok(!!b, '应存在审批通过无结果样本')
  if (!b) return
  throws(() => reg(b.id, { result: 2, winSection: 'x'.repeat(101) }), '标段超 100 字拒绝')
  eq(itemsOf(b.id).length, 0, '校验失败不落条目')
  reg(b.id, { result: 2, winSection: ' 标段一 ', remark: '一未中' })
  eq(detail(b.id).bidResult, '未中标', '仅一条未中标→项目未中标')
  eq(itemsOf(b.id)[0].winSection, '标段一', '标段去首尾空格')
  reg(b.id, { result: 1, winSection: '标段二', winAmount: 100, actualWinAmount: 90 })
  reg(b.id, { result: 1, winSection: '标段三', winAmount: 50.5 })
  let d = detail(b.id)
  eq(d.openResults.length, 3, '同一项目可登记三条结果')
  eq(d.bidResult, '已中标', '任一中标→项目已中标')
  eq(d.winAmount, 150.5, '中标金额=中标条目求和')
  eq(d.actualWinAmount, 90, '实际中标金额=中标条目求和（空值不计）')
  eq(d.openResult?.winSection, '标段三', '主结果=最近中标条目')
  // 编辑其中一条：改判标段三为未中标，金额重算，条目数不变
  const s3 = d.openResults.find((r: any) => r.winSection === '标段三')
  // 与表单同口径：改判非中标时表单清空金额并显式传 null
  reg(b.id, { resultId: s3.id, result: 2, winSection: '标段三', winAmount: null })
  d = detail(b.id)
  eq(d.openResults.length, 3, '编辑不新增条目')
  // 最后一条已改判未中标，但标段二仍中标：区分「任一中标」与「取最近一条」两种口径
  eq(d.bidResult, '已中标', '最近一条非中标但仍有中标条目→已中标')
  eq(d.winAmount, 100, '改判后金额只剩标段二')
  eq(d.openResults.find((r: any) => r.id === s3.id)?.winAmount, null, '改判非中标清空该条金额')
  throws(() => reg(b.id, { resultId: 999999, result: 2 }), '编辑不存在的条目拒绝')
  // 作废标段二（唯一中标）：未签合同可作废，通过后项目回落到最近一条的状态
  const s2 = d.openResults.find((r: any) => r.winSection === '标段二')
  applyV('result', s2.id, '标段二登记错误')
  eq(itemsOf(b.id).find((r: any) => r.id === s2.id)?.voidStatus, '作废审批中', '单条进入审批中')
  eq(itemsOf(b.id).filter((r: any) => r.voidStatus === '作废审批中').length, 1, '其余条目不受影响')
  // 审批中仍可新增其它标段
  reg(b.id, { result: 3, winSection: '标段四' })
  eq(itemsOf(b.id).length, 4, '某条审批中时仍可新增其它标段')
  approveV('result', s2.id, true)
  d = detail(b.id)
  eq(d.openResults.length, 3, '作废通过移除该条')
  eq(d.bidResult, '已流标', '无中标→取最近登记一条的状态')
  eq(d.winAmount, null, '无中标条目时金额为空')
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'biddingResult', entityId: b.id }
  }) as any[]
  ok(
    // 日志措辞随「投标结果与流程进度分离」改为「投标结果由…变为…」
    logs.some(
      (l: any) => /标段二/.test(l.summary) && /投标结果由「已中标」变为「已流标」/.test(l.summary)
    ),
    '作废日志写明标段与项目状态变化'
  )
  ok(
    logs.some((l: any) => /登记投标结果「标段三」/.test(l.summary) || /标段三」由/.test(l.summary)),
    '改判日志写明标段'
  )
  out(`多结果样本：项目=${b.id}`)
}

// ==================== 6. 竞对 ====================

function probeCompetitor() {
  ok(!reg.matchMock('DELETE', '/admin/crm/bidding/competitor/delete/1'), '竞对删除端点已下线')
  const b = list().find((x: any) => !x.voided && comps(x.id).length > 0)
  ok(!!b, '应存在有竞对的项目样本')
  if (!b) return
  const before = comps(b.id)
  const c = before[0]
  eq(c.voidStatus, '正常', '竞对初始正常')
  applyV('competitor', c.id, '公司名录入错误')
  eq(comps(b.id).find((x) => x.id === c.id)?.voidStatus, '作废审批中', '竞对申请后审批中')
  approveV('competitor', c.id, true)
  eq(comps(b.id).find((x) => x.id === c.id)?.voidStatus, '已作废', '竞对通过后已作废')
  eq(comps(b.id).length, before.length, '竞对作废保留留痕不减条数')
  eq(flows(b.id, '竞对信息作废').length, 1, '竞对作废派生审批流')
  eq(flows(b.id, '竞对信息作废')[0]?.subject, `竞对「${c.company}」`, '审批流主题取对象快照')
}

// ==================== 7. 标书管理 ====================

function probeMaking() {
  ok(!reg.matchMock('DELETE', '/admin/crm/bidding/doc/making/delete/1'), '标书删除端点已下线')
  const all = (
    call('GET', '/admin/crm/bidding/doc/making/list', {
      params: { page: 1, pageSize: 500 }
    }) as any
  ).list as any[]
  const projOk = (m: any) => !detail(m.biddingId).voided
  const blocked = all.find((m) => m.voidBlockReason && projOk(m))
  const free = all.find((m) => !m.voidBlockReason && projOk(m))
  ok(!!blocked, '应存在禁作废(审核在途)标书样本')
  ok(!!free, '应存在可作废标书样本')
  if (blocked) {
    throws(() => applyV('making', blocked.id, 'x'), '审核在途标书不可申请作废')
  }
  if (!free) return
  const one = () =>
    (
      call('GET', '/admin/crm/bidding/doc/making/list', {
        params: { biddingId: free.biddingId, page: 1, pageSize: 100 }
      }) as any
    ).list.find((m: any) => m.id === free.id)
  eq(one()?.voidStatus, '正常', '标书初始正常')
  applyV('making', free.id, '重复建档')
  eq(one()?.voidStatus, '作废审批中', '标书申请后审批中')
  const editData = { data: { id: free.id, remark: 'x' } }
  throws(
    () => call('PUT', '/admin/crm/bidding/doc/making/update', editData),
    '作废审批中标书不可编辑'
  )
  approveV('making', free.id, true)
  eq(one()?.voidStatus, '已作废', '标书通过后已作废且保留')
  throws(
    () => call('POST', '/admin/crm/bidding/doc/making/submit-review', { data: { id: free.id } }),
    '已作废标书不可提交审核'
  )
  eq(flows(free.biddingId, '标书作废').length, 1, '标书作废派生审批流')
  // 作废后同名同版本可重建（标书不提供删除，作废的不能永久占名）
  const rebuilt = call('POST', '/admin/crm/bidding/doc/making/add', {
    data: { biddingId: free.biddingId, docName: free.docName, version: free.version ?? 1 }
  }) as any
  ok(!!rebuilt?.id, '作废后同名同版本标书可重建')
}

// ==================== 8. 开标复盘 / 投标费用 ====================

function probeReviewAndFee() {
  ok(!reg.matchMock('DELETE', '/admin/crm/bidding/review/delete/1'), '复盘删除端点已下线')
  ok(!reg.matchMock('DELETE', '/admin/crm/bidding/fee/delete/1'), '费用删除端点已下线')
  // 开标质疑：作废审批后保留留痕，审批中/已作废不可登记回复
  const chParams = { params: { page: 1, pageSize: 500 } }
  const chList = () =>
    (call('GET', '/admin/crm/bidding/challenge/list', chParams) as any).list as any[]
  const ch = chList().find((c) => c.biddingId && writable(c.biddingId))
  ok(!!ch, '应存在质疑样本')
  if (ch) {
    eq(ch.voidStatus, '正常', '质疑初始正常')
    applyV('challenge', ch.id, '重复登记')
    const reply = { data: { id: ch.id, replyContent: 'x' } }
    throws(() => call('PUT', '/admin/crm/bidding/challenge/reply', reply), '审批中质疑不可回复')
    approveV('challenge', ch.id, true)
    eq(chList().find((c) => c.id === ch.id)?.voidStatus, '已作废', '质疑通过后已作废且保留')
    throws(() => call('PUT', '/admin/crm/bidding/challenge/reply', reply), '已作废质疑不可回复')
    eq(flows(ch.biddingId, '开标质疑作废').length, 1, '质疑作废派生审批流')
  }
  const reviews = (
    call('GET', '/admin/crm/bidding/review/list', { params: { page: 1, pageSize: 500 } }) as any
  ).list as any[]
  // 名下措施有在途作废申请的复盘不可作废（mock 复盘 guard），正常流程须避开这类样本
  const itemPending = (r: any) =>
    (r.improvements || []).some((i: any) => i.voidStatus === '作废审批中')
  const blockedRv = reviews.find((r) => r.biddingId && writable(r.biddingId) && itemPending(r))
  if (blockedRv) {
    throws(() => applyV('review', blockedRv.id, '重复登记'), '名下措施作废审批中的复盘不可作废')
  }
  const rv = reviews.find(
    (r) => r.biddingId && writable(r.biddingId) && !itemPending(r) && r.voidStatus === '正常'
  )
  ok(!!rv, '应存在复盘样本')
  if (rv) {
    eq(rv.voidStatus, '正常', '复盘初始正常')
    applyV('review', rv.id, '重复登记')
    const editRv = { data: { id: rv.id, remark: 'x' } }
    throws(() => call('PUT', '/admin/crm/bidding/review/update', editRv), '审批中复盘不可编辑')
    approveV('review', rv.id, true)
    const after = (
      call('GET', '/admin/crm/bidding/review/list', {
        params: { biddingId: rv.biddingId, page: 1, pageSize: 100 }
      }) as any
    ).list.find((r: any) => r.id === rv.id)
    eq(after?.voidStatus, '已作废', '复盘通过后已作废且保留')
    eq(flows(rv.biddingId, '开标复盘作废').length, 1, '复盘作废派生审批流')
  }
  const feeList = () =>
    (call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 500 } }) as any)
      .list as any[]
  // 优先挑有中标合同的项目：能顺带验证合同侧履约保证金汇总剔除已作废费用
  // 只有未提交的费用可作废（提交后表单锁定）
  const all = feeList()
  const submitted = all.find((f) => f.applyStatus !== '未提交' && f.voidStatus !== '已作废')
  if (submitted) throws(() => applyV('fee', submitted.id, 'x'), '已提交费用不可作废')
  const candidates = all.filter(
    (f) =>
      f.biddingId &&
      f.applyStatus === '未提交' &&
      f.feeType === '履约保证金' &&
      writable(f.biddingId)
  )
  const fee = candidates.find((f) => detail(f.biddingId).winContractId != null) || candidates[0]
  ok(!!fee, '应存在未提交的履约保证金费用样本')
  if (fee) {
    const contractId = detail(fee.biddingId).winContractId
    const bond = () =>
      (call('GET', `/admin/crm/contract/detail/${contractId}`) as any)?.performanceBond
    const bondBefore = contractId != null ? Number(bond()) : 0
    applyV('fee', fee.id, '金额录错')
    const ext = { data: { feeId: fee.id, newDueDate: '2030-01-01', reason: 'x' } }
    throws(() => call('POST', '/admin/crm/bidding/fee/extension/add', ext), '审批中费用不可延期')
    approveV('fee', fee.id, true)
    eq(feeList().find((f) => f.id === fee.id)?.voidStatus, '已作废', '费用通过后已作废且保留')
    const editFee = { data: { id: fee.id, remark: 'x' } }
    throws(() => call('PUT', '/admin/crm/bidding/fee/update', editFee), '已作废费用不可编辑')
    eq(flows(fee.biddingId, '投标费用作废').length, 1, '费用作废派生审批流')
    if (contractId != null) {
      eq(bond(), bondBefore - Number(fee.amount || 0), '合同履约保证金剔除已作废费用')
    }
    out(`费用样本：${fee.id} 项目=${fee.biddingId} 合同=${contractId ?? '无'}`)
  }
}

// ==================== 8. 一个项目关联多份收入合同 ====================

// 失效终态：与 contract.ts DEAD_STATUSES 同口径
const DEAD = ['流程作废', '合同作废', '合同终止']

function probeMultiContract() {
  const won = list().find(
    (b: any) => b.bidResult === '已中标' && detail(b.id).winContractId != null
  )
  ok(!!won, '应存在已中标且已关联合同的项目')
  if (!won) return
  const before = detail(won.id).winContracts as any[]
  const base = {
    contractType: '单项合同',
    name: '探针多合同-A',
    customerId: 1,
    customerName: '探针客户',
    amount: 100,
    biddingId: won.id
  }
  const a = call('POST', '/admin/crm/contract/add', { data: base }) as any
  const b = call('POST', '/admin/crm/contract/add', {
    data: { ...base, name: '探针多合同-B' }
  }) as any
  const after = detail(won.id)
  eq(after.winContracts.length, before.length + 2, '项目可关联多份收入合同')
  ok(
    [a.id, b.id].every((id) => after.winContracts.some((c: any) => c.id === id)),
    '新合同都出现在关联列表'
  )
  eq(after.winContractId, after.winContracts[0].id, 'winContractId 兼容字段=主合同（列表首份）')
  ok(
    after.winContracts.every(
      (c: any, i: number, arr: any[]) =>
        i === 0 ||
        DEAD.includes(c.status) > DEAD.includes(arr[i - 1].status) ||
        (DEAD.includes(c.status) === DEAD.includes(arr[i - 1].status) && c.id > arr[i - 1].id)
    ),
    '关联合同排序：未作废在前、同组 id 升序'
  )
  ok(
    String(after.winContractName).includes('探针多合同-A') &&
      String(after.winContractName).includes('探针多合同-B'),
    '合同名称拼接全部关联合同'
  )
  eq(after.winContractCode.split('、').length, after.winContracts.length, '合同编号逐份拼接')

  // 只能关联已中标项目
  const notWon = list().find((b: any) => b.bidResult !== '已中标' && !b.voided)
  if (notWon) {
    throws(
      () => call('POST', '/admin/crm/contract/add', { data: { ...base, biddingId: notWon.id } }),
      '非已中标项目不可关联'
    )
  }
  // 下级合同也能关联项目（订单须挂在框架合同下）
  const frame = call('POST', '/admin/crm/contract/add', {
    data: { ...base, contractType: '框架合同', name: '探针多合同-框架' }
  }) as any
  const child = call('POST', '/admin/crm/contract/add', {
    data: { ...base, contractType: '订单', parentId: frame.id, name: '探针多合同-订单' }
  }) as any
  eq(child.biddingId, won.id, '下级合同可关联项目')
  ok(
    detail(won.id).winContracts.some((c: any) => c.id === child.id),
    '下级合同计入项目关联合同'
  )

  // 履约保证金按费用关联的合同计；未指定合同的归主合同
  const bond = (id: number) =>
    Number((call('GET', `/admin/crm/contract/detail/${id}`) as any)?.performanceBond || 0)
  const primaryId = detail(won.id).winContracts[0].id
  const primaryBefore = bond(primaryId)
  const feeBase = {
    biddingId: won.id,
    feeType: '履约保证金',
    payoutDate: '2099-01-01',
    expectedRefundDate: '2099-02-01',
    accounts: [
      {
        accountName: '探针',
        bankName: '中国银行',
        branchName: '',
        accountNo: '1',
        amount: 77,
        payeeType: '企业'
      }
    ]
    // 存草稿即可：归属口径不依赖提交校验（样本项目可能缺行业线等提交必填）
  }
  call('POST', '/admin/crm/bidding/fee/add', { data: { ...feeBase, contractId: b.id } })
  eq(bond(b.id), 77, '指定合同 B 的履约保证金只计到 B')
  // A 若恰为主合同（项目原有合同均已作废时），未指定合同的费用归它；否则 A 应为 0
  if (a.id !== primaryId) eq(bond(a.id), 0, '非主合同不计未指定合同的费用')
  else eq(bond(a.id), primaryBefore, '主合同 A 只计未指定合同的费用，不含指定给 B 的')
  eq(bond(primaryId), primaryBefore, '主合同不重复计入已指定到 B 的费用')
  call('POST', '/admin/crm/bidding/fee/add', { data: { ...feeBase } })
  eq(bond(primaryId), primaryBefore + 77, '未指定合同的履约保证金归主合同')
  throws(
    () =>
      call('POST', '/admin/crm/bidding/fee/add', {
        data: { ...feeBase, contractId: 999999 }
      }),
    '费用关联合同须为本项目合同'
  )
  out(`多合同样本：项目=${won.id} 关联合同=${detail(won.id).winContracts.length} 份`)
}

async function main() {
  reg = await boot()
  submissions = (await import('../src/mock/data/biddingResultApproval.store'))
    .mockBiddingResultSubmissions
  probeDoc()
  probeFrozen()
  probeResult()
  probeMultiResult()
  probeCompetitor()
  probeMaking()
  probeReviewAndFee()
  probeMultiContract()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  if (asserted < 55) out(`[空跑警告] 断言数 ${asserted} < 55，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 55 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
