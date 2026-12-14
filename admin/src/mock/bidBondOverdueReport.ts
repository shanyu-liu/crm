import type {
  BondReportPeriod,
  BondExtensionReportRow,
  BondOverdueReportRow,
  BondReportFeeDetail
} from '@/api/bidBondOverdueReport'
import type { BiddingFee, FeeExtension, FeeOverdueFeedback } from '@/api/biddingFee'
import {
  bondOverdueDays,
  bondPeriodContaining,
  completedBondPeriods,
  type BondPeriod
} from '@/utils/bidBondOverduePeriods'
import { todayDate } from '@/utils/dataprocess/format'
import { registerMockBeforeWrite } from '@/utils/http/mockRegistry'
import { getNodeApprover } from './approverConfig'
import { getOverdueFeedbackListMock, isFeeOverdue } from './biddingFeeOverdue'
import { currentUser, isSuperAdmin } from './currentUser'
import { getPersonDepartmentNameMock, getUserCodeByIdMock } from './organization'
import { registerReminderAccessGuard } from './reminder'

type ReportSource = {
  getFees: () => BiddingFee[]
  getExtensions: () => FeeExtension[]
  biddingName: (fee: BiddingFee) => string
  getDetail: (fee: BiddingFee) => BondReportFeeDetail
}

const SOURCE_TYPE = 'bidBondOverdueReport'
const EXTENSION_SOURCE_TYPE = 'performanceBondExtensionReport'
let source: ReportSource
let checkpointDay = ''
const snapshots = new Map<
  string,
  {
    period: BondReportPeriod
    rows: BondOverdueReportRow[]
    details: Map<number, BondReportFeeDetail>
  }
>()

function financeApprover() {
  return getNodeApprover('feeOverdue', '财务审批')
}

/** 汇总供财务审批人、财务部和超级管理员查看。 */
export function canViewBondOverdueReportMock() {
  const user = currentUser()
  const approver = financeApprover()
  return (
    isSuperAdmin() ||
    (user.id != null && Number(user.id) === Number(approver.id)) ||
    getPersonDepartmentNameMock(user.id ?? user.accountId, user.name) === '财务部'
  )
}

function assertReportAccess() {
  if (!canViewBondOverdueReportMock()) throw new Error('无权查看保证金汇总')
}

/** 汇总行的申请人身份：编号沿用记录上的人员档案编号，工号按编号反查（D84，不按姓名兜底） */
function applicantIdentity(id: number | null | undefined) {
  const applicantId = id == null ? null : Number(id)
  return {
    applicantId,
    applicantCode: applicantId == null ? '' : getUserCodeByIdMock(applicantId) || ''
  }
}

function feedbackAt(fee: BiddingFee, end: string) {
  const records = (
    getOverdueFeedbackListMock(fee.id, { internal: true }) as FeeOverdueFeedback[]
  ).filter(
    (item) => item.applyTime.slice(0, 10) <= end && item.dueDateSnapshot === fee.expectedRefundDate
  )
  const approved = records.find(
    (item) => item.status === '通过' && item.reviewTime && item.reviewTime.slice(0, 10) <= end
  )
  return {
    feedback: records[0]?.reason || '',
    nextRemindTime: approved?.nextRemindTime || ''
  }
}

function capturePeriod(period: BondReportPeriod) {
  if (snapshots.has(period.key)) return
  const details = new Map<number, BondReportFeeDetail>()
  const rows = source
    .getFees()
    .filter(
      (fee) =>
        fee.feeType === '投标保证金' &&
        (fee.payoutDate || fee.approveTime || fee.createTime || '').slice(0, 10) <= period.end &&
        isFeeOverdue(fee, period.end)
    )
    .map((fee) => {
      const row = {
        feeId: fee.id,
        code: fee.code,
        project: source.biddingName(fee),
        applicant: fee.applicant || '',
        ...applicantIdentity(fee.applicantId),
        due: fee.expectedRefundDate || '',
        overdueDays: bondOverdueDays(fee.expectedRefundDate || '', period.end),
        balance: Number(fee.unconfirmedAmount),
        ...feedbackAt(fee, period.end)
      }
      details.set(fee.id, snapshotFeeDetail(fee, period.end, row))
      return row
    })
    .sort((a, b) => b.overdueDays - a.overdueDays || b.balance - a.balance)
  snapshots.set(period.key, { period, rows, details })
}

/**
 * 期末快照的审批节点：期末之后才处理的节点回退为未处理。
 * 第一个回退节点在期末时点正是当前待处理节点（审批中），其后的才是尚未轮到（待审批）
 * @param nodes 审批节点
 * @param byEnd 判断时间是否在期末（含）之前
 */
function rollbackNodesAfterEnd<T extends { time?: string | null; result?: string }>(
  nodes: T[],
  byEnd: (time?: string | null) => boolean
) {
  let rolledBack = false
  return nodes.map((node) => {
    if (node.time && byEnd(node.time)) return node
    // 回退点之后仍在途的节点在期末时点尚未轮到
    if (!node.time) {
      return rolledBack && node.result === '审批中' ? { ...node, result: '待审批' as const } : node
    }
    const result = rolledBack ? ('待审批' as const) : ('审批中' as const)
    rolledBack = true
    return { ...node, result, time: null, approver: '', comment: '' }
  })
}

function snapshotFeeDetail(fee: BiddingFee, end: string, row: BondOverdueReportRow) {
  const detail = structuredClone(source.getDetail(fee))
  const byEnd = (time?: string | null) => !!time && time.slice(0, 10) <= end
  const recordsAtEnd = <T extends { applyTime: string; reviewTime?: string | null }>(
    records: T[]
  ) =>
    records
      .filter((record) => byEnd(record.applyTime))
      .map((record) =>
        record.reviewTime && !byEnd(record.reviewTime)
          ? { ...record, status: '待审核', reviewTime: null, reviewer: '', reviewComment: '' }
          : record
      )
  return {
    asOf: end,
    fee: { ...detail.fee, overdueDays: row.overdueDays, overdueNextRemindTime: row.nextRemindTime },
    extensions: recordsAtEnd(detail.extensions),
    repayments: recordsAtEnd(detail.repayments),
    feedbacks: recordsAtEnd(detail.feedbacks),
    flows: detail.flows
      .filter((flow) => byEnd(flow.initiateTime))
      .map((flow) => ({
        ...flow,
        status: flow.nodes.some((node) => node.time && !byEnd(node.time))
          ? ('审批中' as const)
          : flow.status,
        handleable: false,
        nodes: rollbackNodesAfterEnd(flow.nodes, byEnd)
      }))
  }
}

/** 跨期后在下一次业务变更前封存。首次打开时从演示种子生成最近两期。 */
function checkpoint(today = todayDate()) {
  if (checkpointDay === today) return
  const { month, quarter } = completedBondPeriods(today)
  capturePeriod(month)
  capturePeriod(quarter)
  checkpointDay = today
}

/** 查询可用的历史快照及选中期间。 */
function customPeriod(startDate: string, endDate: string): BondReportPeriod {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new Error('自定义日期范围格式不正确')
  }
  if (startDate > endDate) throw new Error('自定义日期范围起始日期不能晚于结束日期')
  return {
    key: `custom-${startDate}-${endDate}`,
    kind: 'custom',
    start: startDate,
    end: endDate
  }
}

export function getBondOverdueReportMock(period?: string, startDate?: string, endDate?: string) {
  assertReportAccess()
  checkpoint()
  if (period?.startsWith('custom-') && !startDate && !endDate) {
    const match = /^custom-(\d{4}-\d{2}-\d{2})-(\d{4}-\d{2}-\d{2})$/.exec(period)
    if (match) {
      startDate = match[1]
      endDate = match[2]
    }
  }
  if (startDate && endDate) {
    const custom = customPeriod(startDate, endDate)
    capturePeriod(custom)
    const selected = snapshots.get(custom.key)
    if (!selected) throw new Error('未找到该日期范围的超期汇总')
    // 与月报/季报同口径：以结束日期为判定日，不再按预计回款日二次过滤
    return {
      period: selected.period,
      rows: selected.rows,
      periods: [...snapshots.values()]
        .map(({ period }) => period)
        .sort((a, b) => b.end.localeCompare(a.end))
    }
  }
  const selected = snapshots.get(period || completedBondPeriods(todayDate()).month.key)
  if (!selected) throw new Error('未找到该期间的超期汇总')
  return {
    period: selected.period,
    rows: selected.rows,
    periods: [...snapshots.values()]
      .map(({ period }) => period)
      .sort((a, b) => b.end.localeCompare(a.end))
  }
}

/** 已审批通过的履约保证金延期按审批日期归期，同笔费用的多次延期分别留痕。 */
export function getBondExtensionReportMock(
  periodKey?: string,
  startDate?: string,
  endDate?: string
) {
  assertReportAccess()
  if (periodKey?.startsWith('custom-') && !startDate && !endDate) {
    const match = /^custom-(\d{4}-\d{2}-\d{2})-(\d{4}-\d{2}-\d{2})$/.exec(periodKey)
    if (match) {
      startDate = match[1]
      endDate = match[2]
    }
  }
  if (startDate && endDate) {
    const custom = customPeriod(startDate, endDate)
    const fees = new Map(
      source
        .getFees()
        .filter((fee) => fee.feeType === '履约保证金')
        .map((fee) => [fee.id, fee])
    )
    const rows: BondExtensionReportRow[] = source.getExtensions().flatMap((record) => {
      const fee = fees.get(record.feeId)
      const approvedOn = record.reviewTime?.slice(0, 10)
      if (
        !fee ||
        record.status !== '已通过' ||
        !approvedOn ||
        approvedOn < startDate ||
        approvedOn > endDate
      )
        return []
      const oldDueDate = record.oldDueDate || ''
      return [
        {
          extensionId: record.id,
          feeId: record.feeId,
          code: fee.code,
          project: source.biddingName(fee),
          applicant: record.applicant,
          ...applicantIdentity(record.applicantId),
          oldDueDate,
          newDueDate: record.newDueDate,
          extensionDays: oldDueDate ? bondOverdueDays(oldDueDate, record.newDueDate) : null,
          reason: record.reason,
          approvedOn
        }
      ]
    })
    const { month, quarter } = completedBondPeriods(todayDate())
    return {
      period: custom,
      periods: [month, quarter, custom],
      rows: rows.sort((a, b) => b.approvedOn.localeCompare(a.approvedOn))
    }
  }
  const today = todayDate()
  const { month, quarter } = completedBondPeriods(today)
  const periods = new Map([
    [month.key, month],
    [quarter.key, quarter]
  ])
  const fees = new Map(
    source
      .getFees()
      .filter((fee) => fee.feeType === '履约保证金')
      .map((fee) => [fee.id, fee])
  )
  const target = periodKey || month.key
  const rows: BondExtensionReportRow[] = []
  for (const record of source.getExtensions()) {
    const fee = fees.get(record.feeId)
    const approvedOn = record.reviewTime?.slice(0, 10)
    if (
      !fee ||
      record.status !== '已通过' ||
      !approvedOn ||
      !/^\d{4}-\d{2}-\d{2}$/.test(approvedOn)
    ) {
      continue
    }
    const containingMonth = bondPeriodContaining(approvedOn, 'month')
    const containingQuarter = bondPeriodContaining(approvedOn, 'quarter')
    for (const period of [containingMonth, containingQuarter]) {
      if (period.end < today) periods.set(period.key, period)
    }
    if (target !== containingMonth.key && target !== containingQuarter.key) continue
    const oldDueDate = record.oldDueDate || ''
    rows.push({
      extensionId: record.id,
      feeId: record.feeId,
      code: fee.code,
      project: source.biddingName(fee),
      applicant: record.applicant,
      ...applicantIdentity(record.applicantId),
      oldDueDate,
      newDueDate: record.newDueDate,
      extensionDays: oldDueDate ? bondOverdueDays(oldDueDate, record.newDueDate) : null,
      reason: record.reason,
      approvedOn
    })
  }
  const period = periods.get(target)
  if (!period) throw new Error('未找到该期间的履约保证金延期汇总')
  return {
    period,
    periods: [...periods.values()].sort((a, b) => b.end.localeCompare(a.end)),
    rows: rows.sort(
      (a, b) => b.approvedOn.localeCompare(a.approvedOn) || b.extensionId - a.extensionId
    )
  }
}

/** 只返回对应期间已列出的费用申请单。超期汇总使用期末封存的详情。 */
export function getBondReportFeeDetailMock(period: string, feeId: number, extension = false) {
  const report = extension ? getBondExtensionReportMock(period) : getBondOverdueReportMock(period)
  if (!report.rows.some((row) => row.feeId === feeId)) throw new Error('费用不在该期间汇总中')
  if (!extension) {
    const detail = snapshots.get(report.period.key)?.details.get(feeId)
    if (!detail) throw new Error('该费用的期末详情不存在')
    return detail
  }
  const fee = source.getFees().find((item) => item.id === feeId)
  if (!fee) throw new Error('费用记录不存在')
  return source.getDetail(fee)
}

/**
 * 复用投标费用存量数据。
 * 投标保证金超期、履约保证金延期的月报/季报不再向工作台派发待办（财务不需要该提醒），
 * 汇总仍在投标费用页按需查看；历史已派发的同类待办一律隐藏。
 */
export function bindBondOverdueReportSource(deps: ReportSource) {
  source = deps
  registerMockBeforeWrite(checkpoint)
  registerReminderAccessGuard(SOURCE_TYPE, () => 'hidden')
  registerReminderAccessGuard(EXTENSION_SOURCE_TYPE, () => 'hidden')
}
