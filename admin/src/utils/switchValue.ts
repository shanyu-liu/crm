/** 将后端常见的布尔状态表示统一为 Element Plus 数字开关需要的 0/1。 */
export function normalizeBinarySwitchValue(value: unknown): 0 | 1 {
  if (value === true || value === 1 || value === '1') return 1
  return 0
}
