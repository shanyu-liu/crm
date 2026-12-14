/**
 * 菜单树遍历工具：拍平与按 id 查找。
 * 供角色授权展开、菜单增删改、角色审计快照共用，入参就是 ./menus 导出的那份 mockMenus。
 */
import type { MockMenuNode } from './menuIdScheme'

/** 按 id 查找的结果：siblings 是命中节点所在的数组，供原地 splice */
export interface MenuNodeHit {
  node: MockMenuNode
  siblings: MockMenuNode[]
}

/** 把菜单树拍平成一维（先序），基线与授权展开要覆盖每一级菜单 */
export function flattenMenus(list: MockMenuNode[] | undefined): MockMenuNode[] {
  const out: MockMenuNode[] = []
  const walk = (nodes: MockMenuNode[] | undefined) => {
    ;(nodes || []).forEach((n) => {
      out.push(n)
      if (Array.isArray(n.children) && n.children.length) walk(n.children)
    })
  }
  walk(list)
  return out
}

/** 在菜单树中按 id 查找节点及其所在数组 */
export function findMenuNode(list: MockMenuNode[], id: number): MenuNodeHit | null {
  for (const menu of list) {
    if (menu.id === id) return { node: menu, siblings: list }
    if (menu.children) {
      const found = findMenuNode(menu.children, id)
      if (found) return found
    }
  }
  return null
}
