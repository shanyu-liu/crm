/**
 * 当前登录会话的用户信息与权限：/admin/open/person、/admin/open/perms、/admin/open/permmenu 的数据来源。
 * 当前人员按 currentUser() 认定的档案编号取（登录时写入的操作人姓名 + 档案编号），
 * 角色与权限一律按档案角色授权实时计算，账号上不再写死 roles / buttons。
 * 超级管理员（人员编号 1）由 access.ts 判定为拥有整棵菜单树与全部权限标识。
 *
 * 依赖方向：本模块只被 mock/index.ts 引用；auth.ts、organization.ts、permission.ts 不得 import 本模块。
 */
import { MOCK_USERS } from '../auth'
import { getAuditOperatorId, isAuditOperatorSet, setAuditOperator } from '../auditLog'
import { currentUser } from '../currentUser'
import { getUserDetailMock, getUserNameByIdMock } from '../organization'
import { mockMenus } from './menus'
import type { MockMenuNode } from './menuIdScheme'
import {
  getPersonEnabledRoleIds,
  getPersonMenuIds,
  getPersonMenuPaths,
  getPersonPerms,
  isSuperAdminPerson
} from './access'

type MockAccount = (typeof MOCK_USERS)[number]

const NO_PERSON_MESSAGE = '当前登录人未关联人员档案，请重新登录'
const NOT_LOGIN_MESSAGE = '当前未登录，请先登录'

/**
 * 当前会话人员的档案编号；未登录或认不出时抛错，由登录守卫按未登录处理
 * @returns 人员档案编号
 */
export function sessionPersonId(): number {
  // 登出后操作人回落为超管默认值（业务 mock 沿用该默认），会话接口不能据此把未登录认成超管
  if (!isAuditOperatorSet()) throw new Error(NOT_LOGIN_MESSAGE)
  const id = currentUser().id
  if (id === null || id === undefined) throw new Error(NO_PERSON_MESSAGE)
  return Number(id)
}

/**
 * 登录成功后把操作人姓名同步为档案当前姓名。账号昵称是种子值，档案改名后
 * currentUser() 姓名对不上会认不出人（超管档案改名会丢全部权限）；auth.ts 不能 import organization，故在此补做
 */
export function syncSessionOperatorName(): void {
  // 登录失败且原本未登录时操作人仍是回落默认值（超管/1），不能借同步把它置为已登录
  if (!isAuditOperatorSet()) return
  const id = getAuditOperatorId()
  if (id === null || id === undefined) return
  const name = getUserNameByIdMock(id)
  if (name) setAuditOperator(String(name), id)
}

/** 档案角色只留启用中的（与 roleIds 同口径），供角色名展示与 v-roles 判定 */
function enabledUserRoles(list: unknown, roleIds: number[]): unknown[] {
  if (!Array.isArray(list)) return []
  const enabled = new Set(roleIds.map(Number))
  return list.filter((ur) => {
    const r = ur as { role?: { id?: unknown }; roleId?: unknown }
    return enabled.has(Number(r?.role?.id ?? r?.roleId))
  })
}

/** 档案对应的登录账号；运行时新建、未开账号的档案没有 */
function accountOf(personId: number): MockAccount | undefined {
  return MOCK_USERS.find((u) => Number(u.personId) === personId)
}

/** 档案详情（角色名已按角色表实时反查）；档案已删除时返回 null */
function personDetail(personId: number): Record<string, unknown> | null {
  try {
    return getUserDetailMock(personId)
  } catch {
    return null
  }
}

/**
 * GET /admin/open/person：当前登录人的用户信息，合并档案派生的角色与权限
 * @returns 账号 userInfo + personId / roleIds / userRoles / buttons / menuPaths / isSuperAdmin
 */
export function getSessionUserInfoMock() {
  const personId = sessionPersonId()
  const detail = personDetail(personId)
  const account = accountOf(personId)
  if (!detail && !account) throw new Error(NO_PERSON_MESSAGE)
  // 未开登录账号的档案（如 probe 直接设操作人）按档案字段拼出最小用户信息
  const base = account?.userInfo ?? {
    // id 是账号编号：未开账号时置 0，避免被当成某个账号去改密码、改资料；查档案请用 personId
    id: 0,
    username: String(detail?.username ?? ''),
    nickname: String(detail?.name ?? ''),
    phone: detail?.phone ?? null,
    email: detail?.email ?? null,
    status: Number(detail?.status ?? 1),
    departmentId: detail?.departmentId ?? null
  }
  const roleIds = getPersonEnabledRoleIds(personId)
  return {
    ...base,
    personId,
    // roleIds 与 userRoles 都只含启用中的角色：停用角色既不授权，也不能让 v-roles 放行
    roleIds,
    userRoles: enabledUserRoles(detail?.userRoles, roleIds),
    buttons: getPersonPerms(personId),
    menuPaths: getPersonMenuPaths(personId),
    isSuperAdmin: isSuperAdminPerson(personId)
  }
}

/**
 * GET /admin/open/perms：当前登录人的权限标识（页面 …:view 与按钮），超管为全部
 * @returns 去重后的权限标识数组
 */
export function getSessionPermsMock(): string[] {
  return getPersonPerms(sessionPersonId())
}

/** 按授权 id 裁剪菜单树：节点有授权才保留，子级同样裁剪；返回副本，不改 mockMenus */
function pruneMenus(list: MockMenuNode[] | undefined, ids: Set<number>): MockMenuNode[] {
  return (list || [])
    .filter((n) => ids.has(n.id))
    .map((n) => ({ ...n, children: pruneMenus(n.children, ids) }))
}

/**
 * GET /admin/open/permmenu：当前登录人有权限的菜单树（目录 / 页面 / 按钮），超管为整棵树。
 * mock 模式下路由由前端路由表构建（beforeEach 的 mock 分支），此接口仅供需要菜单数据的场景读取
 * @returns 裁剪后的菜单树副本
 */
export function getSessionMenuTreeMock(): MockMenuNode[] {
  return pruneMenus(mockMenus, new Set(getPersonMenuIds(sessionPersonId())))
}
