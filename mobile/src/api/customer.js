/**
 * 客户档案 API（复用 admin 接口定义，路径与后台一致）
 * - getCustomerList：GET /admin/crm/customer/list
 * - getCustomerRelations：GET /admin/crm/customer/relations/:id 详情聚合（基本信息 + 关联线索/商机/拜访 + 上下级）
 * - addCustomer：POST /admin/crm/customer/add（走新增审批）
 * - updateCustomer：PUT /admin/crm/customer/update（生成待生效变更，审批通过后生效）
 * - setCustomerParent：PUT /admin/crm/customer/set-parent 调整上级挂靠（在途审批时拒绝）
 * - getCustomerTree：GET /admin/crm/customer/tree 上级客户候选树
 * - getKeyPersonList / addKeyPerson / updateKeyPerson / deleteKeyPerson：/admin/crm/customer/key-person/*
 * - getRegionMarketManagers：GET /admin/crm/region-market-manager/list 区域市场人员映射（本应归属人）
 */
export {
  getCustomerList,
  getCustomerRelations,
  addCustomer,
  updateCustomer,
  setCustomerParent,
  getCustomerTree,
  getCustomerDeptTree,
  pruneHiddenNonSoeFields,
  gradeTagMap,
  GRADE_OPTIONS
} from '@admin/api/customer'
export {
  getKeyPersonList,
  addKeyPerson,
  updateKeyPerson,
  deleteKeyPerson,
  attitudeTagMap,
  keyPersonStatusMap
} from '@admin/api/customerKeyPerson'
export { customerApprovalLabel, isApprovalLocked, CUSTOMER_APPROVAL_LABELS } from '@admin/api/customerApproval'
export { getRegionMarketManagers } from '@admin/api/regionMarketManager'
export { isNonSoeCategory, mergeHierarchyCustomers, CUSTOMER_ENUM } from '@admin/views/customer/archive/constants'
export { customerRegionPath, formatCustomerRegion } from '@admin/views/customer/archive/components/customerRegion'
export { resolveRegionMarketManagers, mergeMappedAssignees } from '@admin/views/customer/archive/regionMarketAssignees'
export { getKeyPersonApprovalFlows } from '@admin/views/customer/archive/components/keyPersonApproval'
