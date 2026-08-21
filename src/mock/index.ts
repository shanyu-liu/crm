/**
 * Mock 路由统一注册
 * VITE_USE_MOCK=true 时由 main.ts 动态导入
 */

import { mockRoute, extractId } from '@/utils/http/mockRegistry'

// ==================== 认证 ====================
import {
  mockLogin,
  mockGetUserMenuTree,
  mockLogout,
  mockGetPerms,
  mockRefreshToken,
  mockVerifyCaptcha,
  MOCK_USERS
} from './auth'

mockRoute('POST', '/admin/open/login', ({ data }) => mockLogin(data?.username, data?.password))
mockRoute('GET', '/admin/open/person', () => MOCK_USERS[0].userInfo)
mockRoute('GET', '/admin/open/permmenu', () => mockGetUserMenuTree())
mockRoute('POST', '/admin/open/logout', () => mockLogout())
mockRoute('GET', '/admin/open/perms', () => mockGetPerms())
mockRoute('POST', '/admin/open/refreshToken', ({ data }) => mockRefreshToken(data?.refreshToken))
// 注：图形验证码（/api/captcha/image）在 api/captcha.ts 内部直接走 mock，不经此注册表
mockRoute('GET', '/api/captcha/verify', () => mockVerifyCaptcha())

// ==================== 组织管理：部门 / 用户 / 岗位 ====================
import {
  getDepartmentTreeMock,
  getDepartmentListMock,
  addDepartmentMock,
  updateDepartmentMock,
  updateDepartmentStatusMock,
  deleteDepartmentMock,
  getUserListMock,
  getUserDetailMock,
  addUserMock,
  updateUserMock,
  deleteUserMock,
  batchDeleteUsersMock,
  updateUserStatusMock,
  moveUserMock
} from './organization'

import {
  getPositionListMock,
  addPositionMock,
  updatePositionMock,
  deletePositionMock
} from './position'

// 部门
mockRoute('GET', '/admin/sys/department/tree', ({ params }) => getDepartmentTreeMock(params))
mockRoute('GET', '/admin/sys/department/list', ({ params }) => getDepartmentListMock(params))
mockRoute('POST', '/admin/sys/department/add', ({ data }) => addDepartmentMock(data))
mockRoute('PUT', '/admin/sys/department/update', ({ data }) => updateDepartmentMock(data.id, data))
mockRoute('PUT', '/admin/sys/department/update-status', ({ data }) =>
  updateDepartmentStatusMock(data.id, data.status)
)
mockRoute('DELETE', '/admin/sys/department/delete/:id', ({ url }) => {
  deleteDepartmentMock(extractId(url))
  return {}
})

// 用户
mockRoute('GET', '/admin/sys/user/list', ({ params }) => getUserListMock(params))
mockRoute('GET', '/admin/sys/user/detail/:id', ({ url }) => getUserDetailMock(extractId(url)))
mockRoute('POST', '/admin/sys/user/add', ({ data }) => addUserMock(data))
mockRoute('PUT', '/admin/sys/user/update', ({ data }) => updateUserMock(data.id, data))
mockRoute('PUT', '/admin/sys/user/update-status', ({ data }) =>
  updateUserStatusMock(data.id, data.status)
)
mockRoute('POST', '/admin/sys/user/batch-delete', ({ data }) => batchDeleteUsersMock(data?.ids))
mockRoute('POST', '/admin/sys/user/move', ({ data }) =>
  moveUserMock(data.userId, data.departmentId)
)
mockRoute('DELETE', '/admin/sys/user/delete/:id', ({ url }) => {
  deleteUserMock(extractId(url))
  return {}
})

// 岗位
mockRoute('GET', '/admin/sys/position/list', ({ params }) => getPositionListMock(params))
mockRoute('POST', '/admin/sys/position/add', ({ data }) => addPositionMock(data))
mockRoute('PUT', '/admin/sys/position/update', ({ data }) => updatePositionMock(data.id, data))
mockRoute('DELETE', '/admin/sys/position/delete/:id', ({ url }) => {
  deletePositionMock(extractId(url))
  return {}
})

// ==================== 权限管理：角色 / 菜单 ====================
import {
  getRoleListMock,
  getRoleDetailMock,
  addRoleMock,
  updateRoleMock,
  deleteRoleMock,
  batchDeleteRolesMock,
  updateRoleStatusMock,
  getRoleMenusMock,
  setRoleMenusMock,
  getMenuTreeMock,
  getMenuListMock,
  addMenuMock,
  updateMenuMock,
  deleteMenuMock,
  updateMenuStatusMock
} from './permission'

// 角色
mockRoute('GET', '/admin/sys/role/list', ({ params }) => getRoleListMock(params))
mockRoute('GET', '/admin/sys/role/detail/:id', ({ url }) => getRoleDetailMock(extractId(url)))
mockRoute('POST', '/admin/sys/role/add', ({ data }) => addRoleMock(data))
mockRoute('PUT', '/admin/sys/role/update', ({ data }) => updateRoleMock(data.id, data))
mockRoute('PUT', '/admin/sys/role/update-status', ({ data }) =>
  updateRoleStatusMock(data.id, data.status)
)
mockRoute('POST', '/admin/sys/role/batch-delete', ({ data }) => batchDeleteRolesMock(data?.ids))
mockRoute('GET', '/admin/sys/role/getMenus/:id', ({ url }) => getRoleMenusMock(extractId(url)))
mockRoute('POST', '/admin/sys/role/setMenus', ({ data }) =>
  setRoleMenusMock(data.roleId, data.menuIds)
)
mockRoute('DELETE', '/admin/sys/role/delete/:id', ({ url }) => {
  deleteRoleMock(extractId(url))
  return {}
})

// ==================== 客户管理：客户档案 ====================
import {
  getCustomerListMock,
  getCustomerDetailMock,
  addCustomerMock,
  updateCustomerMock,
  deleteCustomerMock,
  setCustomerParentMock,
  getCustomerTreeMock,
  getCustomerOptionsMock,
  getCustomerRelationsMock
} from './customer'

mockRoute('GET', '/admin/crm/customer/list', ({ params }) => getCustomerListMock(params))
mockRoute('GET', '/admin/crm/customer/tree', () => getCustomerTreeMock())
mockRoute('GET', '/admin/crm/customer/options', () => getCustomerOptionsMock())
mockRoute('GET', '/admin/crm/customer/relations/:id', ({ url }) =>
  getCustomerRelationsMock(extractId(url))
)
mockRoute('GET', '/admin/crm/customer/detail/:id', ({ url }) =>
  getCustomerDetailMock(extractId(url))
)
mockRoute('POST', '/admin/crm/customer/add', ({ data }) => addCustomerMock(data))
mockRoute('PUT', '/admin/crm/customer/update', ({ data }) => updateCustomerMock(data.id, data))
mockRoute('PUT', '/admin/crm/customer/set-parent', ({ data }) =>
  setCustomerParentMock(data.id, data.parentId)
)
mockRoute('DELETE', '/admin/crm/customer/delete/:id', ({ url }) => {
  deleteCustomerMock(extractId(url))
  return {}
})

// 客户关键人信息
import {
  getKeyPersonListMock,
  addKeyPersonMock,
  updateKeyPersonMock,
  deleteKeyPersonMock,
  getKeyPersonDeliveryProjectsMock
} from './customerKeyPerson'

mockRoute('GET', '/admin/crm/customer/key-person/list', ({ params }) =>
  getKeyPersonListMock(params)
)
mockRoute('GET', '/admin/crm/customer/key-person/delivery-projects', ({ params }) =>
  getKeyPersonDeliveryProjectsMock(params?.keyPersonId)
)
mockRoute('POST', '/admin/crm/customer/key-person/add', ({ data }) => addKeyPersonMock(data))
mockRoute('PUT', '/admin/crm/customer/key-person/update', ({ data }) =>
  updateKeyPersonMock(data.id, data)
)
mockRoute('DELETE', '/admin/crm/customer/key-person/delete/:id', ({ url }) => {
  deleteKeyPersonMock(extractId(url))
  return {}
})

// ==================== 商机管理：商机 / 跟进 / 成本测算 / 审核 / 公海 / 无效池 ====================
import {
  getOpportunityListMock,
  getOpportunityDetailMock,
  addOpportunityMock,
  updateOpportunityMock,
  getFollowListMock,
  addFollowMock,
  submitCostEstimationMock,
  adjustOpportunityStageMock,
  convertToBiddingMock,
  getBiddingAssignListMock,
  getBiddingPendingInitListMock,
  assignBiddingOwnerMock,
  getBiddingAssignHistoryMock,
  getCrawlerAuditListMock,
  markValidMock,
  markInvalidMock,
  batchAuditMock,
  remarkValidMock,
  getSeaPoolListMock,
  claimOpportunityMock,
  getVoidOpportunityListMock,
  restoreOpportunityMock
} from './opportunity'

// 商机 CRUD
mockRoute('GET', '/admin/crm/opportunity/list', ({ params }) => getOpportunityListMock(params))
// 作废商机列表（stage=8）+ 恢复
mockRoute('GET', '/admin/crm/opportunity/void-list', ({ params }) =>
  getVoidOpportunityListMock(params)
)
mockRoute('POST', '/admin/crm/opportunity/restore/:id', ({ url }) =>
  restoreOpportunityMock(extractId(url))
)
mockRoute('GET', '/admin/crm/opportunity/detail/:id', ({ url }) =>
  getOpportunityDetailMock(extractId(url))
)
mockRoute('POST', '/admin/crm/opportunity/add', ({ data }) => addOpportunityMock(data))
mockRoute('PUT', '/admin/crm/opportunity/update', ({ data }) =>
  updateOpportunityMock(data.id, data)
)
// 跟进记录
mockRoute('GET', '/admin/crm/opportunity/follow/list/:id', ({ url }) =>
  getFollowListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/opportunity/follow/add', ({ data }) => addFollowMock(data))
// 成本测算与转招投标
mockRoute('POST', '/admin/crm/opportunity/cost-estimation/:id', ({ url, data }) =>
  submitCostEstimationMock(extractId(url), data)
)
mockRoute('POST', '/admin/crm/opportunity/adjust-stage/:id', ({ url, data }) => {
  adjustOpportunityStageMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/opportunity/convert-to-bidding/:id', ({ url }) =>
  convertToBiddingMock(extractId(url))
)
// 爬虫审核
mockRoute('GET', '/admin/crm/opportunity-crawler/list', ({ params }) =>
  getCrawlerAuditListMock(params)
)
mockRoute('POST', '/admin/crm/opportunity-crawler/mark-valid/:id', ({ url }) => {
  markValidMock(extractId(url))
  return {}
})
mockRoute('POST', '/admin/crm/opportunity-crawler/mark-invalid/:id', ({ url, data }) => {
  markInvalidMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/opportunity-crawler/batch-audit', ({ data }) =>
  batchAuditMock(data?.ids, data?.action, data)
)
// 重新标记有效（无效商机 → 公海池，在爬虫商机审核页操作）
mockRoute('POST', '/admin/crm/opportunity-crawler/remark-valid/:id', ({ url }) => {
  remarkValidMock(extractId(url))
  return {}
})
// 公海池
mockRoute('GET', '/admin/crm/opportunity-sea/list', ({ params }) => getSeaPoolListMock(params))
mockRoute('POST', '/admin/crm/opportunity-sea/claim/:id', ({ url }) => {
  claimOpportunityMock(extractId(url))
  return {}
})
// 商机分配
import {
  getAssignConfigMock,
  saveAssignConfigMock,
  getPendingAssignListMock,
  manualAssignMock,
  batchAssignMock,
  getAssignConflictListMock,
  addAssignConflictMock,
  resolveConflictMock
} from './opportunity'
mockRoute('GET', '/admin/crm/opportunity-assign/config', () => getAssignConfigMock())
mockRoute('GET', '/admin/crm/opportunity-assign/pending', ({ params }) =>
  getPendingAssignListMock(params)
)
mockRoute('PUT', '/admin/crm/opportunity-assign/config', ({ data }) => {
  saveAssignConfigMock(data)
  return {}
})
mockRoute('POST', '/admin/crm/opportunity-assign/manual', ({ data }) => {
  manualAssignMock(data.id, data.ownerId, data.ownerName)
  return {}
})
mockRoute('POST', '/admin/crm/opportunity-assign/batch', ({ data }) => {
  batchAssignMock(data.ids, data.ownerId, data.ownerName)
  return {}
})
mockRoute('GET', '/admin/crm/opportunity-assign/conflict/list', () => getAssignConflictListMock())
mockRoute('POST', '/admin/crm/opportunity-assign/conflict/add', ({ data }) => {
  addAssignConflictMock(data.opportunityIds, data.primaryOpportunityId)
  return {}
})
mockRoute('POST', '/admin/crm/opportunity-assign/conflict/resolve', ({ data }) => {
  resolveConflictMock(data.id, data.ownerId, data.ownerName)
  return {}
})

// ==================== 招投标管理 ====================
import {
  getBiddingListMock,
  getBiddingDetailMock,
  addBiddingMock,
  updateBiddingMock,
  restoreBiddingMock,
  getDocumentListMock,
  uploadDocumentMock,
  registerResultMock,
  submitAttributionMock,
  getCompetitorListMock,
  addCompetitorMock,
  deleteCompetitorMock,
  saveReviewMock
} from './bidding'

// 项目 CRUD
mockRoute('GET', '/admin/crm/bidding/list', ({ params }) => getBiddingListMock(params))
mockRoute('GET', '/admin/crm/bidding/detail/:id', ({ url }) => getBiddingDetailMock(extractId(url)))
mockRoute('POST', '/admin/crm/bidding/add', ({ data }) => addBiddingMock(data))
mockRoute('PUT', '/admin/crm/bidding/update', ({ data }) => updateBiddingMock(data.id, data))
mockRoute('POST', '/admin/crm/bidding/restore/:id', ({ url }) => restoreBiddingMock(extractId(url)))
// 招标文件
mockRoute('GET', '/admin/crm/bidding/document/list/:id', ({ url }) =>
  getDocumentListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/document/upload', ({ data }) => uploadDocumentMock(data))
// 标书材料库（知识库式：分类 / 审核 / 借阅 / 回收站）见下方 biddingMaterial 注册
// 投标结果 / 竞对 / 归因 / 复盘
mockRoute('POST', '/admin/crm/bidding/result/register/:id', ({ url, data }) => {
  registerResultMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/bidding/result/attribution/:id', ({ url, data }) => {
  submitAttributionMock(extractId(url), data)
  return {}
})
mockRoute('GET', '/admin/crm/bidding/competitor/list/:id', ({ url }) =>
  getCompetitorListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/competitor/add', ({ data }) => addCompetitorMock(data))
mockRoute('DELETE', '/admin/crm/bidding/competitor/delete/:id', ({ url }) => {
  deleteCompetitorMock(extractId(url))
  return {}
})
mockRoute('POST', '/admin/crm/bidding/review/:id', ({ url, data }) => {
  saveReviewMock(extractId(url), data)
  return {}
})
// 招投标未中标线索生成规则（单例配置：项目结束前 N 天内为未中标项目自动生成跟进线索）
mockRoute('GET', '/admin/crm/bidding/loss-clue-rule', () => getBiddingLossClueRuleMock())
mockRoute('PUT', '/admin/crm/bidding/loss-clue-rule', ({ data }) => {
  saveBiddingLossClueRuleMock(data)
  return {}
})
// 招投标立项分配：列表 / 分配 / 历史（数据源为已转招投标的商机）
mockRoute('GET', '/admin/crm/opportunity/bidding-assign/list', ({ params }) =>
  getBiddingAssignListMock(params)
)
// 招投标待立项：招投标专员本人的立项任务（已分配+已立项两态，按登录人过滤）
mockRoute('GET', '/admin/crm/opportunity/bidding-pending-init/list', ({ params }) =>
  getBiddingPendingInitListMock(params)
)
mockRoute('POST', '/admin/crm/opportunity/bidding-assign/assign', ({ data }) =>
  assignBiddingOwnerMock(data)
)
mockRoute('GET', '/admin/crm/opportunity/bidding-assign/history/:id', ({ url }) =>
  getBiddingAssignHistoryMock(extractId(url))
)

// ==================== 投标费用管理：费用 / 延期申请 / 用印申请 ====================
import {
  getFeeListMock,
  addFeeMock,
  updateFeeMock,
  deleteFeeMock,
  getExtensionListMock,
  addExtensionMock,
  getSealListMock,
  addSealMock
} from './biddingFee'

// 费用记录
mockRoute('GET', '/admin/crm/bidding/fee/list', ({ params }) => getFeeListMock(params))
mockRoute('POST', '/admin/crm/bidding/fee/add', ({ data }) => addFeeMock(data))
mockRoute('PUT', '/admin/crm/bidding/fee/update', ({ data }) => updateFeeMock(data.id, data))
mockRoute('DELETE', '/admin/crm/bidding/fee/delete/:id', ({ url }) => {
  deleteFeeMock(extractId(url))
  return {}
})
// 延期申请子表
mockRoute('GET', '/admin/crm/bidding/fee/extension/list/:id', ({ url }) =>
  getExtensionListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/fee/extension/add', ({ data }) => addExtensionMock(data))
// 用印申请
mockRoute('GET', '/admin/crm/bidding/seal/list', ({ params }) => getSealListMock(params))
mockRoute('POST', '/admin/crm/bidding/seal/add', ({ data }) => addSealMock(data))

// ==================== 开标质疑 + 投标复盘 ====================
import {
  getChallengeListMock,
  addChallengeMock,
  replyChallengeMock,
  getReviewListMock,
  addReviewMock,
  updateReviewMock,
  deleteReviewMock
} from './biddingReview'

// 开标质疑
mockRoute('GET', '/admin/crm/bidding/challenge/list', ({ params }) => getChallengeListMock(params))
mockRoute('POST', '/admin/crm/bidding/challenge/add', ({ data }) => addChallengeMock(data))
mockRoute('PUT', '/admin/crm/bidding/challenge/reply', ({ data }) => {
  replyChallengeMock(data)
  return {}
})
// 投标复盘
mockRoute('GET', '/admin/crm/bidding/review/list', ({ params }) => getReviewListMock(params))
mockRoute('POST', '/admin/crm/bidding/review/add', ({ data }) => addReviewMock(data))
mockRoute('PUT', '/admin/crm/bidding/review/update', ({ data }) => updateReviewMock(data.id, data))
mockRoute('DELETE', '/admin/crm/bidding/review/delete/:id', ({ url }) => {
  deleteReviewMock(extractId(url))
  return {}
})

// ==================== 标书制作 / 标书审核 ====================
import {
  getMakingListMock,
  addMakingMock,
  updateMakingMock,
  deleteMakingMock,
  getDocReviewListMock,
  addDocReviewMock,
  updateDocReviewMock,
  deleteDocReviewMock
} from './bidDocument'

// 标书制作
mockRoute('GET', '/admin/crm/bidding/doc/making/list', ({ params }) => getMakingListMock(params))
mockRoute('POST', '/admin/crm/bidding/doc/making/add', ({ data }) => addMakingMock(data))
mockRoute('PUT', '/admin/crm/bidding/doc/making/update', ({ data }) =>
  updateMakingMock(data.id, data)
)
mockRoute('DELETE', '/admin/crm/bidding/doc/making/delete/:id', ({ url }) => {
  deleteMakingMock(extractId(url))
  return {}
})
// 标书审核
mockRoute('GET', '/admin/crm/bidding/doc/review/list', ({ params }) => getDocReviewListMock(params))
mockRoute('POST', '/admin/crm/bidding/doc/review/add', ({ data }) => addDocReviewMock(data))
mockRoute('PUT', '/admin/crm/bidding/doc/review/update', ({ data }) =>
  updateDocReviewMock(data.id, data)
)
mockRoute('DELETE', '/admin/crm/bidding/doc/review/delete/:id', ({ url }) => {
  deleteDocReviewMock(extractId(url))
  return {}
})

// ==================== 标书材料库（知识库式） ====================
import {
  getMaterialCurrentUserMock,
  getCategoryListMock,
  addCategoryMock,
  updateCategoryMock,
  deleteCategoryMock,
  getMaterialListMock,
  uploadMaterialMock,
  updateMaterialMock,
  getAuditListMock,
  auditMaterialMock,
  deleteMaterialMock,
  getRecycleListMock,
  restoreMaterialMock,
  purgeMaterialMock,
  applyBorrowMock,
  getBorrowListMock,
  approveBorrowMock
} from './biddingMaterial'

// 当前用户 / 分类
mockRoute('GET', '/admin/crm/bidding/material/current-user', () => getMaterialCurrentUserMock())
mockRoute('GET', '/admin/crm/bidding/material/category/list', () => getCategoryListMock())
mockRoute('POST', '/admin/crm/bidding/material/category/add', ({ data }) => addCategoryMock(data))
mockRoute('PUT', '/admin/crm/bidding/material/category/update', ({ data }) =>
  updateCategoryMock(data.id, data)
)
mockRoute('DELETE', '/admin/crm/bidding/material/category/delete/:id', ({ url }) => {
  deleteCategoryMock(extractId(url))
  return {}
})
// 正式材料库 / 上传
mockRoute('GET', '/admin/crm/bidding/material/list', ({ params }) => getMaterialListMock(params))
mockRoute('POST', '/admin/crm/bidding/material/upload', ({ data }) => uploadMaterialMock(data))
mockRoute('PUT', '/admin/crm/bidding/material/update/:id', ({ url, data }) =>
  updateMaterialMock(extractId(url), data)
)
// 上传审核
mockRoute('GET', '/admin/crm/bidding/material/audit/list', ({ params }) => getAuditListMock(params))
mockRoute('POST', '/admin/crm/bidding/material/audit/:id', ({ url, data }) =>
  auditMaterialMock(extractId(url), data)
)
mockRoute('DELETE', '/admin/crm/bidding/material/delete/:id', ({ url }) => {
  deleteMaterialMock(extractId(url))
  return {}
})
// 回收站
mockRoute('GET', '/admin/crm/bidding/material/recycle/list', ({ params }) =>
  getRecycleListMock(params)
)
mockRoute('POST', '/admin/crm/bidding/material/recycle/restore/:id', ({ url }) =>
  restoreMaterialMock(extractId(url))
)
mockRoute('DELETE', '/admin/crm/bidding/material/recycle/purge/:id', ({ url }) => {
  purgeMaterialMock(extractId(url))
  return {}
})
// 借阅
mockRoute('POST', '/admin/crm/bidding/material/borrow/apply', ({ data }) => applyBorrowMock(data))
mockRoute('GET', '/admin/crm/bidding/material/borrow/list', ({ params }) =>
  getBorrowListMock(params)
)
mockRoute('POST', '/admin/crm/bidding/material/borrow/approve/:id', ({ url, data }) =>
  approveBorrowMock(extractId(url), data)
)

// ==================== 合同管理 ====================
import {
  getContractListMock,
  getContractDetailMock,
  addContractMock,
  updateContractMock,
  voidContractMock,
  restoreContractMock,
  registerContractSignMock,
  getPaymentListMock,
  addPaymentMock,
  confirmPaymentMock,
  getInvoiceListMock,
  addInvoiceMock
} from './contract'
import { getExpiryClueRuleMock, saveExpiryClueRuleMock } from './contractExpiryClue'
import { getBiddingLossClueRuleMock, saveBiddingLossClueRuleMock } from './biddingLossClue'

// 合同 CRUD
mockRoute('GET', '/admin/crm/contract/list', ({ params }) => getContractListMock(params))
mockRoute('GET', '/admin/crm/contract/detail/:id', ({ url }) =>
  getContractDetailMock(extractId(url))
)
mockRoute('POST', '/admin/crm/contract/add', ({ data }) => addContractMock(data))
mockRoute('PUT', '/admin/crm/contract/update', ({ data }) => updateContractMock(data.id, data))
// 作废 + 恢复
mockRoute('POST', '/admin/crm/contract/void/:id', ({ url, data }) => {
  voidContractMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/contract/restore/:id', ({ url }) => {
  restoreContractMock(extractId(url))
  return {}
})
// 登记正式合同签订（无合同报备起拟合同补齐正式合同）
mockRoute('POST', '/admin/crm/contract/register-sign/:id', ({ url, data }) => {
  registerContractSignMock(extractId(url), data)
  return {}
})
// 收款计划
mockRoute('GET', '/admin/crm/contract/payment/list/:id', ({ url }) =>
  getPaymentListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/contract/payment/add', ({ data }) => addPaymentMock(data))
mockRoute('POST', '/admin/crm/contract/payment/confirm/:id', ({ url, data }) => {
  confirmPaymentMock(extractId(url), data)
  return {}
})
// 发票记录
mockRoute('GET', '/admin/crm/contract/invoice/list/:id', ({ url }) =>
  getInvoiceListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/contract/invoice/add', ({ data }) => addInvoiceMock(data))
// 合同到期线索生成规则（单例配置：到期前 N 天由系统自动生成跟进线索）
mockRoute('GET', '/admin/crm/contract/expiry-clue-rule', () => getExpiryClueRuleMock())
mockRoute('PUT', '/admin/crm/contract/expiry-clue-rule', ({ data }) => {
  saveExpiryClueRuleMock(data)
  return {}
})
// 合同全景聚合
import { getContractPanoramaMock } from './contractPanorama'
mockRoute('GET', '/admin/crm/contract/panorama/:id', ({ url }) =>
  getContractPanoramaMock(extractId(url))
)

// ==================== 合同流程：提交审批 / 审批流转历史 / 归档 / 续签顺延 ====================
import {
  submitApprovalMock,
  getApprovalHistoryMock,
  getArchiveListMock,
  applyArchiveMock,
  confirmArchiveMock,
  batchRecognizeMock,
  getRenewalListMock,
  renewContractMock,
  extendContractMock
} from './contractFlow'

// 提交审批
mockRoute('POST', '/admin/crm/contract/submit-approval/:id', ({ url, data }) =>
  submitApprovalMock(extractId(url), data)
)
// 合同审批流转历史（合同审批页已移除，仅保留历史读取供导出随附子表）
mockRoute('GET', '/admin/crm/contract/approval/history/:id', ({ url }) =>
  getApprovalHistoryMock(extractId(url))
)
// 档案归档
mockRoute('GET', '/admin/crm/contract/archive/list', ({ params }) => getArchiveListMock(params))
mockRoute('POST', '/admin/crm/contract/archive/apply', ({ data }) => applyArchiveMock(data))
mockRoute('POST', '/admin/crm/contract/archive/confirm/:id', ({ url, data }) => {
  confirmArchiveMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/contract/archive/batch-recognize', ({ data }) =>
  batchRecognizeMock(data)
)
// 续签/顺延
mockRoute('GET', '/admin/crm/contract/renewal/list', ({ params }) => getRenewalListMock(params))
mockRoute('POST', '/admin/crm/contract/renewal/renew', ({ data }) => renewContractMock(data))
mockRoute('POST', '/admin/crm/contract/renewal/extend', ({ data }) => extendContractMock(data))

// ==================== 无合同报备审批（无合同报备前置准入审批） ====================
import {
  getBlankDraftApprovalListMock,
  applyBlankDraftApprovalMock,
  handleBlankDraftApprovalMock,
  getApprovedBlankDraftListMock
} from './blankDraftApproval'

mockRoute('GET', '/admin/crm/contract/blank-draft-approval/list', ({ params }) =>
  getBlankDraftApprovalListMock(params)
)
mockRoute('POST', '/admin/crm/contract/blank-draft-approval/apply', ({ data }) =>
  applyBlankDraftApprovalMock(data)
)
mockRoute('POST', '/admin/crm/contract/blank-draft-approval/handle/:id', ({ url, data }) =>
  handleBlankDraftApprovalMock(extractId(url), data)
)
mockRoute('GET', '/admin/crm/contract/blank-draft-approval/approved', () =>
  getApprovedBlankDraftListMock()
)

// ==================== 拜访记录 ====================
import {
  getVisitListMock,
  getVisitDetailMock,
  addVisitMock,
  updateVisitMock,
  deleteVisitMock,
  submitVisitTodoFeedbackMock,
  addVisitTodoMock,
  updateVisitTodoMock,
  discardVisitTodoMock
} from './visit'

mockRoute('GET', '/admin/crm/visit/list', ({ params }) => getVisitListMock(params))
mockRoute('GET', '/admin/crm/visit/detail/:id', ({ url }) => getVisitDetailMock(extractId(url)))
mockRoute('POST', '/admin/crm/visit/add', ({ data }) => addVisitMock(data))
mockRoute('PUT', '/admin/crm/visit/update', ({ data }) => updateVisitMock(data.id, data))
mockRoute('DELETE', '/admin/crm/visit/delete/:id', ({ url }) => {
  deleteVisitMock(extractId(url))
  return {}
})
mockRoute('POST', '/admin/crm/visit/todo/feedback', ({ data }) =>
  submitVisitTodoFeedbackMock(data.visitId, data.todoId, data.feedback, data.feedbackAttachments)
)
mockRoute('POST', '/admin/crm/visit/todo/add', ({ data }) => addVisitTodoMock(data.visitId, data))
mockRoute('PUT', '/admin/crm/visit/todo/update', ({ data }) =>
  updateVisitTodoMock(data.visitId, data.todoId, data)
)
mockRoute('POST', '/admin/crm/visit/todo/discard', ({ data }) =>
  discardVisitTodoMock(data.visitId, data.todoId)
)

// ==================== 数据字典：字典分类 / 字典项 / 枚举映射 ====================
import {
  getDictDefinitionListMock,
  getDictDefinitionOptionsMock,
  addDictDefinitionMock,
  updateDictDefinitionMock,
  updateDictDefinitionStatusMock,
  deleteDictDefinitionMock
} from './dictionary'
// 字典项/枚举映射 CRUD 已拆到 itemMappingCrud.ts（函数名与签名不变）
import {
  getDictItemListMock,
  addDictItemMock,
  updateDictItemMock,
  updateDictItemStatusMock,
  deleteDictItemMock,
  getDictMappingListMock,
  addDictMappingMock,
  updateDictMappingMock,
  deleteDictMappingMock
} from './dict/itemMappingCrud'

// 字典分类
mockRoute('GET', '/admin/sys/dict/definition/list', ({ params }) =>
  getDictDefinitionListMock(params)
)
mockRoute('GET', '/admin/sys/dict/definition/options', () => getDictDefinitionOptionsMock())
mockRoute('POST', '/admin/sys/dict/definition/add', ({ data }) => addDictDefinitionMock(data))
mockRoute('PUT', '/admin/sys/dict/definition/update', ({ data }) =>
  updateDictDefinitionMock(data.id, data)
)
mockRoute('PUT', '/admin/sys/dict/definition/update-status', ({ data }) =>
  updateDictDefinitionStatusMock(data.id, data.status)
)
mockRoute('DELETE', '/admin/sys/dict/definition/delete/:id', ({ url }) => {
  deleteDictDefinitionMock(extractId(url))
  return {}
})
// 字典项
mockRoute('GET', '/admin/sys/dict/item/list', ({ params }) => getDictItemListMock(params))
mockRoute('POST', '/admin/sys/dict/item/add', ({ data }) => addDictItemMock(data))
mockRoute('PUT', '/admin/sys/dict/item/update', ({ data }) => updateDictItemMock(data.id, data))
mockRoute('PUT', '/admin/sys/dict/item/update-status', ({ data }) =>
  updateDictItemStatusMock(data.id, data.status)
)
mockRoute('DELETE', '/admin/sys/dict/item/delete/:id', ({ url }) => {
  deleteDictItemMock(extractId(url))
  return {}
})
// 枚举映射
mockRoute('GET', '/admin/sys/dict/mapping/list', ({ params }) => getDictMappingListMock(params))
mockRoute('POST', '/admin/sys/dict/mapping/add', ({ data }) => addDictMappingMock(data))
mockRoute('PUT', '/admin/sys/dict/mapping/update', ({ data }) =>
  updateDictMappingMock(data.id, data)
)
mockRoute('DELETE', '/admin/sys/dict/mapping/delete/:id', ({ url }) => {
  deleteDictMappingMock(extractId(url))
  return {}
})

// 字段位置绑定（字段→菜单子页面子模块，是否必填跟随位置）
import {
  getPlacementCatalogMock,
  getFieldPlacementListMock,
  addFieldPlacementMock,
  updateFieldPlacementMock,
  updateFieldPlacementStatusMock,
  deleteFieldPlacementMock,
  getFieldsByPlacementMock,
  sortFieldPlacementsMock
} from './dictionaryPlacement'

mockRoute('GET', '/admin/sys/dict/placement/catalog', () => getPlacementCatalogMock())
mockRoute('GET', '/admin/sys/dict/placement/list', ({ params }) =>
  getFieldPlacementListMock(params)
)
mockRoute('POST', '/admin/sys/dict/placement/add', ({ data }) => addFieldPlacementMock(data))
mockRoute('PUT', '/admin/sys/dict/placement/update', ({ data }) =>
  updateFieldPlacementMock(data.id, data)
)
mockRoute('PUT', '/admin/sys/dict/placement/update-status', ({ data }) =>
  updateFieldPlacementStatusMock(data.id, data.status)
)
mockRoute('DELETE', '/admin/sys/dict/placement/delete/:id', ({ url }) => {
  deleteFieldPlacementMock(extractId(url))
  return {}
})
// 页面字段编排：按位置反查字段 + 批量保存字段显示顺序
mockRoute('GET', '/admin/sys/dict/placement/fields-by-location', ({ params }) =>
  getFieldsByPlacementMock(params)
)
mockRoute('PUT', '/admin/sys/dict/placement/sort', ({ data }) =>
  sortFieldPlacementsMock(data?.orders)
)

// 字段联动显隐规则（三期：按页面位置维度管理）
import {
  getFieldLinkageRulesMock,
  addFieldLinkageRuleMock,
  updateFieldLinkageRuleMock,
  deleteFieldLinkageRuleMock
} from './dictionaryLinkage'

mockRoute('GET', '/admin/sys/dict/linkage/list', ({ params }) => getFieldLinkageRulesMock(params))
mockRoute('POST', '/admin/sys/dict/linkage/add', ({ data }) => addFieldLinkageRuleMock(data))
mockRoute('PUT', '/admin/sys/dict/linkage/update', ({ data }) =>
  updateFieldLinkageRuleMock(data.id, data)
)
mockRoute('DELETE', '/admin/sys/dict/linkage/delete/:id', ({ url }) => {
  deleteFieldLinkageRuleMock(extractId(url))
  return {}
})

// ==================== 企业资信库：基础信息（含财务子表）/ 资质证照 ====================
import {
  getSubjectOptionsMock,
  getBasicListMock,
  addBasicMock,
  updateBasicMock,
  deleteBasicMock,
  getLicenseListMock,
  addLicenseMock,
  updateLicenseMock,
  deleteLicenseMock
} from './enterpriseCredit'

// 投标主体下拉
mockRoute('GET', '/admin/crm/credit/subject/options', () => getSubjectOptionsMock())
// 企业基础信息
mockRoute('GET', '/admin/crm/credit/basic/list', ({ params }) => getBasicListMock(params))
mockRoute('POST', '/admin/crm/credit/basic/add', ({ data }) => addBasicMock(data))
mockRoute('PUT', '/admin/crm/credit/basic/update', ({ data }) => updateBasicMock(data.id, data))
mockRoute('DELETE', '/admin/crm/credit/basic/delete/:id', ({ url }) => {
  deleteBasicMock(extractId(url))
  return {}
})
// 资质证照
mockRoute('GET', '/admin/crm/credit/license/list', ({ params }) => getLicenseListMock(params))
mockRoute('POST', '/admin/crm/credit/license/add', ({ data }) => addLicenseMock(data))
mockRoute('PUT', '/admin/crm/credit/license/update', ({ data }) => updateLicenseMock(data.id, data))
mockRoute('DELETE', '/admin/crm/credit/license/delete/:id', ({ url }) => {
  deleteLicenseMock(extractId(url))
  return {}
})

// ==================== 系统配置：爬虫平台配置 ====================
import {
  getCrawlerPlatformListMock,
  getCrawlerPlatformPasswordMock,
  addCrawlerPlatformMock,
  updateCrawlerPlatformMock,
  updateCrawlerPlatformStatusMock,
  deleteCrawlerPlatformMock
} from './crawlerConfig'

mockRoute('GET', '/admin/crm/crawler-platform/list', ({ params }) =>
  getCrawlerPlatformListMock(params)
)
mockRoute('GET', '/admin/crm/crawler-platform/password/:id', ({ url }) =>
  getCrawlerPlatformPasswordMock(extractId(url))
)
mockRoute('POST', '/admin/crm/crawler-platform/add', ({ data }) => addCrawlerPlatformMock(data))
mockRoute('PUT', '/admin/crm/crawler-platform/update', ({ data }) =>
  updateCrawlerPlatformMock(data.id, data)
)
mockRoute('PUT', '/admin/crm/crawler-platform/update-status', ({ data }) => {
  updateCrawlerPlatformStatusMock(data.id, data.status)
  return {}
})
mockRoute('DELETE', '/admin/crm/crawler-platform/delete/:id', ({ url }) => {
  deleteCrawlerPlatformMock(extractId(url))
  return {}
})

// ==================== 系统配置：合同主体 ====================
import {
  getContractSubjectListMock,
  addContractSubjectMock,
  updateContractSubjectMock,
  updateContractSubjectStatusMock,
  deleteContractSubjectMock
} from './contractSubject'

mockRoute('GET', '/admin/crm/contract-subject/list', ({ params }) =>
  getContractSubjectListMock(params)
)
mockRoute('POST', '/admin/crm/contract-subject/add', ({ data }) => addContractSubjectMock(data))
mockRoute('PUT', '/admin/crm/contract-subject/update', ({ data }) =>
  updateContractSubjectMock(data.id, data)
)
mockRoute('PUT', '/admin/crm/contract-subject/update-status', ({ data }) => {
  updateContractSubjectStatusMock(data.id, data.status)
  return {}
})
mockRoute('DELETE', '/admin/crm/contract-subject/delete/:id', ({ url }) => {
  deleteContractSubjectMock(extractId(url))
  return {}
})

// ==================== 线索管理：列表 / 录入 / 详情 / 删除 / 分配 ====================
import {
  getClueListMock,
  getClueCreatorOptionsMock,
  getClueDetailMock,
  addClueMock,
  voidClueMock,
  restoreClueMock,
  getCluePendingListMock,
  assignClueMock,
  batchAssignClueMock,
  getClueFollowListMock,
  addClueFollowMock,
  convertClueToOpportunityMock,
  updateClueMock,
  getClueCrawlerAuditListMock,
  markClueValidMock,
  markClueInvalidMock,
  batchClueAuditMock,
  remarkClueValidMock,
  getClueSeaPoolListMock,
  claimClueMock
} from './clue'
// 爬虫线索分配规则配置 Mock（独立模块）
import { getCrawlerAssignConfigMock, saveCrawlerAssignConfigMock } from './crawlerAssign'

mockRoute('GET', '/admin/crm/clue/list', ({ params }) => getClueListMock(params))
mockRoute('GET', '/admin/crm/clue/creator-options', ({ params }) =>
  getClueCreatorOptionsMock(params)
)
mockRoute('GET', '/admin/crm/clue/pending', ({ params }) => getCluePendingListMock(params))
mockRoute('GET', '/admin/crm/clue/follow/list/:id', ({ url }) =>
  getClueFollowListMock(extractId(url))
)
mockRoute('GET', '/admin/crm/clue/detail/:id', ({ url }) => getClueDetailMock(extractId(url)))
mockRoute('POST', '/admin/crm/clue/add', ({ data }) => addClueMock(data))
mockRoute('PUT', '/admin/crm/clue/update/:id', ({ url, data }) =>
  updateClueMock(extractId(url), data)
)
mockRoute('POST', '/admin/crm/clue/follow/add', ({ data }) => addClueFollowMock(data))
mockRoute('POST', '/admin/crm/clue/convert/:id', ({ url, data }) =>
  convertClueToOpportunityMock(extractId(url), data)
)
mockRoute('POST', '/admin/crm/clue/void/:id', ({ url, data }) => {
  voidClueMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/clue/restore/:id', ({ url }) => {
  restoreClueMock(extractId(url))
  return {}
})
mockRoute('POST', '/admin/crm/clue/assign', ({ data }) =>
  assignClueMock(data.id, data.ownerId, data.ownerName)
)
mockRoute('POST', '/admin/crm/clue/batch-assign', ({ data }) =>
  batchAssignClueMock(data?.ids, data?.ownerId, data?.ownerName)
)
// 爬虫线索审核
mockRoute('GET', '/admin/crm/clue-crawler/list', ({ params }) =>
  getClueCrawlerAuditListMock(params)
)
mockRoute('POST', '/admin/crm/clue-crawler/mark-valid/:id', ({ url }) => {
  markClueValidMock(extractId(url))
  return {}
})
mockRoute('POST', '/admin/crm/clue-crawler/mark-invalid/:id', ({ url, data }) => {
  markClueInvalidMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/clue-crawler/batch-audit', ({ data }) =>
  batchClueAuditMock(data?.ids, data?.action, data)
)
mockRoute('POST', '/admin/crm/clue-crawler/remark-valid/:id', ({ url }) => {
  remarkClueValidMock(extractId(url))
  return {}
})
// 爬虫线索分配规则配置（独立于商机/手工线索共用规则）
mockRoute('GET', '/admin/crm/clue/crawler-assign/config', () => getCrawlerAssignConfigMock())
mockRoute('PUT', '/admin/crm/clue/crawler-assign/config', ({ data }) => {
  saveCrawlerAssignConfigMock(data)
  return {}
})
// 线索公海池
mockRoute('GET', '/admin/crm/clue-sea/list', ({ params }) => getClueSeaPoolListMock(params))
mockRoute('POST', '/admin/crm/clue-sea/claim/:id', ({ url }) => {
  claimClueMock(extractId(url))
  return {}
})

// 菜单
mockRoute('GET', '/admin/sys/menu/tree', () => getMenuTreeMock())
mockRoute('GET', '/admin/sys/menu/list', () => getMenuListMock())
mockRoute('POST', '/admin/sys/menu/add', ({ data }) => addMenuMock(data))
mockRoute('PUT', '/admin/sys/menu/update', ({ data }) => updateMenuMock(data.id, data))
mockRoute('PUT', '/admin/sys/menu/update-status', ({ data }) =>
  updateMenuStatusMock(data.id, data.status)
)
mockRoute('DELETE', '/admin/sys/menu/delete/:id', ({ url }) => {
  deleteMenuMock(extractId(url))
  return {}
})

// ==================== 待办提醒（事件驱动，工作台与待办页共用） ====================
import { getReminderListMock, completeReminderMock, ignoreReminderMock } from './reminder'

mockRoute('GET', '/admin/crm/reminder/list', ({ params }) => getReminderListMock(params))
mockRoute('POST', '/admin/crm/reminder/complete/:id', ({ url }) => {
  completeReminderMock(extractId(url))
  return {}
})
mockRoute('POST', '/admin/crm/reminder/ignore/:id', ({ url }) => {
  ignoreReminderMock(extractId(url))
  return {}
})

// ==================== 操作日志（审计，全系统写操作统一记录） ====================
import { getAuditLogsMock } from './auditLog'

mockRoute('GET', '/admin/sys/audit-log/list', ({ params }) => getAuditLogsMock(params))

// ==================== 通用审批流（各业务详情共用，按 entityType+entityId 取数，一条记录可挂多条流程） ====================
import { getApprovalFlowsMock } from './approvalFlow'

mockRoute('GET', '/admin/sys/approval-flow/list', ({ params }) => getApprovalFlowsMock(params))

// ==================== 日程事件（工作台日历挂件，用户手动维护） ====================
import {
  getScheduleListMock,
  addScheduleMock,
  updateScheduleMock,
  deleteScheduleMock
} from './schedule'

mockRoute('GET', '/admin/crm/schedule/list', ({ params }) => getScheduleListMock(params))
mockRoute('POST', '/admin/crm/schedule/add', ({ data }) => addScheduleMock(data))
mockRoute('PUT', '/admin/crm/schedule/update', ({ data }) => updateScheduleMock(data.id, data))
mockRoute('DELETE', '/admin/crm/schedule/delete/:id', ({ url }) => {
  deleteScheduleMock(extractId(url))
  return {}
})
