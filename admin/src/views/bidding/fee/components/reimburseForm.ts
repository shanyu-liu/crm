// 经营费用报销（日常 / 公摊）申请表单共享常量与工具
import type { BiddingFee, ReimburseExpense, ReimburseItem, ReimburseType } from '@/api/biddingFee'
import { noPayAccount } from './transferForm'

/** 明细不含税金额：导入带值取导入值，否则 含税 − 进项税 */
export function itemNetOf(item: ReimburseItem): number {
  if (item.netAmount != null) return item.netAmount
  return Math.round(((Number(item.amount) || 0) - (Number(item.tax) || 0)) * 100) / 100
}

/** 报销明细含税合计 */
export function itemsTotal(items: ReimburseItem[]): number {
  return Math.round(items.reduce((s, it) => s + (Number(it.amount) || 0), 0) * 100) / 100
}

/** 空明细；公摊明细默认带出费用所属项目 */
export function emptyReimburseItem(biddingId: number | null = null): ReimburseItem {
  return {
    subject: '',
    content: '',
    biddingId,
    occurDate: '',
    billCount: 0,
    isVatSpecial: false,
    amount: 0,
    tax: 0,
    netAmount: null,
    isLongAmortize: false,
    amortizeStart: '',
    amortizeEnd: '',
    shareDeptId: null,
    feeYear: ''
  }
}

/**
 * 新表单：部门 / 报销人默认当前登录人，出款单位与项目带出费用的，
 * 冲销金额默认全部可冲销金额；收款人固定「1111不需支付」、企业、金额 0
 */
export function emptyReimburse(
  type: ReimburseType,
  fee: BiddingFee,
  user: { id: number | null; departmentId: number | null },
  max: number
): ReimburseExpense {
  const shared = type === '公摊报销'
  return {
    reimburseType: type,
    deptId: user.departmentId,
    reimburserId: user.id,
    payerUnit: fee.payerUnit || '',
    biddingId: shared ? null : fee.biddingId,
    subject: '',
    content: '',
    mergeInvoice: false,
    allElectronicInvoice: false,
    offsetAmount: max,
    accounts: [noPayAccount('other')],
    items: [emptyReimburseItem(shared ? fee.biddingId : null)],
    remark: '',
    attachments: [],
    otherAttachments: []
  }
}

/** 冲销类型 / 冲销账目：按两张截图原样展示（日常：费用类型 + 单据ID；公摊：无 + 项目名_费用类型） */
export function offsetLabels(type: ReimburseType, fee: BiddingFee) {
  return type === '公摊报销'
    ? { offsetType: '无', offsetAccount: `${fee.biddingName}_${fee.feeType}` }
    : { offsetType: fee.feeType, offsetAccount: fee.code }
}
