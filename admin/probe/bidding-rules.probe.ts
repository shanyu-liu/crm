// 招投标列表与详情疑点修复探针：状态守卫、立项审批在途锁定、结果/归因校验、编辑白名单、
// 商机转化立项校验、作废审批人、截止时间筛选、种子数据口径。mock 全 @ts-nocheck，只能实跑
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function throws(fn: () => unknown, part: string, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但正常返回`)
  } catch (e: any) {
    const msg = String(e?.message ?? e)
    if (msg.includes(part)) passed++
    else failures.push(`${label}｜错误信息不含「${part}」，实际：${msg}`)
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

let reg: Awaited<ReturnType<typeof boot>>
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const h = reg.matchMock(method, url)
  if (!h) throw new Error(`端点未注册：${method} ${url}`)
  return h({ ...ctx, url })
}
const detail = (id: number) => call('GET', `/admin/crm/bidding/detail/${id}`) as any
const all = (params: any = {}) =>
  (call('GET', '/admin/crm/bidding/list', { params: { pageSize: 1000, ...params } }) as any).list
const update = (data: any) => call('PUT', '/admin/crm/bidding/update', { data })
const result = (id: number, data: any) =>
  call('POST', `/admin/crm/bidding/result/register/${id}`, { data })
const attribution = (id: number, data: any) =>
  call('POST', `/admin/crm/bidding/result/attribution/${id}`, { data })
const GOOD_REASON = '报价高于中标单位约百分之五，技术分偏低'
// 开标结果审批提交记录（main 中加载，与 mock 共用同一模块实例）
let submissions: any[] = []
// 中标、未中标须上传开标一览表
const ATTACH = [{ name: '探针开标一览表.pdf', size: 1 }]
const pendingSubmit = (id: number) =>
  [...submissions].reverse().find((a) => a.biddingId === id && a.status === '审批中')
/** 开标结果改为先提交审批：以超级管理员审批通过在途提交，返回落库的结果条目 id */
function approvePendingResult(id: number): number {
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
  // 两个来源都缺时不能静默返回 undefined，否则后续会被当作新增条目，失败原因指向别处
  if (resultId == null) throw new Error(`项目 ${id} 审批通过后未带出开标结果条目 id`)
  return resultId
}
/** 提交开标结果并审批通过，返回落库的结果条目 id */
function registerApproved(id: number, data: any): number {
  result(id, { openSummaryAttachments: ATTACH, ...data })
  return approvePendingResult(id)
}

/** 第 3/14 条：立项审批在途（43 已提交）时竞对/招标文件/标书/作废全部拒绝 */
function probeInitLock() {
  ok(detail(43).approvalStatus === '已提交', '锁定｜43 为已提交样本')
  const post = (u: string, d: any) => () => call('POST', `/admin/crm/bidding/${u}`, { data: d })
  const lock = (u: string, d: any, label: string) => throws(post(u, d), '立项审批', label)
  lock('competitor/add', { biddingId: 43, company: 'X' }, '锁定｜竞对')
  lock('document/upload', { biddingId: 43, fileName: 'a.pdf' }, '锁定｜招标文件')
  lock('doc/making/add', { biddingId: 43, docName: '探针卷' }, '锁定｜新建标书')
}

/** 第 1/2/4/5/13 条：结果与归因、状态流转 */
function probeResultAndStatus() {
  // 现行规则：登记只要求立项审批通过（不再要求先投标），43 为立项审批在途样本
  throws(
    () => result(43, { result: 2, openSummaryAttachments: ATTACH }),
    '立项审批',
    '结果｜立项未通过不可登记'
  )
  const active = all().filter((b: any) => b.approvalStatus === '审批通过')
  // 种子里前几个立项通过项目带有在途的开标结果提交（演示数据），会锁住新增登记，须避开
  const bid = active.find((b: any) => b.status === '已投标' && !pendingSubmit(b.id))
  ok(!!bid, '结果｜找到无在途提交的已投标样本')
  if (bid) {
    // 中标金额不再必填；中标/未中标改为必须上传开标一览表
    throws(() => result(bid.id, { result: 1 }), '开标一览表', '结果｜中标须上传开标一览表')
    throws(() => update({ id: bid.id, status: '编标中' }), '不可再手动调整', '状态｜已投标不能退回')
    const attr = (types: string[], reason: string) => () => attribution(bid.id, { types, reason })
    throws(attr(['价格'], GOOD_REASON), '仅未中标', '归因｜已投标不可归因')
    const itemId = registerApproved(bid.id, { result: 2 })
    ok(detail(bid.id).status === '未中标', '结果｜审批通过后落库为未中标')
    // 在途锁：同一结果条目已有提交审批在处理中时，再次提交被拒；审批通过后解锁
    const edit = { resultId: itemId, result: 2, openSummaryAttachments: ATTACH }
    result(bid.id, edit)
    throws(() => result(bid.id, edit), '提交审批在处理中', '结果｜同条目在途提交时再次提交被拒')
    approvePendingResult(bid.id)
    ok(!pendingSubmit(bid.id), '结果｜审批通过后解除在途锁')
    throws(attr([], GOOD_REASON), '归因类型', '归因｜类型必填')
    throws(() => attribution(bid.id, { types: ['价格'], reason: '太短' }), '10-1000', '归因｜字数')
    attribution(bid.id, { types: ['价格'], reason: GOOD_REASON })
    ok(detail(bid.id).failReason === '', '归因｜未中标不写失败原因')
    // 改判：编辑同一结果条目（带 resultId），审批通过后才生效
    registerApproved(bid.id, { resultId: itemId, result: 1, winAmount: 100 })
    ok(detail(bid.id).attribution == null, '归因｜改判中标清空旧归因')
  }
  const DEAD = ['流程作废', '合同作废', '合同终止']
  const live = (b: any) => (b.winContracts || []).some((c: any) => !DEAD.includes(c.status))
  const won = all({ status: '已中标' }).find(live)
  ok(!!won, '改判｜找到已签合同的中标项目')
  if (!won) return
  // 改判须针对已有的中标条目（带 resultId）；新增条目不触发该规则
  const winItems = (detail(won.id).openResults || []).filter(
    (r: any) => r.resultStatus === '已中标'
  )
  const lastWin = winItems[winItems.length - 1]
  ok(!!lastWin, '改判｜样本有中标条目')
  if (lastWin) {
    const reJudge = () =>
      result(won.id, { resultId: lastWin.id, result: 2, openSummaryAttachments: ATTACH })
    throws(reJudge, '先作废或终止', '改判｜已签合同禁止改判')
  }
  // 现行规则：项目作废独立于投标结果，结果态项目也可作废，作废前状态留存供恢复。
  // 取无合同的未中标项目验证，避免把「已签合同项目能否作废」这类待定口径写进断言
  const lost = all({ status: '未中标' }).find((b: any) => !live(b))
  ok(!!lost, '状态｜找到无合同的未中标样本')
  if (lost) {
    update({ id: lost.id, status: '项目作废' })
    const voided = detail(lost.id)
    ok(
      voided.status === '项目作废' && voided.preVoidStatus === '未中标',
      '状态｜结果态可作废并留存原状态'
    )
    call('POST', `/admin/crm/bidding/restore/${lost.id}`)
    ok(detail(lost.id).status === '未中标', '状态｜作废后恢复回原结果态')
  }
}

/** 第 6/7 条：编辑白名单与负责人取名 */
function probeWhitelist() {
  const b = all().find((x: any) => x.status === '编标中' && x.approvalStatus === '审批通过')
  ok(!!b, '白名单｜找到编标中样本')
  if (!b) return
  const sys = { winAmount: 999, lossClueGenerated: true, openResult: { a: 1 } }
  update({ id: b.id, ...sys, ownerId: 3, ownerName: '假名' })
  const d = detail(b.id)
  ok(d.winAmount == null && !d.lossClueGenerated && d.openResult == null, '白名单｜系统字段不落库')
  ok(d.ownerId === 3 && d.ownerName !== '假名' && !!d.ownerName, '负责人｜按编号取档案姓名')
  const clear = () => update({ id: b.id, customerId: null })
  throws(clear, '所属客户', '白名单｜审批通过项目不能清空客户')
}
/** 立项分配第 1 条：商机转化立项校验（独立新建/快捷创建不经此校验） */
async function probeOpportunity(setOp: (n: string, id?: number) => void) {
  const add = (d: any) => () =>
    call('POST', '/admin/crm/bidding/add', { data: { name: '探针项目', ...d } })
  throws(add({ opportunityId: 999999 }), '不存在', '立项｜商机不存在')
  // 立项分配列表已改为分页返回，探针取足量单页
  const opps =
    ((
      call('GET', '/admin/crm/opportunity/bidding-assign/list', {
        params: { page: 1, pageSize: 1000 }
      }) as any
    )?.list as any[]) || []
  const pending = opps.find((o) => o.biddingAssignStatus === '待分配')
  const done = opps.find((o) => o.biddingAssignStatus === '已立项')
  // 非负责人须能看到该商机（数据范围先于负责人校验）。种子里已分配商机的商机负责人与投标负责人
  // 要么是超管、要么是同一人，凑不出合格样本；探针自造：取商机负责人非超管的未立项商机，
  // 由超管把投标负责人改派给超管，再以商机负责人身份代建
  setOp('超级管理员', 1)
  const oppDetail = (id: number) => {
    try {
      return call('GET', `/admin/crm/opportunity/detail/${id}`) as any
    } catch {
      return null
    }
  }
  const assigned = opps
    .filter((o) => o.biddingAssignStatus !== '已立项' && o.id !== pending?.id)
    .map((o) => oppDetail(o.id))
    .find((o) => o?.ownerId != null && Number(o.ownerId) !== 1)
  if (assigned) {
    call('POST', '/admin/crm/opportunity/bidding-assign/assign', {
      data: { opportunityId: assigned.id, assigneeId: 1, remark: '探针改派' }
    })
  }
  ok(!!pending && !!done && !!assigned, '立项｜三态商机样本齐全')
  if (pending) throws(add({ opportunityId: pending.id }), '尚未指定', '立项｜待分配不可立项')
  if (done) throws(add({ opportunityId: done.id }), '已立项', '立项｜已立项不可重复')
  if (assigned) {
    setOp(assigned.ownerName || '商机负责人', Number(assigned.ownerId))
    throws(add({ opportunityId: assigned.id }), '仅该商机的投标负责人', '立项｜非负责人不可代建')
    setOp('超级管理员', 1)
    const created = call('POST', '/admin/crm/bidding/add', {
      data: { name: '探针商机立项', opportunityId: assigned.id }
    }) as any
    ok(created?.opportunityId === assigned.id, '立项｜超管可代建')
    throws(add({ opportunityId: assigned.id }), '已立项', '立项｜建过后不可重复')
  }
  const free = call('POST', '/admin/crm/bidding/add', { data: { name: '探针独立新建' } }) as any
  ok(free?.createType === '独立新建' && free.ownerName === '超级管理员', '立项｜独立新建不被误拦')
}

/** 第 9 条：作废申请人取登录人，审批按节点审批人校验 */
function probeVoidApprover(setOp: (n: string, id?: number) => void) {
  const b = all().find((x: any) => x.status === '编标中' && x.approvalStatus === '审批通过')
  if (!b) return ok(false, '作废｜找到可写样本')
  const comp = call('POST', '/admin/crm/bidding/competitor/add', {
    data: { biddingId: b.id, company: '探针竞对' }
  }) as any
  call('POST', '/admin/crm/bidding/void/apply', {
    data: { targetType: 'competitor', targetId: comp.id, reason: '探针作废' }
  })
  const approve = () =>
    call('POST', '/admin/crm/bidding/void/approve', {
      data: { targetType: 'competitor', targetId: comp.id, pass: true }
    })
  setOp('李四', 3)
  throws(approve, '不是当前节点的审批人', '作废｜非审批人不可审批')
  setOp('超级管理员', 1)
  approve()
  const rows = call('GET', `/admin/crm/bidding/competitor/list/${b.id}`) as any[]
  const row = rows.find((c) => c.id === comp.id)
  ok(row?.voidStatus === '已作废', '作废｜审批人可通过')
}

/** 第 11/15 条：种子口径与截止时间筛选 */
function probeSeedAndFilter() {
  const wins = all({ status: '已中标' })
  ok(wins.length > 0, '种子｜存在已中标样本（否则下面的金额检查空跑）')
  const noAmount = wins.filter((b: any) => b.winAmount == null).map((b: any) => b.id)
  ok(
    noAmount.length === 0,
    `种子｜全部中标项目有金额${noAmount.length ? `（缺：${noAmount.join(',')}）` : ''}`
  )
  ok(all({ status: '已流标' }).length > 0, '种子｜有已流标样本')
  const filtered = all({ bidDeadlineEnd: '2099-12-31' })
  ok(filtered.length > 0 && filtered.every((b: any) => !!b.bidDeadline), '筛选｜排除截止时间为空')
}

async function main() {
  reg = await boot()
  const { setAuditOperator } = await import('../src/mock/auditLog')
  const setOp = (n: string, id?: number) => setAuditOperator(n, id ?? null)
  // 与 mock 共用同一模块实例，读到的即是登记/审批实时写入的提交记录
  submissions = (await import('../src/mock/data/biddingResultApproval.store'))
    .mockBiddingResultSubmissions
  probeInitLock()
  probeResultAndStatus()
  probeWhitelist()
  await probeOpportunity(setOp)
  probeVoidApprover(setOp)
  probeSeedAndFilter()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed} 失败：${failures.length}`)
  if (asserted < 30) out(`[空跑警告] 断言数 ${asserted} < 30，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 30 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
