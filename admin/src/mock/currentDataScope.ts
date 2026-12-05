import { canAccessUserData } from './dataScope'
import { currentUser, isSuperAdmin } from './currentUser'
import { isUserSubordinateMock } from './organization'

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
