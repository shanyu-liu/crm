/**
 * 商机 API（复用 admin 接口定义，路径与后台一致）
 * - getOpportunityList：GET /admin/crm/opportunity/list；getVoidOpportunityList：GET /admin/crm/opportunity/void-list
 * - getOpportunityDetail：GET /admin/crm/opportunity/detail/:id
 * - addOpportunity：POST /admin/crm/opportunity/add；updateOpportunity：PUT /admin/crm/opportunity/update
 * - checkOpportunityDuplicate：GET /admin/crm/opportunity/check-duplicate
 * - submitOpportunityDuplicateApproval：POST /admin/crm/opportunity/duplicate-approval
 * - getFollowList：GET /admin/crm/opportunity/follow/list/:id；addFollow：POST /admin/crm/opportunity/follow/add
 * - adjustOpportunityStage：POST /admin/crm/opportunity/adjust-stage/:id（含作废 8）
 * - restoreOpportunity：POST /admin/crm/opportunity/restore/:id
 * - convertToBidding：POST /admin/crm/opportunity/convert-to-bidding/:id
 * - getPendingAssignList：GET /admin/crm/opportunity-assign/pending
 * - manualAssign：POST /admin/crm/opportunity-assign/manual；batchAssign：POST /admin/crm/opportunity-assign/batch
 * - getSeaPoolList：GET /admin/crm/opportunity-sea/list；claimOpportunity：POST /admin/crm/opportunity-sea/claim/:id
 */
export {
  getOpportunityList,
  getVoidOpportunityList,
  getOpportunityDetail,
  addOpportunity,
  updateOpportunity,
  checkOpportunityDuplicate,
  submitOpportunityDuplicateApproval,
  getFollowList,
  addFollow,
  adjustOpportunityStage,
  restoreOpportunity,
  convertToBidding,
  getPendingAssignList,
  manualAssign,
  batchAssign,
  getSeaPoolList,
  claimOpportunity,
  createSupportFields,
  createCompactFields,
  mapMultiLabels,
  SOURCE_OPTIONS,
  SOURCE_FILTER_OPTIONS,
  sourceMap,
  convertStatusMap,
  LEAD_LEVEL_OPTIONS,
  leadLevelTagMap,
  STAGE_OPTIONS,
  STAGE_ADJUST_OPTIONS,
  stageTagMap,
  BUSINESS_TYPE_OPTIONS,
  businessTypeMap,
  LABOR_SERVICE_OPTIONS,
  SERVICE_POST_OPTIONS,
  SUBCONTRACT_OPTIONS,
  ECONOMIC_RESP_OPTIONS,
  OPPO_INDUSTRY_LINE_OPTIONS,
  ASSIGN_STATUS_OPTIONS,
  assignStatusMap
} from '@admin/api/opportunity'
