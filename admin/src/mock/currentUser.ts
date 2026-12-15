// @ts-nocheck
/**
 * 当前登录人与人员校验的统一入口（通用方案 A / E / F）
 *
 * - 业务 mock 写操作人、申请人、认领人、审核人时一律调 currentUser()，不再写死「超级管理员」
 * - 登录账号（auth.ts）与人员档案（organization.ts）ID 不同源：带编号时编号须与同名档案对上才认，
 *   对不上返回 null（不回落到按姓名取首个同名人员）；仅未带编号时按档案里唯一的姓名解析
 * - 只在函数体内调用 organization 的导出，模块顶层不求值，不会引入 TDZ
 */
import { getAuditOperator, getAuditOperatorId } from './auditLog'
// organization 只在函数体内调用：它顶层依赖 auth/position/permission，本模块不在顶层求值，不会撞 TDZ
import {
  getUserDetailMock,
  getUserNameByIdMock,
  isUserActiveMock,
  uniqueUserIdByName
} from './organization'

/** 超级管理员人员编号（档案与登录账号同为 1） */
export const SUPER_ADMIN_ID = 1
export const SUPER_ADMIN_NAME = '超级管理员'

/**
 * 当前登录人
 * @returns { id, name, accountId }：id 是人员档案编号（编号与同名档案对上才认，见函数体）；认不出时 id 为 null。
 *   不能拿登录账号编号顶替：账号 id=3 是「市场专员」、档案 id=3 是「李四」，顶替会认错人。
 *   accountId 是登录账号编号，只用于申请单按账号取部门等既有口径
 */
export function currentUser() {
  const name = getAuditOperator() || SUPER_ADMIN_NAME
  const accountId = getAuditOperatorId()
  // 传入的编号恰是同名档案时直接认它：运行时新增同名人员后，按姓名取首个会认错人
  const exact = accountId != null && getUserNameByIdMock(accountId) === name
  if (exact) return { id: Number(accountId), name, accountId }
  // 有编号就只按编号认：带了编号却与同名档案对不上（同名冒用、登录账号不在档案里）一律为 null，
  // 交给各处 me.id == null 守卫拒绝。只有完全没带编号时才按姓名唯一解析，重名或查不到同样为 null；
  // 不能取首个同名命中：运行时新增同名人员后，后建的人登录会拿到先建那人的编号
  return { id: accountId == null ? uniqueUserIdByName(name) : null, name, accountId }
}

/**
 * GET /admin/sys/user/current-person
 * 当前登录人的人员档案（工号、部门等）：按 currentUser() 认定的档案编号取。
 * 登录账号编号与档案编号不同源，前端拿到的是账号编号，不能自行拿去查档案
 * @returns 档案记录；未关联人员档案时返回 null
 */
export function getCurrentPersonMock() {
  const id = currentUser().id
  if (id == null) return null
  try {
    return getUserDetailMock(Number(id))
  } catch {
    return null
  }
}

/**
 * 提交申请单前的守卫：当前登录人须已关联人员档案（id 非空），否则抛错
 * 申请单的提交人编号存档案编号，id 为空会生成无人能撤回、提交人自己也看不到的单
 * @param action 被拒动作，如「提交重复商机审批」
 * @returns currentUser()，id 必定非空
 */
export function assertCurrentPerson(action = '提交审批') {
  const me = currentUser()
  if (me.id == null) throw new Error(`当前登录人未关联人员档案，不能${action}`)
  return me
}

/** 当前登录人是否超级管理员 */
export function isSuperAdmin() {
  const u = currentUser()
  // 按解析出的档案编号认超管：带编号时编号须与同名档案对上，冒用「超级管理员」昵称的其他账号得到 null；
  // 仅未带编号的旧会话 / 测试按唯一姓名解析（见 currentUser）
  return u.id != null && Number(u.id) === SUPER_ADMIN_ID
}

/** 仅超级管理员可操作，否则抛错 */
export function assertSuperAdmin(action = '该操作') {
  if (!isSuperAdmin()) throw new Error(`仅超级管理员可执行${action}`)
}

/**
 * 校验人员存在且已启用（通用方案 E），返回档案姓名
 * @param id 人员编号
 * @param [label='人员'] 报错时的字段名，如「负责人」
 * @param [action='指派'] 停用时提示的被拒动作；认领场景传「认领」
 */
export function assertActiveUser(id, label = '人员', action = '指派') {
  if (id === null || id === undefined || id === '') throw new Error(`请选择${label}`)
  const name = getUserNameByIdMock(id)
  if (!name) throw new Error(`${label}不存在`)
  if (!isUserActiveMock(id)) throw new Error(`${label}「${name}」已停用，不能${action}`)
  return name
}

/**
 * 校验当前人是本节点审批人（通用方案 F）
 * 超级管理员可代任一节点处理，返回的处理人名称注明「代 XX」
 * 认人只按人员档案编号：节点只记了姓名时，仅当该姓名在档案中唯一才换成编号比对；
 * 重名、查无此人或当前登录人未关联档案（me.id 为空）一律不认定为本人，不按姓名猜人
 * @param approver { id?, name? } 节点指定审批人；都为空时只有超级管理员可处理
 * @returns 写入审批记录的处理人名称
 */
export function assertApprover(approver = {}) {
  const me = currentUser()
  const hasId = approver.id !== null && approver.id !== undefined && approver.id !== ''
  const approverId = hasId ? Number(approver.id) : uniqueUserIdByName(approver.name)
  const isMine = approverId != null && me.id != null && approverId === Number(me.id)
  if (isMine) return me.name
  if (isSuperAdmin()) {
    const target = approver.name || (hasId ? getUserNameByIdMock(approver.id) : '')
    return target && target !== me.name ? `${me.name}（代 ${target}）` : me.name
  }
  throw new Error('您不是当前节点的审批人')
}
