import request from '@/utils/http'
import type { BondPeriod } from '@/utils/bidBondOverduePeriods'
import type { ApprovalFlowInstance } from './approvalFlow'
import type { BiddingFee, FeeExtension, FeeOverdueFeedback, FeeRepayment } from './biddingFee'

export type BondReportKind = BondPeriod['kind'] | 'custom'

export interface BondReportPeriod extends Omit<BondPeriod, 'kind'> {
  kind: BondReportKind
  start?: string
}

export interface BondReportQuery {
  period?: string
  startDate?: string
  endDate?: string
}

export interface BondOverdueReportRow {
  feeId: number
  code: string
  project: string
  applicant: string
  /** 申请人的人员档案编号（D84：申请人选项按编号去重，缺编号为 null） */
  applicantId: number | null
  /** 申请人工号（选项显示「姓名（工号）」，无工号为空串） */
  applicantCode: string
  due: string
  overdueDays: number
  balance: number
  feedback: string
  nextRemindTime: string
}

export interface BondOverdueReport {
  period: BondReportPeriod
  periods: BondReportPeriod[]
  rows: BondOverdueReportRow[]
}

export interface BondExtensionReportRow {
  extensionId: number
  feeId: number
  code: string
  project: string
  applicant: string
  /** 申请人的人员档案编号（D84：申请人选项按编号去重，缺编号为 null） */
  applicantId: number | null
  /** 申请人工号（选项显示「姓名（工号）」，无工号为空串） */
  applicantCode: string
  oldDueDate: string
  newDueDate: string
  extensionDays: number | null
  reason: string
  approvedOn: string
}

export interface BondExtensionReport {
  period: BondReportPeriod
  periods: BondReportPeriod[]
  rows: BondExtensionReportRow[]
}

export interface BondReportFeeDetail {
  fee: BiddingFee
  extensions: FeeExtension[]
  repayments: FeeRepayment[]
  feedbacks: FeeOverdueFeedback[]
  flows: ApprovalFlowInstance[]
  asOf?: string
}

const REPORT_PATH = '/admin/crm/bidding/fee/overdue-report'

/** 查询当前用户是否能查看财务汇总。 */
export function getBondOverdueReportAccess() {
  return request.get<boolean>({ url: `${REPORT_PATH}/access`, showErrorMessage: false })
}

/** 查询指定期间的期末快照，缺省时返回最近月报。 */
export function getBondOverdueReport(query?: BondReportQuery | string) {
  const params = typeof query === 'string' ? { period: query } : query
  return request.get<BondOverdueReport>({ url: REPORT_PATH, params })
}

/** 查询履约保证金已获批的延期汇总。 */
export function getBondExtensionReport(query?: BondReportQuery | string) {
  const params = typeof query === 'string' ? { period: query } : query
  return request.get<BondExtensionReport>({ url: `${REPORT_PATH}/extensions`, params })
}

/** 查询汇总中所列的费用申请单及其关联记录。 */
export function getBondReportFeeDetail(period: string, feeId: number, extension = false) {
  return request.get<BondReportFeeDetail>({
    url: `${REPORT_PATH}/detail/${feeId}`,
    params: { period, ...(extension ? { kind: 'extension' } : {}) }
  })
}
