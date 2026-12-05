// 费用转项目成本结转表单（其他支出 / 通用结算支出）共享常量与工具
import type {
  TransferAccount,
  TransferExpense,
  TransferFormKind,
  TransferSettleItem
} from '@/api/biddingFee'

/** 结转不实际出款：出款清单固定一行「1111不需支付」 */
export const NO_PAY_TEXT = '1111不需支付'

/** 通用结算支出「收款对象」 */
export const TRANSFER_PAYEE_OPTIONS = ['企业', '个人']

/** 通用结算支出「付款方式」 */
export const TRANSFER_PAY_METHODS = ['转账']

/** 附件1 仅允许 PDF / 图片 */
export const PDF_IMAGE_ACCEPT = '.pdf,.png,.jpg,.jpeg'

/** 金额两位小数 */
export function formatAmount(v: unknown): string {
  const n = Number(v)
  return Number.isFinite(n) ? n.toFixed(2) : '0.00'
}

/** 进项增值税税率（专票适用税率） */
export const INPUT_TAX_RATES = ['13%', '9%', '6%', '3%', '1%']

/** 金额(不含税) = 含税 − 税金；非专票税金按 0 计 */
export function netOf(item: TransferSettleItem): number {
  const tax = item.isVatSpecial ? Number(item.tax) || 0 : 0
  return Math.round(((Number(item.amount) || 0) - tax) * 100) / 100
}

export function emptySettleItem(): TransferSettleItem {
  return {
    projectId: null,
    content: '',
    isVatSpecial: false,
    deductCost: false,
    amount: 0,
    taxRate: '',
    tax: 0
  }
}

/** 固定「不需支付」账号行；其他支出收款对象固定企业、金额 0 */
export function noPayAccount(kind: TransferFormKind): TransferAccount {
  return {
    accountName: NO_PAY_TEXT,
    bankName: NO_PAY_TEXT,
    branchName: NO_PAY_TEXT,
    accountNo: NO_PAY_TEXT,
    amount: 0,
    payeeType: kind === 'other' ? '企业' : ''
  }
}

export function emptyExpense(kind: TransferFormKind): TransferExpense {
  return {
    kind,
    payContent: '',
    applyDeptId: null,
    payDate: '',
    payMethod: '转账',
    promisedInvoiceDate: '',
    isCoManagedAccount: false,
    isDelayPay: false,
    allElectronicInvoice: false,
    isOtherPayout: false,
    contractIds: [],
    accounts: [noPayAccount(kind)],
    items: [emptySettleItem()],
    remark: '',
    attachments: [],
    otherAttachments: []
  }
}
