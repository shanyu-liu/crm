/**
 * 投标费用申请表单（fee_form 编排）的条件字段：
 * 承诺提供发票时间只属招标代理费、预计回款时间只属保证金类、关联合同只属履约保证金。
 * 申请表单（FeeForm）、费用详情（FeeDetailDrawer）、审批回显（FeeApplyForm）共用，保证三处字段集合一致
 */
export const BOND_FEE_TYPES = ['投标保证金', '履约保证金']

export function feeFormHiddenCodes(feeType?: string | null): string[] {
  const t = feeType || ''
  return [
    ...(t === '招标代理费' ? [] : ['promisedInvoiceDate']),
    ...(BOND_FEE_TYPES.includes(t) ? [] : ['expectedRefundDate']),
    ...(t === '履约保证金' ? [] : ['contractId'])
  ]
}
