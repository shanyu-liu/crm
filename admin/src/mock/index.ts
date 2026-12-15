/**
 * Mock 路由统一注册
 * VITE_USE_MOCK=true 时由 main.ts 动态导入
 */

import { mockRoute, extractId } from '@/utils/http/mockRegistry'

// ==================== 认证 ====================
import { mockLogout, mockRefreshToken } from './auth'
import { mockLoginWithCaptcha, mockVerifyCaptcha } from './captcha'
import {
  getSessionUserInfoMock,
  getSessionPermsMock,
  getSessionMenuTreeMock,
  syncSessionOperatorName
} from './permission/session'
// 接口权限守卫：写接口按登录人权限标识拦截（只作用于页面请求，探针直调 handler 不受影响）
import './permission/apiPerms'

// 请求带验证码时先校验验证码（3.5.8.6-3），未带时按账号密码登录；
// 登录成功后把操作人姓名同步为档案当前姓名，档案改过名也能认出人
mockRoute('POST', '/admin/open/login', ({ data }) => {
  const result = mockLoginWithCaptcha(data)
  syncSessionOperatorName()
  return result
})
// 用户信息 / 权限标识 / 菜单树均按当前登录人绑定档案的启用角色授权实时计算，超管恒为全部
mockRoute('GET', '/admin/open/person', () => getSessionUserInfoMock())
mockRoute('GET', '/admin/open/permmenu', () => getSessionMenuTreeMock())
mockRoute('POST', '/admin/open/logout', () => mockLogout())
mockRoute('GET', '/admin/open/perms', () => getSessionPermsMock())
mockRoute('POST', '/admin/open/refreshToken', ({ data }) => mockRefreshToken(data?.refreshToken))
// 注：图形验证码（/api/captcha/image）在 api/captcha.ts 内部直接走 mock，不经此注册表
mockRoute('GET', '/api/captcha/verify', ({ params }) =>
  mockVerifyCaptcha(params?.captchaId, params?.captchaCode)
)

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
// 当前登录人的人员档案（按服务端认定的档案编号取；登录账号编号与档案编号不同源，前端不自行换算）
import { getCurrentPersonMock } from './currentUser'
mockRoute('GET', '/admin/sys/user/current-person', () => getCurrentPersonMock())
// 当前登录人可见人员（超管全部；其余为本人及所有层级下属），负责人/创建人筛选用
import { getVisibleUserOptionsMock } from './currentDataScope'
mockRoute('GET', '/admin/sys/user/visible-options', () => getVisibleUserOptionsMock())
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
// 阶段4 字段权限：角色对各位置字段的可见 / 可编辑（只存受限条目，未登记即可见可编辑）
import { getRoleFieldPermsMock, setRoleFieldPermsMock } from './permission/roleFieldPerms'
import { filterPlacementFieldsForSession } from './permission/fieldAccess'
mockRoute('GET', '/admin/sys/role/getFieldPerms/:id', ({ url }) =>
  getRoleFieldPermsMock(extractId(url))
)
mockRoute('POST', '/admin/sys/role/setFieldPerms', ({ data }) =>
  setRoleFieldPermsMock(data?.roleId, data?.perms)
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
  deleteCustomerMock,
  setCustomerParentMock,
  getCustomerTreeMock,
  getCustomerOptionsMock,
  getCustomerRelationsMock
} from './customer'
// 客户/关键人/经营单元的编辑统一经审批申请分流（直接生效或转待生效变更）
import {
  requestUpdateApproval,
  handleCustomerApprovalFlowMock,
  CUSTOMER_APPROVAL_ID_BASE
} from './customerApproval'

mockRoute('GET', '/admin/crm/customer/list', ({ params }) => {
  const result: any = getCustomerListMock(params)
  // 客户列表需要同时呈现线索→商机的转化情况。历史种子中这部分字段并不完整，
  // 统一按客户 ID 从两侧业务数据反查，避免客户记录与审批单出现两套真相。
  const clues: any[] = getClueListMock({ page: 1, pageSize: 99999 }).list || []
  const opportunities: any[] = getOpportunityListMock({ page: 1, pageSize: 99999 }).list || []
  const enrich = (customer: any) => {
    const id = String(customer.id)
    const relatedClues = clues.filter((item) => String(item.customerId) === id)
    const relatedOpportunities = opportunities.filter((item) => String(item.customerId) === id)
    const clueStatuses = relatedClues
      .map((item) => item.convertStatus ?? item.conversionStatus ?? item.status)
      .filter((value) => value !== undefined && value !== null && value !== '')
    const opportunityStatuses = relatedOpportunities
      .map((item) => item.convertStatus ?? item.conversionStatus ?? item.convertApprovalStatus)
      .filter((value) => value !== undefined && value !== null && value !== '')
    return {
      ...customer,
      relatedClueCount: relatedClues.length,
      relatedOpportunityCount: relatedOpportunities.length,
      relatedClues,
      relatedOpportunities,
      clueConversionStatuses: clueStatuses,
      opportunityConversionStatuses: opportunityStatuses,
      // 兼容客户列表/详情不同版本使用的字段名
      clueConvertStatus: clueStatuses.at(-1) ?? null,
      opportunityConvertStatus: opportunityStatuses.at(-1) ?? null,
      conversionStatus:
        opportunityStatuses.at(-1) ??
        clueStatuses.at(-1) ??
        (relatedClues.length || relatedOpportunities.length ? '未转化' : null)
    }
  }
  return { ...result, list: (result.list || []).map(enrich) }
})
mockRoute('GET', '/admin/crm/customer/tree', ({ params }) => getCustomerTreeMock(params))
mockRoute('GET', '/admin/crm/customer/options', ({ params }) =>
  getCustomerOptionsMock(params || {})
)
mockRoute('GET', '/admin/crm/customer/relations/:id', ({ url }) =>
  getCustomerRelationsMock(extractId(url))
)
mockRoute('GET', '/admin/crm/customer/detail/:id', ({ url }) => {
  const detail: any = getCustomerDetailMock(extractId(url))
  const customerId = String(extractId(url))
  const clues: any[] = getClueListMock({ page: 1, pageSize: 99999 }).list || []
  const opportunities: any[] = getOpportunityListMock({ page: 1, pageSize: 99999 }).list || []
  const relatedClues = clues.filter((item) => String(item.customerId) === customerId)
  const relatedOpportunities = opportunities.filter(
    (item) => String(item.customerId) === customerId
  )
  const clueConversionStatuses = relatedClues
    .map((item) => item.convertStatus ?? item.conversionStatus ?? item.status)
    .filter(Boolean)
  const opportunityConversionStatuses = relatedOpportunities
    .map((item) => item.convertStatus ?? item.conversionStatus ?? item.convertApprovalStatus)
    .filter(Boolean)
  return {
    ...detail,
    relatedClueCount: relatedClues.length,
    relatedOpportunityCount: relatedOpportunities.length,
    relatedClues,
    relatedOpportunities,
    clueConversionStatuses,
    opportunityConversionStatuses,
    clueConvertStatus: clueConversionStatuses.at(-1) ?? null,
    opportunityConvertStatus: opportunityConversionStatuses.at(-1) ?? null,
    conversionStatus: opportunityConversionStatuses.at(-1) ?? clueConversionStatuses.at(-1) ?? null
  }
})
mockRoute('POST', '/admin/crm/customer/add', ({ data }) => addCustomerMock(data))
// 编辑走审批：改动存为待生效变更，审批通过后才由适配器调 updateCustomerMock 写入
mockRoute('PUT', '/admin/crm/customer/update', ({ data }) =>
  requestUpdateApproval('customer', data.id, data)
)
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
  requestUpdateApproval('customerKeyPerson', data.id, data)
)
mockRoute('DELETE', '/admin/crm/customer/key-person/delete/:id', ({ url }) => {
  deleteKeyPersonMock(extractId(url))
  return {}
})

// 甲方经营单元
import {
  getBusinessUnitTreeMock,
  getBusinessUnitDetailMock,
  addBusinessUnitMock,
  deleteBusinessUnitMock
} from './customerBusinessUnit'

mockRoute('GET', '/admin/crm/customer/business-unit/tree', ({ params }) =>
  getBusinessUnitTreeMock(params)
)
mockRoute('GET', '/admin/crm/customer/business-unit/detail/:id', ({ url, params }) =>
  // includeChildren 经 query 传输会变成字符串，'false' 需显式判等，否则恒为真
  getBusinessUnitDetailMock(extractId(url), String(params?.includeChildren) !== 'false')
)
mockRoute('POST', '/admin/crm/customer/business-unit/add', ({ data }) => addBusinessUnitMock(data))
mockRoute('PUT', '/admin/crm/customer/business-unit/update', ({ data }) =>
  requestUpdateApproval('customerBusinessUnit', data.id, data)
)
mockRoute('DELETE', '/admin/crm/customer/business-unit/delete/:id', ({ url }) => {
  deleteBusinessUnitMock(extractId(url))
  return {}
})

// 客户全景经营数据概览（按客户汇总商机/合同/回款/拜访）
import { getCustomerPanoramaStatsMock } from './customerPanorama'
mockRoute('GET', '/admin/crm/customer/panorama/stats/:id', ({ url }) =>
  getCustomerPanoramaStatsMock(extractId(url))
)

// ==================== 商机管理：商机 / 跟进 / 成本测算 / 审核 / 公海 / 无效池 ====================
import {
  getOpportunityListMock,
  getOpportunityDetailMock,
  addOpportunityFormMock,
  findOpportunityDuplicatesMock,
  updateOpportunityMock,
  getFollowListMock,
  addFollowMock,
  adjustOpportunityStageMock,
  convertToBiddingMock,
  getBiddingAssignListMock,
  getBiddingPendingInitListMock,
  assignBiddingOwnerMock,
  batchAssignBiddingOwnerMock,
  getBiddingAssignHistoryMock,
  getSeaPoolListMock,
  claimOpportunityMock,
  getVoidOpportunityListMock,
  restoreOpportunityMock
} from './opportunity'
import { submitOpportunityDuplicateApprovalMock } from './opportunityDuplicateApproval'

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
// 页面新增/批量导入走带服务端校验的入口；线索转商机在 clue.ts 内直接调 addOpportunityMock
mockRoute('POST', '/admin/crm/opportunity/add', ({ data }) => addOpportunityFormMock(data))
mockRoute('GET', '/admin/crm/opportunity/check-duplicate', ({ params }) =>
  findOpportunityDuplicatesMock(params)
)
mockRoute('POST', '/admin/crm/opportunity/duplicate-approval', ({ data }) =>
  submitOpportunityDuplicateApprovalMock(data?.opportunityFields, data?.duplicateMatches)
)
mockRoute('PUT', '/admin/crm/opportunity/update', ({ data }) =>
  updateOpportunityMock(data.id, data)
)
// 跟进记录
mockRoute('GET', '/admin/crm/opportunity/follow/list/:id', ({ url }) =>
  getFollowListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/opportunity/follow/add', ({ data }) => addFollowMock(data))
// 商机状态与转招投标
mockRoute('POST', '/admin/crm/opportunity/adjust-stage/:id', ({ url, data }) => {
  adjustOpportunityStageMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/opportunity/convert-to-bidding/:id', ({ url }) =>
  convertToBiddingMock(extractId(url))
)
// 公海池
mockRoute('GET', '/admin/crm/opportunity-sea/list', ({ params }) => getSeaPoolListMock(params))
mockRoute('POST', '/admin/crm/opportunity-sea/claim/:id', ({ url }) => {
  claimOpportunityMock(extractId(url))
  return {}
})
// 商机分配
import { getPendingAssignListMock, manualAssignMock, batchAssignMock } from './opportunity'
mockRoute('GET', '/admin/crm/opportunity-assign/pending', ({ params }) =>
  getPendingAssignListMock(params)
)
mockRoute('POST', '/admin/crm/opportunity-assign/manual', ({ data }) => {
  manualAssignMock(data.id, data.ownerId, data.ownerName)
  return {}
})
// 逐条执行：返回成功条数、失败明细（不存在、已作废、未过审等）与负责人未变的跳过条数
mockRoute('POST', '/admin/crm/opportunity-assign/batch', ({ data }) =>
  batchAssignMock(data.ids, data.ownerId, data.ownerName)
)
// ==================== 招投标管理 ====================
import {
  getBiddingListMock,
  getBiddingDetailMock,
  getBiddingCostEstimationsMock,
  uploadBiddingCostEstimationMock,
  addBiddingMock,
  updateBiddingMock,
  voidBiddingMock,
  restoreBiddingMock,
  getDocumentListMock,
  uploadDocumentMock,
  applyVoidMock,
  approveVoidMock,
  registerResultMock,
  getCompetitorListMock,
  addCompetitorMock,
  submitBiddingInitApprovalMock
} from './bidding'
import { getInitApprovalListMock, handleInitApprovalMock } from './biddingInitApproval'

// 项目 CRUD
mockRoute('GET', '/admin/crm/bidding/list', ({ params }) => getBiddingListMock(params))
mockRoute('GET', '/admin/crm/bidding/detail/:id', ({ url }) => getBiddingDetailMock(extractId(url)))
mockRoute('GET', '/admin/crm/bidding/cost-estimation/:id', ({ url }) =>
  getBiddingCostEstimationsMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/cost-estimation/:id', ({ url, data }) =>
  uploadBiddingCostEstimationMock(extractId(url), data)
)
mockRoute('POST', '/admin/crm/bidding/add', ({ data }) => addBiddingMock(data))
mockRoute('PUT', '/admin/crm/bidding/update', ({ data }) => updateBiddingMock(data.id, data))
mockRoute('POST', '/admin/crm/bidding/restore/:id', ({ url }) => restoreBiddingMock(extractId(url)))
// 立项审批：提交（含驳回后重新提交）/ 审批列表 / 节点处理
mockRoute('POST', '/admin/crm/bidding/init-approval/submit/:id', ({ url }) =>
  submitBiddingInitApprovalMock(extractId(url))
)
mockRoute('GET', '/admin/crm/bidding/init-approval/list', ({ params }) =>
  getInitApprovalListMock(params)
)
mockRoute('POST', '/admin/crm/bidding/init-approval/handle', ({ data }) =>
  handleInitApprovalMock(data)
)
// 招标文件
mockRoute('GET', '/admin/crm/bidding/document/list/:id', ({ url }) =>
  getDocumentListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/document/upload', ({ data }) => uploadDocumentMock(data))
// 子记录作废（招标文件/标书/开标结果/竞对/质疑/复盘/改进措施/费用）：申请 → 审批，不提供删除
mockRoute('POST', '/admin/crm/bidding/void/apply', ({ data }) => {
  applyVoidMock(data)
  return {}
})
// 页面不再直接调用（审批走工作台审批中心的适配层）；保留路由供 probe 脚本直接审批
mockRoute('POST', '/admin/crm/bidding/void/approve', ({ data }) => {
  approveVoidMock(data)
  return {}
})
// 项目作废：必须注册在 void/apply、void/approve 之后——动态段 :id 会按注册顺序抢先匹配字面路径
mockRoute('POST', '/admin/crm/bidding/void/:id', ({ url }) => voidBiddingMock(extractId(url)))
// 标书材料库（知识库式：分类 / 审核 / 回收站）与证照借阅见下方 biddingMaterial 注册
// 投标结果 / 竞对 / 复盘
mockRoute('POST', '/admin/crm/bidding/result/register/:id', ({ url, data }) => {
  registerResultMock(extractId(url), data)
  return {}
})
mockRoute('GET', '/admin/crm/bidding/competitor/list/:id', ({ url }) =>
  getCompetitorListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/competitor/add', ({ data }) => addCompetitorMock(data))
// 招投标未中标线索规则（单例配置：项目结束前 N 天内为未中标项目自动生成跟进线索）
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
mockRoute('POST', '/admin/crm/opportunity/bidding-assign/batch-assign', ({ data }) =>
  batchAssignBiddingOwnerMock(data)
)
mockRoute('GET', '/admin/crm/opportunity/bidding-assign/history/:id', ({ url }) =>
  getBiddingAssignHistoryMock(extractId(url))
)

// ==================== 投标费用管理：费用 / 延期申请 ====================
import {
  getFeeListMock,
  addFeeMock,
  updateFeeMock,
  getExtensionListMock,
  addExtensionMock,
  reviewExtensionMock,
  getFeeDetailMock,
  handleFeeExtensionFlowMock,
  FEE_EXT_FLOW_ID_BASE,
  FEE_APPLY_FLOW_ID_BASE,
  FEE_REPAY_FLOW_ID_BASE,
  addRepayMock,
  getRepayListMock,
  FEE_TRANSFER_FLOW_ID_BASE,
  addTransferMock,
  getTransferListMock,
  getTransferProjectsMock,
  getTransferDraftMock,
  saveTransferDraftMock,
  FEE_CONVERT_FLOW_ID_BASE,
  addFeeConvertMock,
  addReimburseMock,
  getReimburseDraftMock,
  saveReimburseDraftMock,
  addTerminatePayMock,
  getConversionListMock
} from './biddingFee'
// biddingFee 已在上一行求值并注入数据源，这里只取 HTTP 层用的读写函数与号段
import {
  getOverdueFeedbackListMock,
  addOverdueFeedbackMock,
  FEE_OVERDUE_FLOW_ID_BASE
} from './biddingFeeOverdue'
import {
  canViewBondOverdueReportMock,
  getBondExtensionReportMock,
  getBondReportFeeDetailMock,
  getBondOverdueReportMock
} from './bidBondOverdueReport'

// 费用记录
mockRoute('GET', '/admin/crm/bidding/fee/list', ({ params }) => getFeeListMock(params))
mockRoute('GET', '/admin/crm/bidding/fee/detail/:id', ({ url }) => getFeeDetailMock(extractId(url)))
mockRoute('POST', '/admin/crm/bidding/fee/add', ({ data }) => addFeeMock(data))
mockRoute('PUT', '/admin/crm/bidding/fee/update', ({ data }) => updateFeeMock(data.id, data))
// 费用不提供删除：统一走 /bidding/void/apply|approve（targetType=fee）
// 延期申请子表
mockRoute('GET', '/admin/crm/bidding/fee/extension/list/:id', ({ url }) =>
  getExtensionListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/fee/extension/add', ({ data }) => addExtensionMock(data))
mockRoute('POST', '/admin/crm/bidding/fee/extension/review', ({ data }) =>
  reviewExtensionMock(data)
)
// 投标还款申请（四种费用都可申请；审批走通用审批记录就地处理）
mockRoute('GET', '/admin/crm/bidding/fee/repay/list/:id', ({ url }) =>
  getRepayListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/fee/repay/add', ({ data }) => addRepayMock(data))
// 保证金超期反馈（财务审批走通用审批记录就地处理，590000 段）
mockRoute('GET', '/admin/crm/bidding/fee/overdue/list/:id', ({ url }) =>
  getOverdueFeedbackListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/fee/overdue/add', ({ data }) => addOverdueFeedbackMock(data))
mockRoute('GET', '/admin/crm/bidding/fee/overdue-report/access', canViewBondOverdueReportMock)
mockRoute('GET', '/admin/crm/bidding/fee/overdue-report', ({ params }) =>
  getBondOverdueReportMock(params?.period, params?.startDate, params?.endDate)
)
mockRoute('GET', '/admin/crm/bidding/fee/overdue-report/extensions', ({ params }) =>
  getBondExtensionReportMock(params?.period, params?.startDate, params?.endDate)
)
mockRoute('GET', '/admin/crm/bidding/fee/overdue-report/detail/:id', ({ url, params }) =>
  getBondReportFeeDetailMock(params?.period, extractId(url), params?.kind === 'extension')
)
// 费用转化 / 经营费用报销 / 终止支付（审批走通用审批记录就地处理）
mockRoute('GET', '/admin/crm/bidding/fee/convert/list/:id', ({ url }) =>
  getConversionListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/fee/convert/fee', ({ data }) => addFeeConvertMock(data))
mockRoute('POST', '/admin/crm/bidding/fee/convert/reimburse', ({ data }) => addReimburseMock(data))
mockRoute('GET', '/admin/crm/bidding/fee/convert/reimburse/draft', ({ params }) =>
  getReimburseDraftMock(params)
)
mockRoute('POST', '/admin/crm/bidding/fee/convert/reimburse/draft', ({ data }) =>
  saveReimburseDraftMock(data)
)
mockRoute('POST', '/admin/crm/bidding/fee/convert/terminate', ({ data }) =>
  addTerminatePayMock(data)
)
// 费用转项目成本（招标文件费/履约保证金/招标代理费；审批走通用审批记录就地处理）
mockRoute('GET', '/admin/crm/bidding/fee/transfer/list/:id', ({ url }) =>
  getTransferListMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/fee/transfer/add', ({ data }) => addTransferMock(data))
mockRoute('GET', '/admin/crm/bidding/fee/transfer/projects', ({ params }) =>
  getTransferProjectsMock(params)
)
mockRoute('GET', '/admin/crm/bidding/fee/transfer/draft', ({ params }) =>
  getTransferDraftMock(params)
)
mockRoute('POST', '/admin/crm/bidding/fee/transfer/draft', ({ data }) =>
  saveTransferDraftMock(data)
)

// ==================== 开标质疑 + 投标复盘 ====================
import {
  getChallengeListMock,
  addChallengeMock,
  replyChallengeMock,
  completeImprovementMock,
  getReviewListMock,
  addReviewMock,
  updateReviewMock
} from './biddingReview'

// 开标质疑
mockRoute('GET', '/admin/crm/bidding/challenge/list', ({ params }) => getChallengeListMock(params))
mockRoute('POST', '/admin/crm/bidding/challenge/add', ({ data }) => addChallengeMock(data))
mockRoute('PUT', '/admin/crm/bidding/challenge/reply', ({ data }) => {
  replyChallengeMock(data)
  return {}
})
// 改进措施登记完成情况（联动关闭工作台待办）
mockRoute('PUT', '/admin/crm/bidding/improvement/complete', ({ data }) => {
  completeImprovementMock(data)
  return {}
})
// 投标复盘
mockRoute('GET', '/admin/crm/bidding/review/list', ({ params }) => getReviewListMock(params))
mockRoute('POST', '/admin/crm/bidding/review/add', ({ data }) => addReviewMock(data))
mockRoute('PUT', '/admin/crm/bidding/review/update', ({ data }) => updateReviewMock(data.id, data))
// 复盘不提供删除：统一走 /bidding/void/apply|approve（targetType=review）

// ==================== 标书制作 / 标书审核 ====================
import {
  getMakingListMock,
  addMakingMock,
  updateMakingMock,
  submitMakingReviewMock,
  getDocReviewListMock,
  handleReviewNodeMock,
  withdrawReviewMock,
  resubmitReviewMock
} from './bidDocument'

// 标书制作
mockRoute('GET', '/admin/crm/bidding/doc/making/list', ({ params }) => getMakingListMock(params))
mockRoute('POST', '/admin/crm/bidding/doc/making/add', ({ data }) => addMakingMock(data))
mockRoute('PUT', '/admin/crm/bidding/doc/making/update', ({ data }) =>
  updateMakingMock(data.id, data)
)
// 制作侧提交审核：id 走请求体（与 api/bidDocument.ts 的调用形态一致）
mockRoute('POST', '/admin/crm/bidding/doc/making/submit-review', ({ data }) =>
  submitMakingReviewMock(data.id, data)
)
// 标书审核
mockRoute('GET', '/admin/crm/bidding/doc/review/list', ({ params }) => getDocReviewListMock(params))
// 标书审核不提供通用新增/修改/删除：轮次只由提交审核/重新发起产生
// 标书审核动作：审核状态由动作驱动，不接受直接改 reviewStatus
mockRoute('POST', '/admin/crm/bidding/doc/review/handle', ({ data }) => {
  handleReviewNodeMock(data)
  return {}
})
// 以下三个动作的 id 走请求体（与 api/bidDocument.ts 的调用形态一致），不走路径参数
mockRoute('POST', '/admin/crm/bidding/doc/review/withdraw', ({ data }) => {
  withdrawReviewMock(data.id, data)
  return {}
})
mockRoute('POST', '/admin/crm/bidding/doc/review/resubmit', ({ data }) =>
  resubmitReviewMock(data.id, data)
)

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
  withdrawMaterialAuditMock,
  resubmitMaterialAuditMock,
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
// 知识库 / 上传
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
// 上传人撤回待审核材料、重新提交已驳回/已撤回材料（身份取 mock 侧登录人）
mockRoute('POST', '/admin/crm/bidding/material/withdraw/:id', ({ url }) =>
  withdrawMaterialAuditMock(extractId(url))
)
mockRoute('POST', '/admin/crm/bidding/material/resubmit/:id', ({ url }) =>
  resubmitMaterialAuditMock(extractId(url))
)
mockRoute('DELETE', '/admin/crm/bidding/material/delete/:id', ({ url }) => {
  deleteMaterialMock(extractId(url))
  return {}
})
// 回收站
mockRoute('GET', '/admin/crm/bidding/material/recycle/list', ({ params }) =>
  getRecycleListMock(params)
)
mockRoute('POST', '/admin/crm/bidding/material/recycle/restore/:id', ({ url, data }) =>
  restoreMaterialMock(extractId(url), data)
)
mockRoute('DELETE', '/admin/crm/bidding/material/recycle/purge/:id', ({ url }) => {
  purgeMaterialMock(extractId(url))
  return {}
})
// 证照借阅（标书材料不设借阅）
mockRoute('POST', '/admin/crm/bidding/material/borrow/apply', ({ data }) => applyBorrowMock(data))
mockRoute('GET', '/admin/crm/bidding/material/borrow/list', ({ params }) =>
  getBorrowListMock(params)
)
mockRoute('POST', '/admin/crm/bidding/material/borrow/approve/:id', ({ url, data }) =>
  approveBorrowMock(extractId(url), data)
)
// 续标认定规则（单例配置：原合同到期超过 N 个月的续标立项给出软提示）
mockRoute('GET', '/admin/crm/bidding/renewal-window-rule', () => getRenewalWindowRuleMock())
mockRoute('PUT', '/admin/crm/bidding/renewal-window-rule', ({ data }) => {
  saveRenewalWindowRuleMock(data)
  return {}
})
// 开标提醒规则（单例配置：开标前 N 天提醒投标负责人）
mockRoute('GET', '/admin/crm/bidding/open-remind-rule', () => getBiddingOpenRemindRuleMock())
mockRoute('PUT', '/admin/crm/bidding/open-remind-rule', ({ data }) => {
  saveBiddingOpenRemindRuleMock(data)
  return {}
})

// ==================== 合同管理 ====================
import {
  getContractListMock,
  getContractDetailMock,
  addContractMock,
  updateContractMock,
  processVoidContractMock
} from './contract'
import { getExpiryClueRuleMock, saveExpiryClueRuleMock } from './contractExpiryClue'
import { getRenewalWindowRuleMock, saveRenewalWindowRuleMock } from './biddingRenewalRule'
import { getBiddingLossClueRuleMock, saveBiddingLossClueRuleMock } from './biddingLossClue'
import { getBiddingOpenRemindRuleMock, saveBiddingOpenRemindRuleMock } from './biddingOpenRemind'

// 合同 CRUD
mockRoute('GET', '/admin/crm/contract/list', ({ params }) => getContractListMock(params))
mockRoute('GET', '/admin/crm/contract/detail/:id', ({ url }) =>
  getContractDetailMock(extractId(url))
)
mockRoute('POST', '/admin/crm/contract/add', ({ data }) => addContractMock(data))
mockRoute('PUT', '/admin/crm/contract/update', ({ data }) => updateContractMock(data.id, data))
// 流程作废（未提交/已驳回，无需审批）
mockRoute('POST', '/admin/crm/contract/process-void/:id', ({ url, data }) => {
  processVoidContractMock(extractId(url), data)
  return {}
})
// 合同到期线索规则（单例配置：到期前 N 天由系统自动生成跟进线索）
mockRoute('GET', '/admin/crm/contract/expiry-clue-rule', () => getExpiryClueRuleMock())
mockRoute('PUT', '/admin/crm/contract/expiry-clue-rule', ({ data }) => {
  saveExpiryClueRuleMock(data)
  return {}
})
// 字段转换配置：线索规则页查看与启停（biddingFee 已占用 getConversionListMock 名，这里取别名）
import {
  getConversionListMock as getEntityConversionListMock,
  toggleConversionStatusMock
} from './entityConversion'
mockRoute('GET', '/admin/crm/entity-conversion/list', ({ params }) =>
  getEntityConversionListMock(params)
)
mockRoute('PUT', '/admin/crm/entity-conversion/status/:id', ({ url, data }) => {
  toggleConversionStatusMock(extractId(url), data?.status)
  return {}
})

import { getStaleLeadReleaseRuleMock, saveStaleLeadReleaseRuleMock } from './staleLeadRelease'
mockRoute('GET', '/admin/crm/stale-lead-release-rule', () => getStaleLeadReleaseRuleMock())
mockRoute('PUT', '/admin/crm/stale-lead-release-rule', ({ data }) => {
  saveStaleLeadReleaseRuleMock(data)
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
  getCurrentApprovalMock,
  handleApprovalNodeMock,
  applyVoidContractMock,
  applyTerminateContractMock,
  getArchiveListMock,
  getArchiveDetailMock,
  applyArchiveMock,
  reArchiveMock,
  deleteArchiveMock,
  batchRecognizeMock,
  batchArchiveMock,
  getRenewalListMock,
  extendContractMock,
  applyContractChangeRequestMock,
  handleContractChangeFlowMock,
  CONTRACT_CHANGE_ID_BASE
} from './contractFlow'

// 已生效合同编辑：发起合同变更审批（改动通过后才生效）
mockRoute('POST', '/admin/crm/contract/apply-change/:id', ({ url, data }) => {
  applyContractChangeRequestMock(extractId(url), data)
  return {}
})

// 提交审批
mockRoute('POST', '/admin/crm/contract/submit-approval/:id', ({ url }) =>
  submitApprovalMock(extractId(url))
)
// 合同审批流转历史（合同审批页已移除，仅保留历史读取供导出随附子表）
mockRoute('GET', '/admin/crm/contract/approval/history/:id', ({ url }) =>
  getApprovalHistoryMock(extractId(url))
)
// 当前在途审批单 + 节点处理：界面已改走审批中心，仅保留供 probe/contract-flow、contract-change 回归驱动
mockRoute('GET', '/admin/crm/contract/approval/current/:id', ({ url }) =>
  getCurrentApprovalMock(extractId(url))
)
mockRoute('POST', '/admin/crm/contract/approval/handle/:taskId', ({ url, data }) =>
  handleApprovalNodeMock(extractId(url), data)
)
// 合同作废/终止申请（走审批，期间挂在审标记）
mockRoute('POST', '/admin/crm/contract/apply-void/:id', ({ url, data }) => {
  applyVoidContractMock(extractId(url), data)
  return {}
})
mockRoute('POST', '/admin/crm/contract/apply-terminate/:id', ({ url, data }) => {
  applyTerminateContractMock(extractId(url), data)
  return {}
})
// 档案归档
mockRoute('GET', '/admin/crm/contract/archive/list', ({ params }) => getArchiveListMock(params))
// 归档记录详情：与列表同口径，按所属合同的数据范围校验
mockRoute('GET', '/admin/crm/contract/archive/detail/:id', ({ url }) =>
  getArchiveDetailMock(extractId(url))
)
// 发起归档：提交即归档（不走审批）
mockRoute('POST', '/admin/crm/contract/archive/apply', ({ data }) => applyArchiveMock(data))
// 重新归档：仅已归档记录可用，只改登记信息并记操作日志
mockRoute('POST', '/admin/crm/contract/archive/re-archive/:id', ({ url, data }) =>
  reArchiveMock(extractId(url), data)
)
// 删除归档记录：删除后按剩余记录同步合同归档标记
mockRoute('POST', '/admin/crm/contract/archive/delete/:id', ({ url }) => {
  deleteArchiveMock(extractId(url))
  return {}
})
mockRoute('POST', '/admin/crm/contract/archive/batch-recognize', ({ data }) =>
  batchRecognizeMock(data)
)
// 批量归档：匹配结果经用户确认后逐条提交即归档
mockRoute('POST', '/admin/crm/contract/archive/batch-confirm', ({ data }) => batchArchiveMock(data))
// 续签/顺延（续签走新增合同 add + renewSourceId，无独立端点）
mockRoute('GET', '/admin/crm/contract/renewal/list', ({ params }) => getRenewalListMock(params))
mockRoute('POST', '/admin/crm/contract/renewal/extend', ({ data }) => extendContractMock(data))

// ==================== 无合同报备审批（无合同报备前置准入审批） ====================
import {
  getBlankDraftApprovalListMock,
  getBlankDraftApprovalDetailMock,
  applyBlankDraftApprovalMock,
  handleBlankDraftApprovalMock
} from './blankDraftApproval'

mockRoute('GET', '/admin/crm/contract/blank-draft-approval/list', ({ params }) =>
  getBlankDraftApprovalListMock(params)
)
mockRoute('GET', '/admin/crm/contract/blank-draft-approval/detail/:id', ({ url }) =>
  getBlankDraftApprovalDetailMock(extractId(url))
)
mockRoute('POST', '/admin/crm/contract/blank-draft-approval/apply', ({ data }) =>
  applyBlankDraftApprovalMock(data)
)
mockRoute('POST', '/admin/crm/contract/blank-draft-approval/handle/:id', ({ url, data }) =>
  handleBlankDraftApprovalMock(extractId(url), data)
)

// ==================== 拜访记录 ====================
import {
  getVisitListMock,
  getVisitDetailMock,
  addVisitMock,
  updateVisitMock,
  updateVisitVisibilityMock,
  deleteVisitMock,
  submitVisitTodoFeedbackMock,
  addVisitTodoMock,
  updateVisitTodoMock,
  discardVisitTodoMock,
  getVisitApplicantMock
} from './visit'

mockRoute('GET', '/admin/crm/visit/list', ({ params }) => getVisitListMock(params))
mockRoute('GET', '/admin/crm/visit/applicant', () => getVisitApplicantMock())
mockRoute('GET', '/admin/crm/visit/detail/:id', ({ url }) => getVisitDetailMock(extractId(url)))
mockRoute('POST', '/admin/crm/visit/add', ({ data }) => addVisitMock(data))
mockRoute('PUT', '/admin/crm/visit/update', ({ data }) => updateVisitMock(data.id, data))
mockRoute('PUT', '/admin/crm/visit/visibility', ({ data }) =>
  updateVisitVisibilityMock(data?.id, data?.visibility)
)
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
  getDictDefinitionDetailMock,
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

// 字段聚合视图：把「字段@位置」聚合为业务字段（数据字典页列表主体）
// 聚合模块零依赖，所需数据在此注入，避免与 dictionary.ts 形成循环依赖
import {
  getDictFieldGroupListMock,
  getDictLocationTreeMock,
  getDictFieldTreeMock
} from './dict/fieldGroups'
import { mockDictDefinitions } from './dictionary'
import { mockFieldPlacements } from './dict/fieldPlacements'
import { mockDictItems } from './dict/itemMappingCrud'
import { getDictEnumOptionsMock } from './dict/enumOptions'

// 字典分类
mockRoute('GET', '/admin/sys/dict/definition/list', ({ params }) =>
  getDictDefinitionListMock(params)
)
mockRoute('GET', '/admin/sys/dict/definition/detail/:id', ({ url }) =>
  getDictDefinitionDetailMock(extractId(url))
)
mockRoute('GET', '/admin/sys/dict/definition/groups', ({ params }) =>
  getDictFieldGroupListMock(mockDictDefinitions, mockFieldPlacements, mockDictItems, params)
)
mockRoute('GET', '/admin/sys/dict/definition/location-tree', () =>
  getDictLocationTreeMock(mockDictDefinitions, mockFieldPlacements)
)
mockRoute('GET', '/admin/sys/dict/definition/field-tree', () =>
  getDictFieldTreeMock(mockDictDefinitions, mockFieldPlacements)
)
mockRoute('GET', '/admin/sys/dict/definition/options', () => getDictDefinitionOptionsMock())
// 枚举映射的上级 / 下级字典选项：只含有字典项的枚举字典与字段字典
mockRoute('GET', '/admin/sys/dict/enum/options', ({ params }) =>
  getDictEnumOptionsMock(mockDictDefinitions, mockDictItems, params)
)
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
// 阶段4 字段权限：按当前人员过滤不可见字段、标记只读字段；超管与 scene=design（字段编排设计态）不过滤
mockRoute('GET', '/admin/sys/dict/placement/fields-by-location', ({ params }) =>
  filterPlacementFieldsForSession(getFieldsByPlacementMock(params), params)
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
  getLicenseSubjectStatsMock,
  addLicenseMock,
  updateLicenseMock,
  deleteLicenseMock,
  getLicenseDetailMock
} from './enterpriseCredit'
import { getLicenseExpiryRuleTreeMock, saveLicenseExpiryRulesMock } from './licenseExpiryRule'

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
mockRoute('GET', '/admin/crm/credit/license/subject-stats', () => getLicenseSubjectStatsMock())
mockRoute('POST', '/admin/crm/credit/license/add', ({ data }) => addLicenseMock(data))
mockRoute('PUT', '/admin/crm/credit/license/update', ({ data }) => updateLicenseMock(data.id, data))
mockRoute('DELETE', '/admin/crm/credit/license/delete/:id', ({ url }) => {
  deleteLicenseMock(extractId(url))
  return {}
})
mockRoute('GET', '/admin/crm/credit/license/detail/:id', ({ url }) =>
  getLicenseDetailMock(extractId(url))
)
// 证照到期提醒规则（按证照类型配置）
mockRoute('GET', '/admin/crm/credit/license-expiry-rule', () => getLicenseExpiryRuleTreeMock())
mockRoute('PUT', '/admin/crm/credit/license-expiry-rule', ({ data }) => {
  saveLicenseExpiryRulesMock(data?.rules)
  return {}
})

// ==================== 系统配置：爬虫平台配置 ====================
import {
  getCrawlerPlatformListMock,
  getCrawlerPlatformPasswordMock,
  addCrawlerPlatformMock,
  updateCrawlerPlatformMock,
  updateCrawlerPlatformStatusMock,
  deleteCrawlerPlatformMock,
  getCrawlerKeywordOptionsMock
} from './crawlerConfig'

mockRoute('GET', '/admin/crm/crawler-platform/list', ({ params }) =>
  getCrawlerPlatformListMock(params)
)
mockRoute('GET', '/admin/crm/crawler-platform/keyword-options', () =>
  getCrawlerKeywordOptionsMock()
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
  deleteContractSubjectMock,
  registerSubjectUsageCounter
} from './contractSubject'
import { mockContracts as subjectRefContracts } from './contract'

// 合同主体删除前的引用计数：在 index 里注册（此时各模块已求值完），避免 contractSubject 反向 import。
// 只按收入合同引用判断；招投标「投标单位」取自投标单位主体，其引用保护见下方投标单位主体段
registerSubjectUsageCounter(
  '份合同',
  (s: any) => subjectRefContracts.filter((c) => c.signSubjectId === s.id).length
)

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

// ==================== 系统配置：投标单位主体 ====================
import {
  getBiddingUnitSubjectListMock,
  addBiddingUnitSubjectMock,
  updateBiddingUnitSubjectMock,
  updateBiddingUnitSubjectStatusMock,
  deleteBiddingUnitSubjectMock,
  registerBiddingUnitUsageCounter
} from './biddingUnitSubject'
import { getBiddingRowsForMockAudit as biddingUnitRefBiddings } from './bidding'

// 投标单位主体引用计数：招投标「投标单位」按名称存主体，含已作废项目（已合并的不计）。
// 取全量行而非列表接口：列表按当前用户数据范围过滤，看不到的项目也算引用，否则守卫可被绕过
registerBiddingUnitUsageCounter(
  '个招投标项目',
  (s: any) =>
    biddingUnitRefBiddings().filter((b: any) => !b.merged && b.bidderUnit === s.subjectName).length
)
mockRoute('GET', '/admin/crm/bidding-unit-subject/list', ({ params }) =>
  getBiddingUnitSubjectListMock(params)
)
mockRoute('POST', '/admin/crm/bidding-unit-subject/add', ({ data }) =>
  addBiddingUnitSubjectMock(data)
)
mockRoute('PUT', '/admin/crm/bidding-unit-subject/update', ({ data }) =>
  updateBiddingUnitSubjectMock(data.id, data)
)
mockRoute('PUT', '/admin/crm/bidding-unit-subject/update-status', ({ data }) => {
  updateBiddingUnitSubjectStatusMock(data.id, data.status)
  return {}
})
mockRoute('DELETE', '/admin/crm/bidding-unit-subject/delete/:id', ({ url }) => {
  deleteBiddingUnitSubjectMock(extractId(url))
  return {}
})

// ==================== 系统配置：区域与市场人员映射关系 ====================
import {
  getRegionMarketManagersMock,
  saveRegionMarketManagerMock,
  deleteRegionMarketManagerMock
} from './regionMarketManager'
mockRoute('GET', '/admin/crm/region-market-manager/list', ({ params }) =>
  getRegionMarketManagersMock(params)
)
mockRoute('POST', '/admin/crm/region-market-manager/save', ({ data }) =>
  saveRegionMarketManagerMock(data)
)
mockRoute('DELETE', '/admin/crm/region-market-manager/delete/:id', ({ url }) => {
  deleteRegionMarketManagerMock(extractId(url))
  return {}
})

// ==================== 系统配置：招投标立项分配接收人 ====================
import {
  getBiddingAssignReceiversMock,
  saveBiddingAssignReceiverMock,
  deleteBiddingAssignReceiverMock,
  getBiddingAssignDefaultReceiverMock,
  saveBiddingAssignDefaultReceiverMock,
  getBiddingAssignReceiverCandidatesMock
} from './biddingAssignReceiver'
mockRoute('GET', '/admin/crm/bidding-assign-receiver/list', ({ params }) =>
  getBiddingAssignReceiversMock(params)
)
// 接收人候选：只含在职且具备招投标立项分配菜单权限的人员
mockRoute('GET', '/admin/crm/bidding-assign-receiver/candidates', ({ params }) =>
  getBiddingAssignReceiverCandidatesMock(params)
)
mockRoute('POST', '/admin/crm/bidding-assign-receiver/save', ({ data }) =>
  saveBiddingAssignReceiverMock(data)
)
mockRoute('DELETE', '/admin/crm/bidding-assign-receiver/delete/:id', ({ url }) => {
  deleteBiddingAssignReceiverMock(extractId(url))
  return {}
})
mockRoute('GET', '/admin/crm/bidding-assign-receiver/default', () =>
  getBiddingAssignDefaultReceiverMock()
)
mockRoute('POST', '/admin/crm/bidding-assign-receiver/default/save', ({ data }) =>
  saveBiddingAssignDefaultReceiverMock(data)
)

// ==================== 系统配置：线索分配 / 商机分配查看范围 ====================
import { clueViewScope, opportunityViewScope } from './regionViewScope'
// 两个配置同构：列表、保存、删除、默认查看人读取与保存
// 用对象而非二维数组承载，避免元组被推断成 string | scope 的联合类型
Object.entries({
  'clue-view-scope': clueViewScope,
  'opportunity-view-scope': opportunityViewScope
}).forEach(([path, scope]) => {
  mockRoute('GET', `/admin/crm/${path}/list`, ({ params }) => scope.list(params))
  mockRoute('POST', `/admin/crm/${path}/save`, ({ data }) => scope.save(data))
  mockRoute('DELETE', `/admin/crm/${path}/delete/:id`, ({ url }) => {
    scope.remove(extractId(url))
    return {}
  })
  mockRoute('GET', `/admin/crm/${path}/default`, () => scope.getDefault())
  mockRoute('POST', `/admin/crm/${path}/default/save`, ({ data }) => scope.saveDefault(data))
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
  updateClueMock,
  getClueCrawlerAuditListMock,
  markClueValidMock,
  markClueInvalidMock,
  batchClueAuditMock,
  remarkClueValidMock,
  getClueSeaPoolListMock,
  claimClueMock,
  recommendClueOwnerMock,
  ingestCrawlerClueMock
} from './clue'
// 线索转商机审批（申请单 + 审批流就地处理）；clue 已在上方引入并注册适配器
import {
  submitClueConvertMock,
  handleClueConvertFlowMock,
  CLUE_CONVERT_APPROVAL_ID_BASE
} from './clueConvertApproval'
// 线索分配规则配置 Mock（系统衍生线索与审核有效的爬虫线索共用，仅按地域）
import { getClueAssignConfigMock, saveClueAssignConfigMock } from './clueAssign'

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
// 爬虫抓取线索入库：供爬虫服务回传抓取结果（页面无入口）；停用平台拒收
mockRoute('POST', '/admin/crm/clue/crawler/ingest', ({ data }) => ingestCrawlerClueMock(data))
mockRoute('PUT', '/admin/crm/clue/update/:id', ({ url, data }) =>
  updateClueMock(extractId(url), data)
)
mockRoute('POST', '/admin/crm/clue/follow/add', ({ data }) => addClueFollowMock(data))
// 转商机改为提交审批：审批通过后才生成商机（申请单与审批处理见 clueConvertApproval）
mockRoute('POST', '/admin/crm/clue/convert/:id', ({ url, data }) =>
  submitClueConvertMock(extractId(url), data)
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
// 线索分配页推荐负责人：与自动分配同一匹配函数
mockRoute('GET', '/admin/crm/clue/recommend-owner/:id', ({ url }) =>
  recommendClueOwnerMock(extractId(url))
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
// 线索分配规则配置（独立于商机规则，仅按地域）
mockRoute('GET', '/admin/crm/clue/assign-rule/config', () => getClueAssignConfigMock())
mockRoute('PUT', '/admin/crm/clue/assign-rule/config', ({ data }) => {
  saveClueAssignConfigMock(data)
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
import { getReminderListMock, completeReminderMock } from './reminder'

mockRoute('GET', '/admin/crm/reminder/list', ({ params }) => getReminderListMock(params))
mockRoute('POST', '/admin/crm/reminder/complete/:id', ({ url }) => {
  completeReminderMock(extractId(url))
  return {}
})

// ==================== 操作日志（审计，全系统写操作统一记录） ====================
import { getAuditLogsMock, getSystemAuditLogsMock, recordClientAuditMock } from './auditLog'
// 日志读取：超级管理员看全部（含已删除记录的日志）；在此注入，auditLog 不反向 import currentUser
import { registerAuditReadBypass, registerAuditOperatorIdResolver } from './auditLog'
import { isSuperAdmin as isAuditSuperAdmin, currentUser as auditCurrentUser } from './currentUser'
import { uniqueUserIdByName as auditUniqueUserId } from './organization'
import { AUDIT_FIXED_OPERATORS } from '@/config/auditOperators'
registerAuditReadBypass(() => isAuditSuperAdmin())
// 操作人档案编号（D82）：缺省取当前登录人档案编号；「系统」「未登录」固定为 null（D87），
// 不按姓名反查，免得同名人员把系统日志认领走；其余显式操作人（审批处理人等）按唯一姓名，重名为 null。
// 撤回类调用方已持有当前人身份，直接传 operatorId，不经此处按姓名反推（D87 审查）
const isAuditFixedOperator = (op: string) => AUDIT_FIXED_OPERATORS.some((f) => f.label === op)
registerAuditOperatorIdResolver(
  (op) => {
    if (!op) return auditCurrentUser().id
    return isAuditFixedOperator(op) ? null : auditUniqueUserId(op)
  },
  (name) => (isAuditFixedOperator(name) ? null : auditUniqueUserId(name))
)

mockRoute('GET', '/admin/sys/audit-log/list', ({ params }) => getAuditLogsMock(params))
// 系统操作日志：全系统汇总分页查询
mockRoute('GET', '/admin/sys/audit-log/page', ({ params }) => getSystemAuditLogsMock(params))
// 前端上报的系统级动作（导出、导入汇总）
mockRoute('POST', '/admin/sys/audit-log/client', ({ data }) => recordClientAuditMock(data))

// ==================== 通用审批流（各业务详情共用，按 entityType+entityId 取数，一条记录可挂多条流程） ====================
import { getApprovalFlowsMock } from './approvalFlow'
import {
  handleOpportunityConvertFlowMock,
  OPPORTUNITY_CONVERT_APPROVAL_ID_BASE
} from './opportunityConvertApproval'

mockRoute('GET', '/admin/sys/approval-flow/list', ({ params }) => getApprovalFlowsMock(params))
// 审批处理：客户审批申请（800000 段）、合同变更（700000 段）、投标费用申请/还款/结转（620000/640000/650000 段）可就地处理，按实例 id 号段分发，其余流程只读
// 投标费用延期（630000 段）只在工作台审批中心处理（approval-center/handle → handleFeeTask），此处拒绝
mockRoute('POST', '/admin/sys/approval-flow/handle', ({ data }) => {
  const id = Number(data?.id)
  if (id >= FEE_EXT_FLOW_ID_BASE && id < FEE_EXT_FLOW_ID_BASE + 10000) {
    throw new Error('费用延期请在工作台审批中心处理')
  }
  // 投标费用申请 / 还款 / 转出 / 结转 / 超期反馈：就地审批即审批对应申请
  if (
    (id >= FEE_APPLY_FLOW_ID_BASE && id < FEE_APPLY_FLOW_ID_BASE + 10000) ||
    (id >= FEE_REPAY_FLOW_ID_BASE && id < FEE_REPAY_FLOW_ID_BASE + 10000) ||
    (id >= FEE_TRANSFER_FLOW_ID_BASE && id < FEE_TRANSFER_FLOW_ID_BASE + 10000) ||
    (id >= FEE_CONVERT_FLOW_ID_BASE && id < FEE_CONVERT_FLOW_ID_BASE + 10000) ||
    (id >= FEE_OVERDUE_FLOW_ID_BASE && id < FEE_OVERDUE_FLOW_ID_BASE + 10000)
  ) {
    return handleFeeExtensionFlowMock(id, data)
  }
  if (id >= CONTRACT_CHANGE_ID_BASE && id < CONTRACT_CHANGE_ID_BASE + 100000) {
    return handleContractChangeFlowMock(id, data)
  }
  // 线索转商机（690000 段）：就地审批即审批对应申请单
  if (id >= CLUE_CONVERT_APPROVAL_ID_BASE && id < CLUE_CONVERT_APPROVAL_ID_BASE + 10000) {
    return handleClueConvertFlowMock(id, data)
  }
  if (
    id >= OPPORTUNITY_CONVERT_APPROVAL_ID_BASE &&
    id < OPPORTUNITY_CONVERT_APPROVAL_ID_BASE + 10000
  ) {
    return handleOpportunityConvertFlowMock(id, data)
  }
  if (id < CUSTOMER_APPROVAL_ID_BASE || id >= CUSTOMER_APPROVAL_ID_BASE + 100000) {
    throw new Error('该审批流不支持在此处理')
  }
  return handleCustomerApprovalFlowMock(id, data)
})

// ==================== 工作台审批中心（汇总全系统审批来源，统一列表与就地处理） ====================
// 放在末尾：依赖的业务模块均已在上方求值，本模块不改变求值顺序
import {
  listApprovalCenterMock,
  handleApprovalCenterMock,
  getApprovalCenterDetailMock
} from './approvalCenter'

mockRoute('GET', '/admin/crm/approval-center/list', ({ params }) => listApprovalCenterMock(params))
mockRoute('GET', '/admin/crm/approval-center/detail', ({ params }) =>
  getApprovalCenterDetailMock(params)
)
mockRoute('POST', '/admin/crm/approval-center/handle', ({ data }) => handleApprovalCenterMock(data))

// ==================== 合同批量导入：关联名称批量反查 ====================
// 放在末尾：依赖的业务模块均已在上方求值，本模块不改变求值顺序
import { resolveContractImportRefsMock } from './contractImportResolve'

mockRoute('POST', '/admin/crm/contract/import/resolve-refs', ({ data }) =>
  resolveContractImportRefsMock(data)
)

// ==================== 批量导入通用关联反查（线索/客户/商机/拜访） ====================
import { resolveImportRefsMock } from './importRefs'

mockRoute('POST', '/admin/sys/import/resolve-refs', ({ data }) => resolveImportRefsMock(data))
