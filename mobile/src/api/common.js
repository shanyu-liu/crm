/**
 * 通用数据 API（复用 admin 接口定义）
 * - getFieldsByPlacement：GET /admin/sys/dict/placement/fields-by-location 按位置取字段编排
 * - getFieldLinkageRules：GET /admin/sys/dict/linkage/list 按位置取联动规则
 * - getDictItemList：GET /admin/sys/dict/item/list 取字典项
 * - getApprovalFlows：GET /admin/sys/approval-flow/list 取某条记录的审批流实例
 * - getUserList：GET /admin/sys/user/list 人员分页列表
 * - getCustomerDeptTree：GET /admin/sys/department/tree 部门树
 * - getCustomerTree：GET /admin/crm/customer/tree 客户组织树
 */
export { getFieldsByPlacement, getFieldLinkageRules, getDictItemList } from '@admin/api/dictionary'
import { dispatch } from '@/bridge/http'

/**
 * 查询某条记录的审批流实例（只读）
 * GET /admin/sys/approval-flow/list
 * @param {{entityType:string, entityId:number}} params
 * @param {{showErrorMessage?: boolean}} [opts] 无权限时可静默
 */
export const getApprovalFlows = (params, opts = {}) =>
  dispatch({ url: '/admin/sys/approval-flow/list', method: 'GET', params, ...opts })
export { getUserList } from '@admin/api/organization'
export { getCustomerDeptTree, getCustomerTree } from '@admin/api/customer'
export { fetchAllPages } from '@admin/utils/http/pagination'
