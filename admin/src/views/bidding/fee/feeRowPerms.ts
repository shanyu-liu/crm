// 投标费用行操作下拉项与按钮权限动作的对应：FeeRowActions 过滤下拉项、列表页判定操作列显隐共用，避免两处口径不一致

/** 行操作下拉项 key */
export type FeeRowItemKey =
  | 'submit'
  | 'void'
  | 'edit'
  | 'repay'
  | 'toAgency'
  | 'toCost'
  | 'toPerformance'
  | 'reimburse'
  | 'terminate'
  | 'extend'
  | 'overdue'

/** 下拉项 → 权限标识末段动作；四种转化（含经营费用报销）统一按 convert 授权 */
export const FEE_ROW_ITEM_PERM: Record<FeeRowItemKey, string> = {
  submit: 'submit',
  void: 'void',
  edit: 'edit',
  repay: 'repay',
  toAgency: 'convert',
  toCost: 'convert',
  toPerformance: 'convert',
  reimburse: 'convert',
  terminate: 'terminate',
  extend: 'extend',
  overdue: 'overdue'
}

/** 下拉项涉及的全部权限动作（去重） */
export const FEE_ROW_PERM_ACTIONS: readonly string[] = [
  ...new Set(Object.values(FEE_ROW_ITEM_PERM))
]
