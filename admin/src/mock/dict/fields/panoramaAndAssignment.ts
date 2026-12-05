import type { DictFieldType, FieldValidation } from '../../../api/dictionary'
import { loc } from '../placementCatalog'

const overview = loc('customer', 'customer_panorama', 'panorama_overview')
const assignment = loc('system_config', 'sys_assign_rule', 'rule_basic')
const timestamp = '2026-11-18 09:00:00'

function field(
  id: number,
  location: ReturnType<typeof loc>,
  dictCode: string,
  dictName: string,
  fieldType: DictFieldType,
  orderNum: number,
  colSpan: number,
  validation?: FieldValidation
) {
  const shared = { ...location, dictCode, status: 1, createTime: timestamp, updateTime: timestamp }
  return {
    definition: { ...shared, id, dictName, fieldType, validation },
    placement: {
      ...shared,
      id,
      orderNum,
      colSpan,
      visible: 1,
      nodeType: 'field',
      parentId: null,
      title: ''
    }
  }
}

const fields = [
  field(2600, overview, 'opportunityCount', '商机数量', 'number', 1, 8),
  field(2601, overview, 'activeOpportunities', '跟进商机', 'number', 2, 8),
  field(2602, overview, 'contractCount', '合同数量', 'number', 3, 8),
  field(2603, overview, 'totalAmount', '签约总额', 'amount', 4, 8),
  field(2604, overview, 'receivedAmount', '已收款(元)', 'amount', 5, 8),
  field(2605, overview, 'activeContracts', '履约合同', 'number', 6, 8),
  field(2606, overview, 'visitCount', '拜访次数', 'number', 7, 8),
  field(2607, assignment, 'enabled', '启用自动分配', 'switch', 1, 24),
  field(2608, assignment, 'regionAssignments', '地域人员配置', 'cascader', 3, 24),
  field(2609, assignment, 'remark', '规则说明', 'textarea', 2, 24, { maxLength: 200 })
]

export const panoramaAndAssignmentFields = fields.map(({ definition }) => definition)
export const panoramaAndAssignmentPlacements = fields.map(({ placement }) => placement)
