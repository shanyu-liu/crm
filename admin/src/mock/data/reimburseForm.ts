// @ts-nocheck
// 经营费用报销（日常 / 公摊）申请表单：入参清洗 + 提交必填校验。
// 叶子模块：只依赖 organization（其不 import 任何业务模块），无模块顶层调用，不会引入 TDZ。
import { getDepartmentNameByIdMock, getUserNameByIdMock } from '../organization'

export const REIMBURSE_TYPES = ['日常报销', '公摊报销']
export const REIMBURSE_SUBJECTS = ['投标费用', '业务招待费', '差旅费', '办公费', '其他经营费用']

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100
const toBool = (v) => v === true
const toText = (v, max) =>
  String(v ?? '')
    .trim()
    .slice(0, max)
const toFiles = (v) =>
  Array.isArray(v)
    ? v.filter((f) => f && f.name).map((f) => ({ name: String(f.name), size: Number(f.size) || 0 }))
    : []

function normalizeItem(it = {}, shared) {
  const amount = round2(it.amount)
  // 进项税来自所选发票；钳到 [0, 含税金额]，防止不含税为负
  const tax = Math.min(Math.max(round2(it.tax), 0), Math.max(amount, 0))
  const rawNet = it.netAmount
  const isLong = toBool(it.isLongAmortize)
  return {
    subject: shared ? '' : toText(it.subject, 50),
    content: shared ? '' : toText(it.content, 200),
    biddingId: shared ? Number(it.biddingId) || null : null,
    occurDate: toText(it.occurDate, 10),
    billCount: Math.max(0, Math.floor(Number(it.billCount) || 0)),
    isVatSpecial: toBool(it.isVatSpecial),
    amount,
    tax,
    netAmount: rawNet === null || rawNet === undefined || rawNet === '' ? null : round2(rawNet),
    isLongAmortize: isLong,
    amortizeStart: isLong ? toText(it.amortizeStart, 7) : '',
    amortizeEnd: isLong ? toText(it.amortizeEnd, 7) : '',
    shareDeptId: shared ? Number(it.shareDeptId) || null : null,
    feeYear: shared ? toText(it.feeYear, 4) : ''
  }
}

/** 表单入参清洗：只留已知字段、数字/布尔归一；报销类型非法时返回 null */
export function normalizeReimburseExpense(e = {}) {
  const reimburseType = String(e.reimburseType || '')
  if (!REIMBURSE_TYPES.includes(reimburseType)) return null
  const shared = reimburseType === '公摊报销'
  return {
    reimburseType,
    deptId: Number(e.deptId) || null,
    reimburserId: Number(e.reimburserId) || null,
    payerUnit: toText(e.payerUnit, 100),
    biddingId: shared ? null : Number(e.biddingId) || null,
    subject: shared ? toText(e.subject, 50) : '',
    content: shared ? toText(e.content, 200) : '',
    mergeInvoice: shared && toBool(e.mergeInvoice),
    allElectronicInvoice: toBool(e.allElectronicInvoice),
    offsetAmount: round2(e.offsetAmount),
    accounts: (Array.isArray(e.accounts) ? e.accounts : []).map((a = {}) => ({
      accountName: toText(a.accountName, 100),
      bankName: toText(a.bankName, 100),
      branchName: toText(a.branchName, 100),
      accountNo: toText(a.accountNo, 32),
      amount: round2(a.amount),
      payeeType: toText(a.payeeType, 20)
    })),
    items: (Array.isArray(e.items) ? e.items : []).map((it) => normalizeItem(it, shared)),
    remark: toText(e.remark, 500),
    attachments: toFiles(e.attachments),
    otherAttachments: toFiles(e.otherAttachments)
  }
}

/** 单条明细必填校验 */
function assertItem(it, i, shared, biddingExists) {
  const n = `报销明细第 ${i + 1} 条`
  if (shared) {
    if (!it.biddingId) throw new Error(`${n}：请选择项目名称`)
    if (!biddingExists(it.biddingId)) throw new Error(`${n}：项目不存在`)
    if (it.shareDeptId && !getDepartmentNameByIdMock(it.shareDeptId))
      throw new Error(`${n}：公摊部门不存在`)
  } else {
    if (!REIMBURSE_SUBJECTS.includes(it.subject)) throw new Error(`${n}：请选择预算科目`)
    if (!it.content) throw new Error(`${n}：报销内容不能为空`)
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(it.occurDate)) throw new Error(`${n}：请选择发生日期`)
  if (!(it.billCount > 0)) throw new Error(`${n}：单据张数须大于 0`)
  if (!(it.amount > 0)) throw new Error(`${n}：单据总金额(含税)须大于 0`)
  if (it.netAmount != null && (it.netAmount < 0 || it.netAmount > it.amount))
    throw new Error(`${n}：单据总金额(不含税)不能超过含税金额`)
  if (it.isLongAmortize) {
    const ym = /^\d{4}-\d{2}$/
    if (!ym.test(it.amortizeStart)) throw new Error(`${n}：请选择摊销开始月份`)
    if (!ym.test(it.amortizeEnd)) throw new Error(`${n}：请选择摊销结束月份`)
    if (it.amortizeEnd < it.amortizeStart) throw new Error(`${n}：摊销结束月份不能早于开始月份`)
  }
}

/**
 * 提交时的必填校验（与前端同口径；草稿不走）。
 * 返回报销明细含税合计；合计须等于冲销金额（收款人固定「不需支付」，应付为 0）
 */
export function assertReimburseExpense(e, biddingExists) {
  const shared = e.reimburseType === '公摊报销'
  if (!e.deptId || !getDepartmentNameByIdMock(e.deptId)) throw new Error('请选择部门')
  if (!e.reimburserId || !getUserNameByIdMock(e.reimburserId)) throw new Error('请选择报销人')
  if (!e.payerUnit) throw new Error('请选择出款单位')
  if (shared) {
    if (!REIMBURSE_SUBJECTS.includes(e.subject)) throw new Error('请选择预算科目')
    if (!e.content) throw new Error('报销内容不能为空')
  } else {
    if (!e.biddingId) throw new Error('请选择项目名称')
    if (!biddingExists(e.biddingId)) throw new Error('项目不存在')
  }
  if (!e.items.length) throw new Error('报销明细至少一条')
  e.items.forEach((it, i) => assertItem(it, i, shared, biddingExists))
  if (!(e.offsetAmount > 0)) throw new Error('冲销金额须大于 0')
  const total = round2(e.items.reduce((s, it) => s + it.amount, 0))
  if (total !== e.offsetAmount)
    throw new Error(
      `报销明细合计(含税) ${total.toLocaleString()} 元须等于冲销金额 ${e.offsetAmount.toLocaleString()} 元`
    )
  return total
}
