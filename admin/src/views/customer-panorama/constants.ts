/** 客户全景页共享常量：页面与左侧树面板同源，避免两处各写一份映射 */

export type TagType = 'info' | 'primary' | 'success' | 'danger'

/** 客户状态标签映射（2 值：1 潜在客户 / 2 合作客户） */
export const statusTagMap: Record<number, { label: string; type: TagType }> = {
  1: { label: '潜在客户', type: 'info' },
  2: { label: '合作客户', type: 'success' }
}
