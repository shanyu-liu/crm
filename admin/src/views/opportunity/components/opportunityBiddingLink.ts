/** 商机详情中的招投标项目展示信息；未立项的商机不产生可点击关联。 */
export function getOpportunityBiddingLink(opportunity: {
  biddingId?: number | null
  biddingName?: string | null
  biddingCode?: string
}): { id: number; label: string } | null {
  if (!opportunity.biddingId) return null
  return {
    id: opportunity.biddingId,
    label:
      opportunity.biddingName?.trim() || opportunity.biddingCode || `项目 #${opportunity.biddingId}`
  }
}
