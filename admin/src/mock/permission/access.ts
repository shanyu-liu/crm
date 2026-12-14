/**
 * 按人员判定菜单 / 按钮权限：人员档案角色 → 启用中的角色 → 授权菜单 id → 页面路径与权限标识。
 * 超级管理员（人员编号 1）恒有全部权限，不依赖角色授权。停用角色即便有授权也不生效。
 *
 * 依赖方向：本模块 import organization 与 permission/*；permission.ts、organization.ts、auth.ts
 * 都不得反向 import 本模块，否则会成环并改变 mock 求值顺序。organization 的导出只在函数体内调用。
 */
import { getUserRoleIdsMock } from '../organization'
import { SUPER_ADMIN_ID } from '../currentUser'
import { mockMenus } from './menus'
import { mockRoles } from './roleSeeds'
import { flattenMenus } from './menuTree'
import type { MockMenuNode } from './menuIdScheme'

/** 人员编号是否为空值（null / undefined / 空串） */
function isBlankId(personId: unknown): boolean {
  return personId === null || personId === undefined || personId === ''
}

/**
 * 是否超级管理员人员
 * @param personId 人员档案编号
 */
export function isSuperAdminPerson(personId: unknown): boolean {
  return !isBlankId(personId) && Number(personId) === SUPER_ADMIN_ID
}

/**
 * 人员当前生效的角色 id：档案里的角色中只保留启用（status=1）的
 * @param personId 人员档案编号
 */
export function getPersonEnabledRoleIds(personId: unknown): number[] {
  if (isBlankId(personId)) return []
  const ids: number[] = getUserRoleIdsMock(Number(personId)) || []
  return ids.filter((rid) => mockRoles.some((r) => r.id === rid && Number(r.status) === 1))
}

/**
 * 人员拥有的菜单节点 id（目录 + 页面 + 按钮）；超管为整棵菜单树。
 * 只返回仍在菜单树里的 id，角色上残留的已删菜单 id 不算
 * @param personId 人员档案编号
 */
export function getPersonMenuIds(personId: unknown): number[] {
  const nodes = flattenMenus(mockMenus)
  if (isSuperAdminPerson(personId)) return nodes.map((n) => n.id)
  const granted = new Set<number>()
  getPersonEnabledRoleIds(personId).forEach((rid) => {
    // menuIds 由 roleSeeds 在模块求值时挂上，字面量推断的类型里没有它，这里补上声明
    const role = mockRoles.find((r) => r.id === rid) as
      ((typeof mockRoles)[number] & { menuIds?: unknown[] }) | undefined
    ;(role?.menuIds || []).forEach((mid: unknown) => granted.add(Number(mid)))
  })
  return nodes.filter((n) => granted.has(n.id)).map((n) => n.id)
}

/** 人员拥有的菜单节点 */
function getPersonMenuNodes(personId: unknown): MockMenuNode[] {
  const ids = new Set(getPersonMenuIds(personId))
  return flattenMenus(mockMenus).filter((n) => ids.has(n.id))
}

/**
 * 人员可访问的页面路径（菜单节点 type=1 的 router，含隐藏子页）
 * @param personId 人员档案编号
 */
export function getPersonMenuPaths(personId: unknown): string[] {
  return getPersonMenuNodes(personId)
    .filter((n) => n.type === 1 && !!n.router)
    .map((n) => n.router)
}

/**
 * 人员拥有的权限标识（页面 `…:view` 与按钮 perms），去重
 * @param personId 人员档案编号
 */
export function getPersonPerms(personId: unknown): string[] {
  return [
    ...new Set(
      getPersonMenuNodes(personId)
        .map((n) => n.perms)
        .filter(Boolean)
    )
  ]
}

/**
 * 按人员判断是否有某菜单权限：可传页面路径（如 /bidding/assign-owner）或页面权限标识
 * @param personId 人员档案编号
 * @param pathOrPerm 页面路径或页面 perms
 */
export function personHasMenu(personId: unknown, pathOrPerm: string): boolean {
  if (!pathOrPerm) return false
  if (isSuperAdminPerson(personId)) return true
  return getPersonMenuNodes(personId).some(
    (n) => n.type !== 2 && (n.router === pathOrPerm || n.perms === pathOrPerm)
  )
}

/**
 * 按人员判断是否有某权限标识（按钮或页面）
 * @param personId 人员档案编号
 * @param perm 权限标识
 */
export function personHasPerm(personId: unknown, perm: string): boolean {
  if (!perm) return false
  if (isSuperAdminPerson(personId)) return true
  return getPersonPerms(personId).includes(perm)
}
