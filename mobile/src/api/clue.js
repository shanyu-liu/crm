/**
 * 线索 API（复用 admin 接口定义，路径与后台一致）
 * - getClueList：GET /admin/crm/clue/list 线索列表（validStatus 1 有效 / 2 已作废）
 * - getClueDetail：GET /admin/crm/clue/detail/:id
 * - addClue：POST /admin/crm/clue/add；updateClue：PUT /admin/crm/clue/update/:id
 * - getClueFollowList：GET /admin/crm/clue/follow/list/:clueId；addClueFollow：POST /admin/crm/clue/follow/add
 * - voidClue：POST /admin/crm/clue/void/:id；restoreClue：POST /admin/crm/clue/restore/:id
 * - convertClueToOpportunity：POST /admin/crm/clue/convert/:id 提交转商机审批
 * - getCluePendingList：GET /admin/crm/clue/pending 线索分配列表
 * - assignClue：POST /admin/crm/clue/assign；batchAssignClue：POST /admin/crm/clue/batch-assign
 * - recommendClueOwner：GET /admin/crm/clue/recommend-owner/:id 按地域规则推荐负责人
 * - getClueSeaPoolList：GET /admin/crm/clue-sea/list；claimClue：POST /admin/crm/clue-sea/claim/:id
 * - getClueCreatorOptions：GET 创建人候选
 */
export {
  getClueList,
  getClueDetail,
  addClue,
  updateClue,
  getClueFollowList,
  addClueFollow,
  voidClue,
  restoreClue,
  convertClueToOpportunity,
  getCluePendingList,
  assignClue,
  batchAssignClue,
  recommendClueOwner,
  getClueSeaPoolList,
  claimClue,
  isClueInSeaPool,
  getClueCreatorOptions,
  clueConvertStateOf,
  clueAssignStatusMap,
  sourceTypeMap,
  CLUE_SOURCE_TYPE_OPTIONS,
  CLUE_CONVERT_STATE_OPTIONS,
  CLUE_ASSIGN_STATUS_OPTIONS,
  CLUE_FOLLOW_TYPES
} from '@admin/api/clue'

/**
 * 客户下拉选项（只含审批通过的客户）
 * GET /admin/crm/customer/options
 */
export { getCustomerOptions, gradeTagMap } from '@admin/api/customer'

/**
 * 转商机前查重：同所属客户 + 同联系人姓名的在跟商机
 * GET /admin/crm/opportunity/check-duplicate
 */
export { checkOpportunityDuplicate } from '@admin/api/opportunity'
