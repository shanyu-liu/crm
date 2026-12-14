// 开标提醒探针（系统配置「开标提醒规则」+ 开标待办对账）
//
// mock 全 @ts-nocheck，tsc/eslint 对以下运行时关系零感知，只能实跑：
//   1) 规则读写：启用时天数须 1-365 整数，非法值拒绝且不改数据
//   2) 开标前 N 天内派待办给投标负责人；窗口外、开标已过不派；重复读不重复派
//   3) 改开标时间：旧待办保留不自动关闭，仍在窗口内按新时间另派一条；移出窗口不派新的
//   4) 改投标负责人：旧待办保留，另派给新负责人
//   5) 规则停用：不再派新的，已派的保留；调大天数：新进入窗口的立即派发
//   6) 已作废、已有开标结果的项目不派新的，已派的保留
//   7) 开标待办可由处理人手动完成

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

const RULE_URL = '/admin/crm/bidding/open-remind-rule'
const getRule = () => call('GET', RULE_URL) as any
const saveRule = (data: any) => call('PUT', RULE_URL, { data })
const list = () =>
  (call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 500 } }) as any)
    .list as any[]
const detail = (id: number) => call('GET', `/admin/crm/bidding/detail/${id}`) as any
const update = (data: any) => call('PUT', '/admin/crm/bidding/update', { data })
const reminders = () => call('GET', '/admin/crm/reminder/list') as any[]
/** 某项目待处理的开标待办 */
const pendingOf = (id: number) =>
  reminders().filter((r) => r.sourceType === 'biddingOpen' && r.sourceId === id && r.status === 1)
/** 手动完成某条待办（超级管理员身份，可完成任意处理人的待办） */
const complete = (id: number) => call('POST', `/admin/crm/reminder/complete/${id}`)
/** 手动完成某项目全部待处理开标待办，让下一段断言从零开始 */
const clearPending = (id: number) => pendingOf(id).forEach((r) => complete(r.id))
/** 今天 + n 天的 'YYYY-MM-DD HH:mm:ss' */
function dayPlus(n: number, time = '09:30:00') {
  const d = new Date()
  d.setDate(d.getDate() + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${time}`
}

function probeRule() {
  const r = getRule()
  eq(r.enabled, true, '默认启用')
  eq(r.advanceDays, 3, '默认开标前 3 天')
  throws(() => saveRule({ enabled: true, advanceDays: 0 }), '天数 0 拒绝')
  throws(() => saveRule({ enabled: true, advanceDays: 366 }), '天数 366 拒绝')
  throws(() => saveRule({ enabled: true, advanceDays: 2.5 }), '天数非整数拒绝')
  eq(getRule().advanceDays, 3, '非法值不改数据')
}

// 开标结果改为先提交审批、通过后才落库（main 中加载，与 mock 共用同一模块实例）
let submissions: any[] = []
/** 项目在途的开标结果提交审批（取最近一条） */
const pendingSubmit = (id: number) =>
  [...submissions].reverse().find((s) => s.biddingId === id && s.status === '审批中')

function pickSamples() {
  const all = list()
  const usable = (b: any) => b.approvalStatus === '审批通过' && b.ownerId
  // 两个样本都取未出结果的项目；a 要登记结果：排除已有在途新增结果审批（种子演示数据）的项目
  const noResult = all.filter((b) => !b.bidResult && usable(b))
  const a = noResult.find((b) => !pendingSubmit(b.id))
  const c = noResult.find((b) => b.id !== a?.id)
  return { a, c }
}

function probeWindow(a: any) {
  // 种子开标时间可能已在窗口内派过：先手动完成，后续断言从零开始
  clearPending(a.id)
  eq(pendingOf(a.id).length, 0, '清场后无待处理开标待办')
  update({ id: a.id, openTime: dayPlus(2) })
  const p1 = pendingOf(a.id)
  eq(p1.length, 1, '开标前 2 天派 1 条')
  eq(p1[0]?.assigneeId, detail(a.id).ownerId, '派给投标负责人')
  eq(p1[0]?.type, '到期预警', '待办类型=到期预警')
  ok(String(p1[0]?.content).includes('剩 2 天'), '文案带剩余天数')
  eq(pendingOf(a.id).length, 1, '重复读取不重复派')
  const oldId = p1[0]?.id
  update({ id: a.id, openTime: dayPlus(1) })
  const p2 = pendingOf(a.id)
  eq(p2.length, 2, '改开标时间后旧待办保留、另派一条')
  eq(reminders().find((r) => r.id === oldId)?.status, 1, '旧待办不自动关闭')
  ok(
    p2.some((r) => r.id !== oldId && String(r.content).includes('剩 1 天')),
    '新待办按新开标时间'
  )
  clearPending(a.id)
  update({ id: a.id, openTime: dayPlus(10) })
  eq(pendingOf(a.id).length, 0, '开标时间在窗口外不派')
  update({ id: a.id, openTime: dayPlus(-1) })
  eq(pendingOf(a.id).length, 0, '开标已过不派')
  update({ id: a.id, openTime: dayPlus(1) })
  eq(pendingOf(a.id).length, 0, '同一开标时间已派过且已完成，不重复派')
  update({ id: a.id, openTime: dayPlus(2, '14:00:00') })
  eq(pendingOf(a.id).length, 1, '新开标时间进入窗口后派发')
  update({ id: a.id, openTime: dayPlus(-1) })
  eq(pendingOf(a.id).length, 1, '开标时间改到已过，已派待办保留')
  clearPending(a.id)
}

function probeOwnerAndRule(a: any) {
  update({ id: a.id, openTime: dayPlus(1, '15:00:00') })
  const p0 = pendingOf(a.id)
  eq(p0.length, 1, '改负责人前有 1 条待处理')
  const oldOwnerReminderId = p0[0]?.id
  const before = detail(a.id).ownerId
  const nextOwner = before === 1 ? 3 : 1
  update({ id: a.id, ownerId: nextOwner })
  const p = pendingOf(a.id)
  eq(p.length, 2, '改负责人后原待办保留、另派一条')
  ok(
    p.some((r) => r.id !== oldOwnerReminderId && r.assigneeId === nextOwner),
    '另派给新投标负责人'
  )
  clearPending(a.id)
  update({ id: a.id, openTime: dayPlus(2, '16:00:00') })
  eq(pendingOf(a.id).length, 1, '停用前已派 1 条')
  saveRule({ enabled: false, advanceDays: 3, remark: '' })
  eq(pendingOf(a.id).length, 1, '规则停用后已派待办保留')
  clearPending(a.id)
  update({ id: a.id, openTime: dayPlus(1, '16:00:00') })
  eq(pendingOf(a.id).length, 0, '规则停用后不派新的')
  saveRule({ enabled: true, advanceDays: 3, remark: '' })
  eq(pendingOf(a.id).length, 1, '重新启用后派发')
  clearPending(a.id)
  update({ id: a.id, openTime: dayPlus(5) })
  eq(pendingOf(a.id).length, 0, '5 天后开标在 3 天窗口外')
  saveRule({ enabled: true, advanceDays: 7, remark: '' })
  eq(pendingOf(a.id).length, 1, '调大到 7 天后立即派发')
  saveRule({ enabled: true, advanceDays: 3, remark: '' })
  eq(pendingOf(a.id).length, 1, '调回 3 天后已派待办保留')
  clearPending(a.id)
  update({ id: a.id, openTime: dayPlus(1, '17:00:00') })
}
function probeExclusions(a: any, c: any) {
  eq(pendingOf(a.id).length, 1, '登记结果前有待办')
  // 登记未中标须附开标一览表（中标、未中标必填，见 bidding.ts assertResultRegistrable）
  call('POST', `/admin/crm/bidding/result/register/${a.id}`, {
    data: { result: 2, openSummaryAttachments: [{ name: '探针开标一览表.pdf', size: 128 }] }
  })
  // 提交审批阶段结果尚未落库，超级管理员审批通过后才算「已有开标结果」
  const apply = pendingSubmit(a.id)
  ok(!!apply, '登记结果生成在途提交审批')
  if (apply) {
    call('POST', '/admin/crm/approval-center/handle', {
      data: {
        sourceType: 'biddingResultSubmit',
        sourceId: apply.id,
        action: 'approve',
        comment: '探针审批通过',
        operatorId: 1
      }
    })
  }
  eq(pendingOf(a.id).length, 1, '已有开标结果后已派待办保留')
  clearPending(a.id)
  update({ id: a.id, openTime: dayPlus(2, '18:00:00') })
  eq(pendingOf(a.id).length, 0, '已有开标结果后不派新的')
  clearPending(c.id)
  update({ id: c.id, openTime: dayPlus(1) })
  eq(pendingOf(c.id).length, 1, '作废前有待办')
  const cReminderId = pendingOf(c.id)[0]?.id
  call('POST', `/admin/crm/bidding/void/${c.id}`)
  eq(detail(c.id).voided, true, '样本已作废')
  eq(pendingOf(c.id).length, 1, '已作废后已派待办保留')
  complete(cReminderId)
  eq(reminders().find((r) => r.id === cReminderId)?.status, 2, '开标待办可手动完成')
  // 立项未审批通过（草稿）的项目即便开标时间在窗口内也不提醒
  const draft = call('POST', '/admin/crm/bidding/add', {
    data: { submitMode: 'draft', name: '探针开标草稿', openTime: dayPlus(1) }
  }) as any
  ok(detail(draft.id).approvalStatus !== '审批通过', '草稿立项未审批通过')
  eq(detail(draft.id).openTime, dayPlus(1), '草稿已填开标时间')
  eq(pendingOf(draft.id).length, 0, '立项未审批通过不提醒')
}

async function main() {
  reg = await boot()
  submissions = (await import('../src/mock/data/biddingResultApproval.store'))
    .mockBiddingResultSubmissions
  probeRule()
  const { a, c } = pickSamples()
  ok(!!a, '应存在已投标且审批通过样本')
  ok(!!c, '应存在已立项/编标中且审批通过样本')
  if (a && c) {
    probeWindow(a)
    probeOwnerAndRule(a)
    probeExclusions(a, c)
    out(`样本：登记结果=${a.id} 可作废=${c.id}`)
  }
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 30) out(`  ✗ 断言数 ${asserted} 低于阈值 30，探针疑似空跑`)
  process.exit(failures.length || asserted < 30 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
