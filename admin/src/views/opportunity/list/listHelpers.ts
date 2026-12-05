/**
 * 商机列表页的纯逻辑辅助：列可见性规则、作废恢复判定、列渲染取值
 * 抽出以控制 index.vue 体量，且这些规则不依赖组件状态、可被其他入口复用
 */

/**

 * 进行中 Tab 这几列恒为空值，故在非作废 Tab 隐藏
 */
export const VOID_ONLY_COLUMNS = ['voidReason']

/**
 * 判断下次跟进时间是否逾期（逾期项在列表以危险色标示）
 * @param time 下次跟进时间，空值视为未设置、不算逾期
 */
export function isOverdue(time: string | null) {
  return !!time && new Date(time).getTime() < Date.now()
}
