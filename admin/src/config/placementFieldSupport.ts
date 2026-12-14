import type { ClueAssignConfig } from '../api/clue'
import type { CustomerPanoramaStats } from '../api/customer'
import type { FieldsByLocationParams } from '../api/dictionary'

export const customerOverviewLocation = {
  menu: 'customer',
  subPage: 'customer_panorama',
  subModule: 'panorama_overview'
}

export const assignmentRuleLocation = {
  menu: 'system_config',
  subPage: 'sys_assign_rule',
  subModule: 'rule_basic'
}

/** 招投标立项分配接收人表单：页面只读写接收人和配置区域两个字段 */
export const biddingAssignReceiverLocation = {
  menu: 'system_config',
  subPage: 'sys_bidding_assign_receiver',
  subModule: 'config_basic'
}

/** 线索分配查看范围表单：页面只读写查看人和配置区域两个字段 */
export const clueViewScopeLocation = {
  menu: 'system_config',
  subPage: 'sys_clue_view_scope',
  subModule: 'config_basic'
}

/** 商机分配查看范围表单：同上 */
export const opportunityViewScopeLocation = {
  menu: 'system_config',
  subPage: 'sys_opportunity_view_scope',
  subModule: 'config_basic'
}

const fixedFields = [
  [
    customerOverviewLocation,
    [
      'opportunityCount',
      'activeOpportunities',
      'contractCount',
      'totalAmount',
      'receivedAmount',
      'activeContracts',
      'visitCount'
    ] satisfies (keyof CustomerPanoramaStats)[]
  ],
  [
    assignmentRuleLocation,
    ['enabled', 'regionAssignments', 'remark'] satisfies (keyof ClueAssignConfig)[]
  ],
  [biddingAssignReceiverLocation, ['receiverId', 'regions']],
  [clueViewScopeLocation, ['viewerId', 'regions']],
  [opportunityViewScopeLocation, ['viewerId', 'regions']]
] as const

export function fieldCodesForPlacement(
  location: FieldsByLocationParams
): readonly string[] | undefined {
  return fixedFields.find(
    ([position]) =>
      position.menu === location.menu &&
      position.subPage === location.subPage &&
      position.subModule === location.subModule
  )?.[1]
}

export function supportsPlacementField(location: FieldsByLocationParams, code: string): boolean {
  return fieldCodesForPlacement(location)?.includes(code) ?? true
}
