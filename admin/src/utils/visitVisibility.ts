/** 拜访记录可见范围，缺省为本人及上级可见。 */
export const VISIT_VISIBILITY_LABELS = {
  superiors: '本人及上级可见',
  private: '仅自己可见'
} as const

export type VisitVisibility = keyof typeof VISIT_VISIBILITY_LABELS

/** 展示可见范围，兼容未设置范围的历史记录。 */
export function getVisitVisibilityLabel(visibility: unknown): string {
  return VISIT_VISIBILITY_LABELS[visibility === 'private' ? 'private' : 'superiors']
}

/** 超级管理员可以只读查看其他人的私密拜访。 */
export function isVisitReadOnly(
  record?: {
    visibility?: VisitVisibility
    canChangeVisibility?: boolean
  } | null
): boolean {
  return record?.visibility === 'private' && !record.canChangeVisibility
}
