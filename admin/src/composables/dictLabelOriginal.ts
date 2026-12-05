/**
 * 字典改名前的代码原文索引（零依赖）
 *
 * 标签颜色按名称从固定色板取（utils/businessStatusTag），名称被数据字典改了以后色板查不到会变色。
 * dictLabelSync 改名时在这里登记「新名称 → 原文」，取色前换回原文，颜色始终跟状态走。
 * 单独成文件且不 import 任何模块：取色工具被大量 api 常量文件引用，引入请求链会成环。
 */

const originalByLabel = new Map<string, string>()

/**
 * 登记一次改名
 * @param name 字典里的新名称
 * @param original 代码里的原文
 */
export function recordOriginalLabel(name: string, original: string) {
  if (name !== original) originalByLabel.set(name, original)
}

/**
 * 撤销一条改名记录：同一项再次改名或改回原文时，先清掉它上一个名称的登记，
 * 否则上一个名称恰好是别的状态原文时，那个状态会按这里的原文取色
 * @param name 该项上一次显示的名称
 */
export function forgetOriginalLabel(name: string) {
  originalByLabel.delete(name)
}

/**
 * 取色用：把字典改过的名称换回代码原文；未改名的名称原样返回
 * @param label 当前显示名称
 */
export function originalLabelOf(label: string): string {
  return originalByLabel.get(label) ?? label
}
