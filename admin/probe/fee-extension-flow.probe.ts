// 投标费用延期审批流状态探针
//
// 缺陷回归：种子与审批写入的延期状态曾不是同一套写法，审批流映射查不到即兜底「审批中」
// → 已审完的存量延期在审批流程里显示为审批中。D29 起延期状态统一为 待审核/已通过/已驳回/已撤回。
// 被测：
//   1) 种子延期状态全在枚举 待审核/已通过/已驳回/已撤回 内
//   2) 每条延期的审批流状态与其审批结果一致（已通过→审批通过、已驳回→已退回、待审核→审批中）
//   3) 新审批（已通过/已驳回）写入后，审批流同样正确，且与存量同一套状态值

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

const FLOW = { 待审核: '审批中', 已通过: '审批通过', 已驳回: '已退回', 已撤回: '已撤回' }
const NODE = { 待审核: '审批中', 已通过: '通过', 已驳回: '退回', 已撤回: '撤回' }

async function main() {
  await boot()
  const fee = await import('@/mock/biddingFee')
  const exts = fee
    .getFeeListMock({ pageSize: 3000 })
    .list.flatMap((item) => fee.getExtensionListMock(item.id))
  eq(exts.length > 0, true, '种子有延期记录')
  const { getBondExtensionReportMock, getBondReportFeeDetailMock } =
    await import('@/mock/bidBondOverdueReport')
  const { periods } = getBondExtensionReportMock()
  const monthReports = periods
    .filter((period) => period.kind === 'month')
    .map((period) => getBondExtensionReportMock(period.key))
  const reportRows = monthReports.flatMap((report) => report.rows)
  eq(reportRows.length > 0, true, '履约保证金延期汇总包含历史月份数据')
  for (const report of monthReports) {
    for (const row of report.rows) {
      eq(row.approvedOn.slice(0, 7), report.period.key, '延期记录按审批通过月份归期')
      eq(fee.getFeeDetailMock(row.feeId).feeType, '履约保证金', '延期汇总只统计履约保证金')
      eq(exts.find((ext) => ext.id === row.extensionId)?.status, '已通过', '延期汇总只统计获批记录')
      const detail = getBondReportFeeDetailMock(report.period.key, row.feeId, true)
      const application = detail?.extensions.find((item) => item.id === row.extensionId)
      eq(application?.newDueDate, row.newDueDate, '汇总详情显示这次申请提交的延期日期')
      eq(application?.reason, row.reason, '汇总详情显示这次申请提交的延期原因')
    }
  }
  // D84：汇总行带人员档案编号与工号；申请人选项按编号去重，同名两人分两项
  eq(
    reportRows.some((row) => typeof row.applicantId === 'number'),
    true,
    '延期汇总行带申请人人员档案编号（防空跑）'
  )
  eq(
    reportRows.every((row) => row.applicantId === null || typeof row.applicantId === 'number'),
    true,
    '延期汇总行申请人编号为数字或 null'
  )
  const { bondApplicantOptions } = await import('@/utils/bidBondOverduePeriods')
  const sameName = bondApplicantOptions([
    { applicant: '张伟', applicantId: 101, applicantCode: 'GH-202601-0001' },
    { applicant: '张伟', applicantId: 102, applicantCode: 'GH-202601-0002' },
    { applicant: '张伟', applicantId: 101, applicantCode: 'GH-202601-0001' },
    { applicant: '李娜', applicantId: null, applicantCode: '' }
  ])
  eq(sameName.length, 2, '申请人选项：同名两人分两项、同编号去重、缺编号不进选项')
  eq(sameName.map((item) => item.value).join(','), '101,102', '申请人选项按人员档案编号取值')
  eq(new Set(sameName.map((item) => item.label)).size, 2, '同名两人的显示名带工号可区分')

  const flowOf = (e: any) =>
    fee
      .getBiddingFeeApprovalFlows(e.feeId)
      .find(
        (x: any) => x.category === '费用延期' && x.serialNo.endsWith(String(e.id).padStart(4, '0'))
      )

  const counts: Record<string, number> = {}
  for (const e of exts) {
    counts[e.status] = (counts[e.status] || 0) + 1
    eq(e.status in FLOW, true, `延期#${e.id} 状态在枚举内（${e.status}）`)
    const flow = flowOf(e)
    eq(flow?.status, FLOW[e.status as keyof typeof FLOW], `延期#${e.id}(${e.status}) 审批流状态`)
    eq(
      flow?.nodes?.[1]?.result,
      NODE[e.status as keyof typeof NODE],
      `延期#${e.id}(${e.status}) 审批节点结果`
    )
  }
  eq(
    (counts['已通过'] || 0) > 0 && (counts['已驳回'] || 0) > 0,
    true,
    '种子覆盖已通过与已驳回（防空跑）'
  )

  // 新审批：取两条待审核且费用未作废的延期，分别通过 / 驳回
  const pending = exts.filter((e: any) => e.status === '待审核')
  const done: [any, boolean][] = []
  for (const e of pending) {
    if (done.length === 2) break
    try {
      const pass = done.length === 0
      fee.reviewExtensionMock({ id: e.id, pass, comment: pass ? '' : '探针驳回' })
      done.push([e, pass])
    } catch {
      /* 费用已作废等前置不满足，换下一条 */
    }
  }
  eq(done.length, 2, '新审批样本取到 2 条（防空跑）')
  for (const [e, pass] of done) {
    const st = pass ? '已通过' : '已驳回'
    eq(e.status, st, `新审批延期#${e.id} 写入状态`)
    eq(flowOf(e)?.status, FLOW[st], `新审批延期#${e.id} 审批流状态`)
  }

  const { completeReminderMock, getReminderListMock, findReminderBySourceMock } =
    await import('@/mock/reminder')
  const { filterByRelation } = await import('@/views/workbench/workbench')
  const { getUserListMock } = await import('@/mock/organization')
  const { setAuditOperator } = await import('@/mock/auditLog')
  const { currentUserCanAccessData } = await import('@/mock/currentDataScope')
  const { assertBiddingWritable } = await import('@/mock/biddingEditGuard')
  const target = fee
    .getFeeListMock({
      feeType: '履约保证金',
      applyStatus: '审批通过',
      payoutStatus: '出款成功',
      pageSize: 3000
    })
    .list.find((item) => {
      if (item.isVoided || fee.getExtensionListMock(item.id).some((e) => e.status === '待审核'))
        return false
      try {
        assertBiddingWritable(item.biddingId)
        return true
      } catch {
        return false
      }
    })
  if (!target) throw new Error('缺少可申请延期的履约保证金样本')
  const people = getUserListMock({ status: 1, pageSize: 3000 }).list.filter((person) => {
    setAuditOperator(person.name, person.id)
    return person.id !== 1 && !currentUserCanAccessData(1)
  })
  setAuditOperator('超级管理员', 1)
  if (people.length < 4) throw new Error('缺少不同数据范围的抄送人员样本')
  const [finance, delivery, market, outsider] = people
  const date = new Date()
  const localDay = (value: Date) => value.toLocaleDateString('sv-SE')
  const latest = [target.expectedRefundDate, localDay(date)].sort().at(-1)
  const due = new Date(`${latest}T12:00:00`)
  due.setDate(due.getDate() + 1)
  const newDueDate = localDay(due)
  const recipients = { delivery: [finance.id, delivery.id], market: [market.id, finance.id] }
  const ext = fee.addExtensionMock({
    feeId: target.id,
    newDueDate,
    reason: '抄送回归验证',
    noContractReason: '探针未关联合同',
    attachments: [{ name: '说明.pdf', size: 1 }],
    ccRecipients: recipients
  })
  const previousReminder = findReminderBySourceMock('biddingFeeRefund', target.id)
  eq(JSON.stringify(ext.ccRecipients), JSON.stringify(recipients), '提交时保存分角色抄送名单')
  fee.reviewExtensionMock({ id: ext.id, pass: true })
  const reminder = findReminderBySourceMock('biddingFeeRefund', target.id)
  eq(reminder?.assigneeId, 1, '申请人负责回款待办')
  eq(reminder?.deadline, `${newDueDate} 23:59`, '延期后按新日期生成待办（当日 23:59）')
  eq(reminder?.id !== previousReminder?.id, true, '通过时生成新提醒')
  eq(
    JSON.stringify(reminder?.ccIds),
    JSON.stringify([finance.id, delivery.id, market.id]),
    '跨角色抄送去重'
  )
  setAuditOperator(finance.name, finance.id)
  const ccReminder = getReminderListMock({ status: 1 }).find((item) => item.id === reminder?.id)
  eq(ccReminder?.readOnly, true, '跨部门财务人员可查看抄送提醒')
  eq(ccReminder?.copiedToMe, true, '服务按通讯录身份判定本人抄送')
  eq(filterByRelation([ccReminder], 'cc', 9999).length, 1, '工作台优先使用服务端抄送判定')
  setAuditOperator(outsider.name, outsider.id)
  eq(
    getReminderListMock({ status: 1 }).some((item) => item.id === reminder?.id),
    false,
    '未被抄送的人不可见'
  )
  setAuditOperator('超级管理员', 1)
  // 回款待办改为只能靠业务反馈关闭：申请人手动完成须被守卫拦截，待办保持待处理
  let manualBlocked = false
  try {
    completeReminderMock(reminder.id)
  } catch (err: any) {
    manualBlocked = /业务反馈后自动关闭/.test(String(err?.message))
  }
  eq(manualBlocked, true, '回款待办不可手动完成')
  eq(reminder.status, 1, '手动完成被拦截后待办仍待处理')
  const visibleCopies = () =>
    getReminderListMock({ includeVoided: true }).filter(
      (item) =>
        item.sourceType === 'biddingFeeRefund' && item.sourceId === target.id && item.copiedToMe
    )
  setAuditOperator(finance.name, finance.id)
  eq(
    visibleCopies().some((item) => item.id === reminder.id),
    true,
    '手动完成被拦截后抄送人仍可查看'
  )
  setAuditOperator('超级管理员', 1)
  due.setDate(due.getDate() + 1)
  const nextRequest = {
    feeId: target.id,
    newDueDate: localDay(due),
    reason: '再次延期',
    noContractReason: '探针未关联合同',
    attachments: [{ name: '说明.pdf', size: 1 }],
    ccRecipients: { delivery: [delivery.id, outsider.id], market: [market.id] }
  }
  const rejected = fee.addExtensionMock(nextRequest)
  fee.reviewExtensionMock({ id: rejected.id, pass: false, comment: '探针驳回' })
  setAuditOperator(finance.name, finance.id)
  eq(
    visibleCopies().some((item) => item.id === reminder.id),
    true,
    '驳回仍保留上一轮的抄送'
  )
  setAuditOperator('超级管理员', 1)
  const approved = fee.addExtensionMock(nextRequest)
  fee.reviewExtensionMock({ id: approved.id, pass: true })
  setAuditOperator(finance.name, finance.id)
  eq(visibleCopies().length, 0, '再次通过撤下旧日期抄送')
  setAuditOperator(outsider.name, outsider.id)
  eq(visibleCopies().length, 1, '再次通过按新名单派发抄送')
  setAuditOperator('超级管理员', 1)

  out(`种子分布：${JSON.stringify(counts)}`)
  failures.forEach((f) => out(`FAIL ${f}`))
  out(`通过：${passed} 失败：${asserted - passed}`)
  process.exit(failures.length ? 1 : 0)
}

main().catch((err) => {
  out(`CRASH ${err?.stack || err}`)
  process.exit(1)
})
