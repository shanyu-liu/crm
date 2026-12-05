export interface OpportunityTraceLike {
  source?: number | null
  sourceClueId?: number | null
  sourceClueName?: string | null
  sourceClueCode?: string | null
  sourceRefType?: number | null
  sourceRefId?: number | null
  sourceRefName?: string | null
  sourceRefCode?: string | null
}

/** 来源线索存在任一可展示信息时即视为有来源线索，兼容历史快照不完整的数据。 */
export function hasOpportunitySourceClue(detail?: OpportunityTraceLike | null) {
  if (!detail) return false
  return (
    Number(detail.source) === 5 ||
    detail.sourceClueId != null ||
    Boolean(detail.sourceClueName?.trim()) ||
    Boolean(detail.sourceClueCode?.trim())
  )
}

/** 来源线索展示文案：名称优先，其次业务编号，最后以主键兜底。 */
export function sourceClueDisplay(detail?: OpportunityTraceLike | null) {
  if (!detail) return '-'
  return (
    detail.sourceClueName?.trim() ||
    detail.sourceClueCode?.trim() ||
    (detail.sourceClueId != null ? `线索 #${detail.sourceClueId}` : '-')
  )
}

/** 溯源实体存在类型且至少有一项快照/主键时才展示。 */
export function hasOpportunitySourceRef(detail?: OpportunityTraceLike | null) {
  if (!detail || ![3, 4].includes(Number(detail.sourceRefType))) return false
  return (
    detail.sourceRefId != null ||
    Boolean(detail.sourceRefName?.trim()) ||
    Boolean(detail.sourceRefCode?.trim())
  )
}
