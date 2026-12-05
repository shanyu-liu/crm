export type CustomerGrade = 'A' | 'B' | 'C'

export const customerGradeLabel: Record<CustomerGrade, string> = {
  A: 'A（重点客户）',
  B: 'B（成长客户）',
  C: 'C（普通客户）'
}

/** 将客户等级快照转为统一展示文案，兼容历史单据缺失等级。 */
export function formatCustomerGrade(grade?: string | null): string {
  return grade && grade in customerGradeLabel ? customerGradeLabel[grade as CustomerGrade] : '—'
}
