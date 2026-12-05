import request from '@/utils/http'

export interface StaleLeadReleaseRule {
  clueEnabled: boolean
  clueDays: number
  opportunityEnabled: boolean
  opportunityDays: number
}

export function getStaleLeadReleaseRule() {
  return request.get<StaleLeadReleaseRule>({ url: '/admin/crm/stale-lead-release-rule' })
}

export function saveStaleLeadReleaseRule(data: StaleLeadReleaseRule) {
  return request.put({ url: '/admin/crm/stale-lead-release-rule', data })
}
