// 保证金超期反馈探针
// 被测：超期判定 / 演示种子 / 待办对账（首次、跟进、解除自动关闭）/ 提交校验 / 财务审批（通过、驳回）/
//       审批流派生与工作台财务可见 / 列表详情派生字段
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
function throws(fn: () => unknown, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错，实际未抛`)
  } catch {
    passed++
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

async function main() {
  await boot()
  const fee = await import('@/mock/biddingFee')
  const od = await import('@/mock/biddingFeeOverdue')
  const reminder = await import('@/mock/reminder')
  const finance = await import('@/mock/approvalCenter/adapters/finance')

  const all = fee.getFeeListMock({ page: 1, pageSize: 9999 }).list as any[]
  const overdue = all.filter((f) => f.overdueDays > 0)
  eq(overdue.length >= 3, true, `超期样本 ≥3（实际 ${overdue.length}，防空跑）`)
  eq(
    overdue.every((f) => ['投标保证金', '履约保证金'].includes(f.feeType)),
    true,
    '超期只出现在保证金类'
  )
  eq(
    all.some((f) => f.feeType === '招标代理费' && f.overdueDays > 0),
    false,
    '非保证金类不判超期'
  )

  // 演示种子：首条超期费用一条已通过（提醒时间已到），第二条一条待审核
  const [f0, f1, f2, f3] = overdue.sort((a, b) => a.id - b.id)
  const h0 = od.getOverdueFeedbackListMock(f0.id)
  const h1 = od.getOverdueFeedbackListMock(f1.id)
  // 种子在当前那条之前补了驳回 / 撤回 / 通过的历史轮次，形态以最新一条（列表新的在前）为准
  eq(h0[0]?.status === '通过', true, '种子：首条超期费用最新反馈已通过')
  eq(h0.length > 1, true, '种子：首条超期费用带历史轮次（审批类型样本）')
  eq(
    h1[0]?.status === '待审核' && h1.filter((r: any) => r.status === '待审核').length === 1,
    true,
    '种子：第二条超期费用最新反馈待审核且仅一条在途'
  )
  eq(
    od.getOverdueFeedbackListMock(f2.id).some((r: any) => ['通过', '待审核'].includes(r.status)),
    false,
    '种子：第三条起只有驳回 / 撤回历史，仍出首次反馈待办'
  )
  eq(fee.getFeeDetailMock(f1.id).overdueFeedbackPending, true, '详情派生：反馈在审批中')

  // 对账：每条超期费用恰好一条未处理的超期待办；首条是跟进待办（键含 fb）
  reminder.getReminderListMock()
  const pendingOf = (id: number) =>
    reminder
      .getReminderListMock({ status: 1 })
      .filter((r: any) => r.sourceType === 'biddingFeeOverdue' && r.sourceId === id)
  for (const f of overdue) eq(pendingOf(f.id).length, 1, `费用#${f.id} 恰有一条超期待办`)
  eq(String(pendingOf(f0.id)[0]?.sourceKey).includes(':fb'), true, '首条：提醒时间已到派跟进待办')
  eq(pendingOf(f0.id)[0]?.deadline, h0[0].nextRemindTime, '跟进待办截止 = 下次提醒时间')
  eq(String(pendingOf(f2.id)[0]?.content).includes('请填写超期反馈'), true, '无反馈：派首次待办')
  eq(pendingOf(f2.id)[0]?.assigneeName, f2.applicant, '待办派给费用申请人')
  // 重复对账不重复派
  reminder.getReminderListMock()
  eq(pendingOf(f2.id).length, 1, '重复对账不重复派')

  // 提交校验
  const notOverdue = all.find((f) => f.feeType === '投标保证金' && !(f.overdueDays > 0))
  const future = '2099-01-01 09:00'
  throws(
    () => od.addOverdueFeedbackMock({ feeId: notOverdue.id, reason: 'x', nextRemindTime: future }),
    '未超期不能提交'
  )
  throws(
    () => od.addOverdueFeedbackMock({ feeId: f1.id, reason: 'x', nextRemindTime: future }),
    '已有在审反馈不能再提交'
  )
  throws(
    () => od.addOverdueFeedbackMock({ feeId: f2.id, reason: '  ', nextRemindTime: future }),
    '未还原因必填'
  )
  throws(
    () =>
      od.addOverdueFeedbackMock({ feeId: f2.id, reason: 'x', nextRemindTime: '2020-01-01 09:00' }),
    '提醒时间须晚于当前'
  )
  throws(
    () =>
      od.addOverdueFeedbackMock({ feeId: f2.id, reason: 'x'.repeat(501), nextRemindTime: future }),
    '未还原因 ≤500 字'
  )
  // 抄送人（交付 / 市场）必填，与延期申请同口径
  const cc = { delivery: [1], market: [1] }
  throws(
    () =>
      od.addOverdueFeedbackMock({
        feeId: f2.id,
        reason: 'x',
        nextRemindTime: future,
        ccRecipients: { delivery: [1] }
      }),
    '缺市场抄送人不能提交'
  )
  // 提交 → 财务（孙丽丽 id=16）的待我审批可见 → 工作台审批中心通过
  const r2 = od.addOverdueFeedbackMock({
    feeId: f2.id,
    reason: '甲方年底封账，预计下月初退还',
    nextRemindTime: future,
    attachments: [{ name: '催款函.pdf', size: 1024 }],
    ccRecipients: cc
  })
  const flowId = od.FEE_OVERDUE_FLOW_ID_BASE + r2.id
  // 种子历史轮次（驳回 / 撤回）也派生审批流，这里只核对新提交那条在途流
  const flows = fee
    .getBiddingFeeApprovalFlows(f2.id)
    .filter((x: any) => x.category === '超期反馈' && x.status === '审批中')
  eq(flows.length, 1, '费用审批流含一条在途超期反馈')
  eq(flows[0]?.status, '审批中', '新提交反馈审批流为审批中')
  eq(fee.getFeeFlowApplicationMock(flowId)?.kind, 'overdue', '审批流 → 申请单按号段取到超期反馈')
  const finOp = { id: 16, name: '孙丽丽', isAdmin: false }
  const task = finance.listFeeTasks(finOp).find((t: any) => t.sourceId === flowId)
  eq(!!task?._pending, true, '财务审批人「待我审批」可见')
  const other = finance.listFeeTasks({ id: 5, name: '王强', isAdmin: false })
  eq(!!other.find((t: any) => t.sourceId === flowId)?._pending, false, '非审批人不进待我审批')
  eq(finance.feeDetail(flowId)?.form?.kind, 'feeOverdue', '审批单发起表单 kind=feeOverdue')
  finance.handleFeeTask(flowId, 'approve', '', { id: 1, name: '超级管理员', isAdmin: true })
  eq(od.getOverdueFeedbackListMock(f2.id)[0].status, '通过', '工作台审批通过')
  eq(pendingOf(f2.id).length, 0, '通过后关闭当前超期待办（提醒时间未到不派新的）')
  eq(fee.getFeeDetailMock(f2.id).overdueNextRemindTime, future, '详情派生：下次提醒时间')
  eq(
    fee.getBiddingFeeApprovalFlows(f2.id).find((x: any) => x.id === flowId)?.status,
    '审批通过',
    '审批流状态跟随'
  )

  // 新一轮超期：f2 上一轮反馈已通过（提醒时间 2099 年未到），延期通过后新日期再过期，
  // 必须按新一轮派首次待办，不能被上一轮反馈压住
  // 种子里该费用可能已有待审核延期：先驳回清场（驳回不改预计回款时间）
  fee
    .getExtensionListMock(f2.id)
    .filter((e: any) => e.status === '待审核')
    .forEach((e: any) => fee.reviewExtensionMock({ id: e.id, pass: false, comment: '探针清场' }))
  const ext = fee.addExtensionMock({
    feeId: f2.id,
    newDueDate: fee.extensionRangeOf(fee.getFeeDetailMock(f2.id)).max,
    reason: '甲方同意延后',
    noContractReason: '探针',
    attachments: [{ name: '说明.pdf', size: 1 }],
    ccRecipients: { delivery: [1], market: [1] }
  })
  fee.reviewExtensionMock({ id: ext.id, pass: true })
  const newDue = fee.getFeeDetailMock(f2.id).expectedRefundDate
  eq(fee.getFeeDetailMock(f2.id).overdueDays, 0, '延期通过后不再超期')
  const RealDate = Date
  const fakeNow = new RealDate(`${newDue}T10:00:00`).getTime() + 86400000
  class FakeDate extends RealDate {
    constructor(...args: any[]) {
      if (args.length) super(...(args as [any]))
      else super(fakeNow)
    }
    static now() {
      return fakeNow
    }
  }
  ;(globalThis as any).Date = FakeDate
  try {
    eq(fee.getFeeDetailMock(f2.id).overdueDays, 1, '新日期过期后再次超期')
    eq(fee.getFeeDetailMock(f2.id).overdueNextRemindTime, '', '新一轮不显示上一轮的提醒时间')
    reminder.getReminderListMock()
    const again = pendingOf(f2.id)
    eq(again.length, 1, '新一轮超期派出待办')
    eq(again[0]?.sourceKey, `biddingFeeOverdue:${f2.id}:${newDue}`, '新一轮派的是首次待办')
  } finally {
    ;(globalThis as any).Date = RealDate
  }

  // 驳回：须填意见；驳回后首次待办保留
  const r3 = od.addOverdueFeedbackMock({
    feeId: f3.id,
    reason: '资料补交中',
    nextRemindTime: future,
    ccRecipients: cc
  })
  throws(() => od.reviewOverdueFeedbackMock({ id: r3.id, pass: false }), '驳回须填意见')
  od.reviewOverdueFeedbackMock({ id: r3.id, pass: false, comment: '原因不清楚，请补充进展' })
  eq(od.getOverdueFeedbackListMock(f3.id)[0].status, '驳回', '驳回落库')
  eq(pendingOf(f3.id).length, 1, '驳回后超期待办保留')
  // 驳回后可重新提交
  const r3b = od.addOverdueFeedbackMock({
    feeId: f3.id,
    reason: '已补充进展',
    nextRemindTime: future,
    ccRecipients: cc
  })
  eq(r3b.status, '待审核', '驳回后可重新提交')

  // 超期解除：还清后对账自动关闭超期待办，菜单派生超期天数归 0
  // 样本须无在途金额（种子里个别费用另有转化/结转在确认流程中，一次还款还不清）
  const clean = overdue.find((f) => !(Number(f.confirmingAmount) > 0) && f.id !== f2.id)
  eq(!!clean, true, '取到无在途金额的超期样本（防空跑）')
  const cid = clean.id
  const rp = fee.addRepayMock({ feeId: cid, amount: fee.repayableOf(fee.getFeeDetailMock(cid)) })
  eq(fee.getFeeDetailMock(cid).overdueDays > 0, true, '还款在途仍算超期（未确认金额未冲减）')
  fee.reviewRepayMock({ id: rp.id, pass: true })
  eq(fee.getFeeDetailMock(cid).overdueDays, 0, '还清后不再超期')
  reminder.getReminderListMock()
  eq(pendingOf(cid).length, 0, '还清后超期待办自动关闭')

  // 操作日志：提交 / 审批都挂到费用
  const audit = await import('@/mock/auditLog')
  const logs = audit.getAuditLogsMock({ entityType: 'biddingFee', entityId: f2.id }) as any
  const list = (logs?.list || logs || []) as any[]
  eq(
    list.some((l) => String(l.summary).includes('提交超期反馈')),
    true,
    '提交写费用日志'
  )
  eq(
    list.some((l) => String(l.summary).includes('财务审批')),
    true,
    '审批写费用日志'
  )

  out(`断言 ${asserted}，通过 ${passed}，失败 ${failures.length}`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 35) {
    out('断言数低于阈值，结论不可采信')
    process.exit(1)
  }
  process.exit(failures.length ? 1 : 0)
}

main().catch((e) => {
  out(`探针异常：${e?.stack || e}`)
  process.exit(1)
})
