import type { CustomerPanoramaStats } from '../../api/customer'
import type { FieldLinkageRule, PlacementFieldItem } from '../../api/dictionary'
import { applyLinkage, isPlacementUsable } from '../../components/DynamicForm/linkageEngine'
import {
  customerOverviewLocation,
  supportsPlacementField
} from '../../config/placementFieldSupport'

export function resolveOverviewLayout(
  fields: PlacementFieldItem[],
  rules: FieldLinkageRule[],
  stats: CustomerPanoramaStats
) {
  const supported = fields.filter(
    (field) =>
      isPlacementUsable(field) &&
      (field.nodeType === 'group' ||
        supportsPlacementField(customerOverviewLocation, field.dictCode))
  )
  return applyLinkage(supported, rules, { ...stats }).sort(
    (left, right) => left.orderNum - right.orderNum
  )
}
