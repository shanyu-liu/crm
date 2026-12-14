/**
 * 菜单访问控制：按当前登录人的可访问页面路径（userInfo.menuPaths）裁剪菜单，
 * 并判定某个地址是否属于「业务路由表里有、但当前登录人无权限」的页面（守卫据此跳 403）。
 * 超级管理员（userInfo.isSuperAdmin）恒保留全部菜单、不做任何拦截。
 */
import type { RouteLocationNormalized } from 'vue-router'
import { AppRouteRecord } from '@/types/router'
import { asyncRoutes } from '../routes/asyncRoutes'

// 当前登录人可访问的路径（裁剪后菜单里的全部目录与页面）；null 表示不限制（超管或尚未计算）
let permittedPaths: Set<string> | null = null
// 业务路由表的完整路径集合，首次判定时才计算
let asyncPathSet: Set<string> | null = null

/**
 * 规范化路径：合并重复斜杠、去掉末尾斜杠（根路径除外）。
 * path 为 '' 的入口子路由拼出的「/workbench/」与「/workbench」是同一页
 * @param path 路径
 */
export function normalizeMenuPath(path: unknown): string {
  const p = String(path || '').replace(/\/+/g, '/')
  return p.length > 1 ? p.replace(/\/+$/, '') : p
}

/** 子路由完整路径：相对路径拼在父路径后，绝对路径原样 */
function joinPath(parent: string, child: string): string {
  if (!child) return normalizeMenuPath(parent)
  if (child.startsWith('/')) return normalizeMenuPath(child)
  return normalizeMenuPath(`${parent}/${child}`)
}

/** 收集业务路由表（asyncRoutes）登记的全部完整路径 */
function getAsyncPathSet(): Set<string> {
  if (asyncPathSet) return asyncPathSet
  const set = new Set<string>()
  const walk = (list: AppRouteRecord[], parent: string) => {
    list.forEach((r) => {
      const full = joinPath(parent, String(r.path || ''))
      set.add(full)
      if (r.children?.length) walk(r.children, full)
    })
  }
  walk(asyncRoutes, '')
  asyncPathSet = set
  return set
}

/**
 * 是否为目录的入口子路由（path 为 '' 的子页）。
 * mock 模式从已注册路由构建，完整路径与目录相同；前端模式经 menuDataToRouter 转换后 path 仍为 ''
 */
function isIndexOf(child: AppRouteRecord, parentPath: string): boolean {
  const p = normalizeMenuPath(child.path)
  return p === '' || p === parentPath
}

/** 裁剪子级：普通子页按授权保留；入口子路由在目录有任一可访问子页（或目录本身被授权）时随目录保留 */
function filterChildren(
  children: AppRouteRecord[],
  parentPath: string,
  allowed: Set<string>
): AppRouteRecord[] {
  const visible = filterMenuByPaths(
    children.filter((c) => !isIndexOf(c, parentPath)),
    allowed
  )
  const open = visible.length > 0 || allowed.has(parentPath)
  const indexes = open ? children.filter((c) => isIndexOf(c, parentPath)) : []
  return [...indexes, ...visible]
}

/**
 * 按可访问路径裁剪菜单（菜单项 path 须为完整路径）：页面在集合中才保留，目录有保留的子级才保留。
 * 返回副本，不改传入的菜单
 * @param menu 菜单树
 * @param allowed 可访问的页面完整路径
 */
export function filterMenuByPaths(menu: AppRouteRecord[], allowed: Set<string>): AppRouteRecord[] {
  return menu.reduce((acc: AppRouteRecord[], item) => {
    const path = normalizeMenuPath(item.path)
    const children = item.children?.length ? filterChildren(item.children, path, allowed) : []
    if (allowed.has(path) || children.length > 0) {
      // 保留 children 字段是否存在的原样：filterEmptyMenus 据此识别目录
      acc.push('children' in item ? { ...item, children } : { ...item })
    }
    return acc
  }, [])
}

/** 菜单树里的全部路径（目录 + 页面） */
function collectMenuPaths(menu: AppRouteRecord[], set = new Set<string>()): Set<string> {
  menu.forEach((item) => {
    set.add(normalizeMenuPath(item.path))
    if (item.children?.length) collectMenuPaths(item.children, set)
  })
  return set
}

/**
 * 按当前登录人裁剪菜单，并记下可访问路径供 isForbiddenRoute 判定。超管原样返回、不做限制
 * @param menu 完整菜单树（路径为完整路径）
 * @param info 当前登录人信息（/admin/open/person 返回）
 */
export function menuForUser(
  menu: AppRouteRecord[],
  info: Partial<Api.Auth.UserInfo> | undefined
): AppRouteRecord[] {
  if (info?.isSuperAdmin === true) {
    permittedPaths = null
    return menu
  }
  const paths = Array.isArray(info?.menuPaths) ? info.menuPaths : []
  const list = filterMenuByPaths(menu, new Set(paths.map(normalizeMenuPath)))
  permittedPaths = collectMenuPaths(list)
  return list
}

/**
 * 目标地址是否为当前登录人无权访问的业务页面
 * 业务路由表里有、但不在可访问路径中 → true；静态页（登录、403、404 等）恒为 false。
 * 一个可访问页面都没有时，根路径也按无权限处理（否则会落到 404）
 * @param to 目标路由
 */
export function isForbiddenRoute(to: RouteLocationNormalized): boolean {
  if (!permittedPaths) return false
  const leaf = to.matched[to.matched.length - 1]
  // 命中兜底通配（未注册的地址）时按请求地址本身判定
  const raw = leaf && !String(leaf.path).includes('pathMatch') ? leaf.path : to.path
  const path = normalizeMenuPath(raw)
  if (path === '/') return permittedPaths.size === 0
  return getAsyncPathSet().has(path) && !permittedPaths.has(path)
}

/** 登出 / 重置路由时清空可访问路径，下次登录重新计算 */
export function resetMenuAccess(): void {
  permittedPaths = null
}
