/** 移除审批摘要中重复的客户单位名称，同时保留其余补充说明。 */
export function getApprovalSummaryText(summary?: string | null, customerName?: string | null) {
  const summaryText = summary?.trim() ?? ''
  const customerText = customerName?.trim() ?? ''
  if (!summaryText) return ''
  if (!customerText) return summaryText
  if (summaryText === customerText) return ''

  const duplicatePrefix = `客户单位：${customerText}`
  if (!summaryText.startsWith(duplicatePrefix)) return summaryText

  const remainder = summaryText.slice(duplicatePrefix.length)
  if (!remainder) return ''
  if (!remainder.startsWith('；')) return summaryText
  return remainder.slice(1).trim()
}
