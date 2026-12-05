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
  ]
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
