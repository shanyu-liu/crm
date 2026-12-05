// 收款账号清单子表的选项与空行工具（原属已下线的往来付款模块，随 FeeAccountTable 迁入投标费用）
import type { PaymentAccount } from '@/api/biddingFee'

/** 总行 */
export const BANK_OPTIONS = [
  '中国工商银行',
  '中国农业银行',
  '中国银行',
  '中国建设银行',
  '交通银行',
  '招商银行',
  '中国邮政储蓄银行'
]

/** 整行未填写（六列全空、金额不大于 0）：提交时剔除，不做行内必填提示 */
export function isBlankAccount(a?: PaymentAccount): boolean {
  return (
    !a ||
    (!a.accountName?.trim() &&
      !a.bankName &&
      !a.branchName?.trim() &&
      !a.accountNo?.trim() &&
      !(Number(a.amount) > 0) &&
      !a.payeeType)
  )
}

/** 新增一行空账号 */
export function emptyAccount(): PaymentAccount {
  return { accountName: '', bankName: '', branchName: '', accountNo: '', amount: 0, payeeType: '' }
}
