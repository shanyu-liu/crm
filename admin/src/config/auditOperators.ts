// 系统操作日志「操作人」筛选的固定项（D87）：非人员操作人，日志上 operatorId 恒为空。
// 前端下拉与 mock 查询共用此表，取值用英文键传参，避免与人员档案编号混在同一参数里被当成非法编号丢弃

/** 固定操作人：value 为查询参数 operatorFixed 的取值，label 为日志上记录的操作人名称 */
export const AUDIT_FIXED_OPERATORS = [
  { value: 'system', label: '系统' },
  { value: 'anonymous', label: '未登录' }
] as const

/** 固定操作人取值 */
export type AuditFixedOperator = (typeof AUDIT_FIXED_OPERATORS)[number]['value']

/**
 * 按取值查固定操作人名称
 * @param value 查询参数 operatorFixed 原值
 * @returns 操作人名称；未传或不在固定项内时为 null（按未选处理）
 */
export function auditFixedOperatorName(value: unknown): string | null {
  return AUDIT_FIXED_OPERATORS.find((f) => f.value === value)?.label ?? null
}
