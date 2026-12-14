import { canAccessUserData } from './dataScope'
import { currentUser, isSuperAdmin } from './currentUser'
import { getUserListMock, isUserSubordinateMock } from './organization'
// customerAssignee 只依赖 organization，不 import 业务模块，不会引入 TDZ
import { isCustomerManagedBy } from './customerAssignee'

type PersonId = number | string | null | undefined

/** 审批人放行深度：>0 时处于已确认审批人身份的处理/查看过程中，数据范围校验放行 */
let approverGrantDepth = 0

/** 当前登录人能否访问 ownerId 名下的业务数据（本人、所有层级下属、超管；审批人放行期间恒为 true） */
export function currentUserCanAccessData(ownerId: PersonId) {
  if (approverGrantDepth > 0) return true
  const user = currentUser()
  return canAccessUserData(
    { id: user.id, isSuperAdmin: isSuperAdmin() },
    ownerId,
    isUserSubordinateMock
  )
}

/** 断言当前登录人能访问 ownerId 名下的业务数据，否则抛「无权访问该××」 */
export function assertCurrentUserCanAccessData(ownerId: PersonId, label = '数据') {
  if (!currentUserCanAccessData(ownerId)) throw new Error(`无权访问该${label}`)
}

/**
 * 当前登录人能否查看该客户：主客户经理在本人数据范围内（本人、所有层级下属、超管），
 * 或本人是该客户的协同人员，或本人属于该客户的协同部门（含下级部门）。认人只按人员档案编号
 * 只管查看（列表/导出/详情及各分区）；删除仍按主客户经理的数据范围判定，协同身份不带删除权
 * @param customer 客户记录（需含 ownerId、assignees）
 */
export function currentUserCanAccessCustomer(customer: any) {
  if (!customer) return false
  if (currentUserCanAccessData(customer.ownerId)) return true
  const me = currentUser().id
  return me != null && isCustomerManagedBy(customer, me)
}

/** 断言当前登录人能查看该客户，否则抛「无权访问该××」（label 缺省为「客户」） */
export function assertCurrentUserCanAccessCustomer(customer: any, label = '客户') {
  if (!currentUserCanAccessCustomer(customer)) throw new Error(`无权访问该${label}`)
}

/**
 * 当前登录人是否这张审批单的审批人（超管视为任一单的审批人）
 * 审批人处理、查看审批单不受申请人/业务负责人的数据范围限制（2026-12-01 用户裁决）
 * @param approverIds 审批人人员编号列表：处理时传当前节点审批人，查看时传全部节点审批人；空值忽略
 */
export function currentUserIsApproverOf(approverIds: PersonId[]) {
  if (isSuperAdmin()) return true
  const me = currentUser().id
  if (me == null) return false
  return approverIds.some((id) => id != null && id !== '' && Number(id) === Number(me))
}

/**
 * 以审批人身份执行 fn：当前登录人是 approverIds 中的审批人时，fn 执行期间（含嵌套的业务读写，
 * 如审批通过回写合同状态、回放客户变更）数据范围校验放行；不是审批人则按原数据范围校验执行
 * 只用于审批处理与审批单查看，提交、撤回、改业务数据的入口不得包这一层
 * @param approverIds 同 currentUserIsApproverOf
 * @param fn 同步执行体（mock 全同步，放行深度在 finally 中复原）
 */
export function runAsApproverOf<T>(approverIds: PersonId[], fn: () => T): T {
  if (!currentUserIsApproverOf(approverIds)) return fn()
  approverGrantDepth++
  try {
    return fn()
  } finally {
    approverGrantDepth--
  }
}

/**
 * GET /admin/sys/user/visible-options
 * 当前登录人可见的人员选项（负责人、创建人筛选共用）：超管返回全部人员；
 * 非超管返回本人及所有层级下属（isUserSubordinateMock 判定）；认不出人员档案时返回空列表
 * @returns { isSuperAdmin, hasSubordinate, list }：hasSubordinate 表示列表里有本人以外的人员
 */
export function getVisibleUserOptionsMock() {
  const superAdmin = isSuperAdmin()
  const me = currentUser().id
  const all: any[] = getUserListMock({ page: 1, pageSize: Number.MAX_SAFE_INTEGER }).list || []
  const list = all
    .filter(
      (u) =>
        superAdmin ||
        (me != null && (Number(u.id) === Number(me) || isUserSubordinateMock(me, u.id)))
    )
    .map((u) => ({ id: Number(u.id), name: String(u.name ?? '') }))
  const hasSubordinate = me != null && list.some((u) => u.id !== Number(me))
  return { isSuperAdmin: superAdmin, hasSubordinate, list }
}
