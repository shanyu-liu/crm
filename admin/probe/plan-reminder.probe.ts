// 计划时间类待办探针（商机/线索跟进、证照借阅到期）
//
// mock 全 @ts-nocheck，tsc/eslint 对以下运行时关系零感知，只能实跑：
//   1) 新 import 链（planReminder → reminder/organization）不撞 TDZ，mock 注册正常
//   2) 种子里该提醒的记录都派了待办，类型/截止时间/处理人正确，工作台归类不落「其他」
//   3) 重复读列表不重复派
//   4) 录跟进：旧提醒关闭；填新的下次跟进时间按新时间重派；不填不重派
//   5) 商机作废：旧提醒自动关闭；投标复盘、标书制作/审核不再派发计划提醒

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
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const reminders = () => call('GET', '/admin/crm/reminder/list') as any[]
const pendingOf = (sourceType: string, recordId: number) =>
  reminders().filter(
    (r) => r.sourceType === sourceType && r.sourceTodoId === recordId && r.status === 1
  )

/** 今天 + n 天的 'YYYY-MM-DD HH:mm:ss' */
function dayPlus(n: number, time = '10:00:00') {
  const d = new Date()
  d.setDate(d.getDate() + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${time}`
}

/** 来源类型 → 期望的待办类型与工作台小类 */
const EXPECT: Record<string, [string, string]> = {
  opportunityFollow: ['跟进提醒', '商机跟进'],
  clueFollow: ['跟进提醒', '线索跟进'],
  licenseBorrow: ['到期预警', '借阅到期']
}
/** 种子派发：每类来源都有待办，类型/小类/截止格式/处理人正确 */
async function probeSeed() {
  const { getTodoCategory } = await import('@/views/workbench/workbench')
  const list = reminders()
  eq(list.filter((r) => r.sourceType === 'biddingReviewPlan').length, 0, '不再派发投标复盘计划提醒')
  eq(
    list.filter((r) => r.sourceType === 'bidDocMaking' || r.sourceType === 'bidDocReview').length,
    0,
    '不再派发标书制作/审核计划提醒'
  )
  Object.entries(EXPECT).forEach(([sourceType, [type, category]]) => {
    const items = list.filter((r) => r.sourceType === sourceType)
    out(`  ${category}：${items.length} 条`)
    items.forEach((r) => {
      eq(r.type, type, `${sourceType}#${r.sourceTodoId} 待办类型`)
      eq(getTodoCategory(r), category, `${sourceType}#${r.sourceTodoId} 工作台小类`)
      ok(
        /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(r.deadline),
        `${sourceType} 截止时间格式 ${r.deadline}`
      )
    })
  })
  const follows = list.filter((r) => r.sourceType === 'opportunityFollow')
  ok(follows.length > 0, '种子应派出商机跟进提醒')
  ok(
    follows.every((r) => r.assigneeId != null && r.assigneeName),
    '商机跟进提醒都有处理人编号和姓名'
  )
  ok(list.filter((r) => r.sourceType === 'clueFollow').length > 0, '种子应派出线索跟进提醒')
  eq(reminders().length, list.length, '重复读列表不重复派')
  const org = (await import('@/mock/organization')) as any
  const { currentUser } = (await import('@/mock/currentUser')) as any
  const mismatch = list.filter(
    (r) =>
      EXPECT[r.sourceType] &&
      r.assigneeName &&
      org.getUserNameByIdMock(r.assigneeId) !== r.assigneeName
  )
  mismatch.forEach((r) =>
    out(
      `  ! 处理人不一致 ${r.sourceType}#${r.sourceTodoId} id=${r.assigneeId} name=${r.assigneeName}`
    )
  )
  eq(mismatch.length, 0, '计划待办处理人编号与姓名同一人')
  const me = currentUser()
  const mine = new Set(
    list.filter((r) => Number(r.assigneeId) === Number(me.id)).map((r) => r.sourceType)
  )
  out(`  当前登录人 ${me.name}(${me.id}) 名下来源：${[...mine].join(',')}`)
}

/** 商机录跟进：旧提醒关闭、新时间重派、不填时间不重派；作废后关闭 */
async function probeOpportunityFollow() {
  const sample = reminders().find((r) => r.sourceType === 'opportunityFollow' && r.status === 1)
  ok(!!sample, '应有待处理的商机跟进提醒样本')
  if (!sample) return
  const id = sample.sourceTodoId
  // 种子给前 8 个可提交商机都挂了在途转招投标申请，在途期间锁定状态调整（assertOpportunityConvertUnlocked），
  // 末尾的作废步骤会被拒；先由申请人撤回解除锁定，再走跟进流程
  const convert: any = await import('@/mock/opportunityConvertApproval')
  const inFlight = convert
    .listOpportunityConvertRequests()
    .find((q: any) => Number(q.opportunityId) === Number(id) && q.status === '审批中')
  if (inFlight) convert.withdrawOpportunityConvertRequestMock(inFlight.id, inFlight.submitterId)
  ok(
    call('GET', `/admin/crm/opportunity/detail/${id}`)?.convertApprovalStatus !== '审批中',
    '样本商机已解除转招投标审批锁定'
  )
  const next = dayPlus(5)
  call('POST', '/admin/crm/opportunity/follow/add', {
    data: {
      opportunityId: id,
      followType: '电话',
      content: '探针跟进',
      nextPlan: '探针计划',
      nextFollowTime: next
    }
  })
  const after = pendingOf('opportunityFollow', id)
  eq(after.length, 1, '录跟进后只剩一条待处理提醒')
  eq(after[0]?.deadline, next.slice(0, 16), '按新的下次跟进时间重派')
  ok(String(after[0]?.content).includes('探针计划'), '提醒内容带下次计划')
  // 改走再改回原值：这是一次新的计划，必须重新派（兑现时作废了旧去重键）
  const back = sample.deadline
  const addFollow = (nextFollowTime: string) =>
    call('POST', '/admin/crm/opportunity/follow/add', {
      data: { opportunityId: id, followType: '电话', content: '探针往返', nextFollowTime }
    })
  addFollow(`${back}:00`)
  eq(pendingOf('opportunityFollow', id)[0]?.deadline, back, '跟进时间改回原值时重新派发')
  addFollow(next)
  eq(pendingOf('opportunityFollow', id)[0]?.deadline, next.slice(0, 16), '再次改走按新时间派')
  call('POST', '/admin/crm/opportunity/follow/add', {
    data: { opportunityId: id, followType: '电话', content: '探针再跟进', nextFollowTime: '' }
  })
  eq(pendingOf('opportunityFollow', id).length, 0, '不填下次跟进时间：旧提醒关闭且不重派')
  call('POST', `/admin/crm/opportunity/adjust-stage/${id}`, {
    data: { stage: 8, voidReason: '探针作废' }
  })
  eq(pendingOf('opportunityFollow', id).length, 0, '作废商机无跟进提醒')
}

/** 线索录跟进：按最新跟进记录的时间重派 */
function probeClueFollow() {
  const sample = reminders().find((r) => r.sourceType === 'clueFollow' && r.status === 1)
  ok(!!sample, '应有待处理的线索跟进提醒样本')
  if (!sample) return
  const id = sample.sourceTodoId
  const next = dayPlus(7)
  call('POST', '/admin/crm/clue/follow/add', {
    data: {
      clueId: id,
      followType: '电话',
      content: '探针线索跟进内容满十字',
      nextFollowTime: next
    }
  })
  const after = pendingOf('clueFollow', id)
  eq(after.length, 1, '线索录跟进后只剩一条待处理提醒')
  eq(after[0]?.deadline, next.slice(0, 16), '线索按新时间重派')
}

/** 证照借阅：借出且临近截止才提醒；窗口外不提醒 */
function probeBorrow() {
  const apply = (startDate: string, endDate: string) =>
    call('POST', '/admin/crm/bidding/material/borrow/apply', {
      data: { targetType: 'license', targetId: 1, purpose: '探针借阅用途', startDate, endDate }
    }) as any
  const near = apply(dayPlus(0).slice(0, 10), dayPlus(2).slice(0, 10))
  eq(pendingOf('licenseBorrow', near.id).length, 0, '待审批的借阅不提醒')
  call('POST', `/admin/crm/bidding/material/borrow/approve/${near.id}`, { data: { pass: true } })
  const after = pendingOf('licenseBorrow', near.id)
  eq(after.length, 1, '借出且 3 天内到期：提醒申请人')
  eq(after[0]?.deadline, `${dayPlus(2).slice(0, 10)} 23:59`, '借阅截止当天 23:59')
  const far = apply(dayPlus(0).slice(0, 10), dayPlus(10).slice(0, 10))
  call('POST', `/admin/crm/bidding/material/borrow/approve/${far.id}`, { data: { pass: true } })
  eq(pendingOf('licenseBorrow', far.id).length, 0, '离截止还远：暂不提醒')
}

async function main() {
  reg = await boot()
  await probeSeed()
  await probeOpportunityFollow()
  probeClueFollow()
  probeBorrow()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.slice(0, 30).forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 20) out(`  ✗ 断言数 ${asserted} 低于阈值 20，探针疑似空跑`)
  process.exit(failures.length || asserted < 20 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
