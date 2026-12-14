/**
 * 按钮前置依赖：授某个按钮时必须连带授出它的前置按钮。按 perms 表达，不依赖菜单 id。
 * 角色授权树的勾选联动（MenuPermTab）、保存授权的 mock 兜底（setRoleMenusMock）与角色种子共用这一张表，
 * 新增依赖只改这里。
 */

/** 依赖方 perms → 前置 perms */
export const BUTTON_PREREQS: Readonly<Record<string, readonly string[]>> = {
  // 编辑与查看密码都在详情抽屉里操作，没有详情就打不开
  'system:crawler:edit': ['system:crawler:detail'],
  'system:crawler:view-password': ['system:crawler:detail']
}

/** 参与依赖匹配的菜单节点最小形状（前端菜单树与 mock 菜单种子都满足） */
export interface PermTreeNode {
  id: number
  perms?: string
  children?: PermTreeNode[]
}

/** 依赖表换算成菜单 id 的双向索引 */
export interface PrereqIndex {
  /** 依赖方 id → 前置 id */
  prereqs: Map<number, number[]>
  /** 前置 id → 依赖方 id */
  dependents: Map<number, number[]>
}

function collectPermIds(list: readonly PermTreeNode[], out: Map<string, number>) {
  list.forEach((node) => {
    if (node.perms) out.set(node.perms, node.id)
    if (node.children?.length) collectPermIds(node.children, out)
  })
}

const push = (map: Map<number, number[]>, key: number, value: number) =>
  map.set(key, [...(map.get(key) || []), value])

/** 按菜单树把依赖表换算成 id 索引；树里找不到的 perms 直接跳过 */
export function buildPrereqIndex(tree: readonly PermTreeNode[]): PrereqIndex {
  const idOf = new Map<string, number>()
  collectPermIds(tree, idOf)
  const prereqs = new Map<number, number[]>()
  const dependents = new Map<number, number[]>()
  Object.entries(BUTTON_PREREQS).forEach(([perm, reqs]) => {
    const id = idOf.get(perm)
    if (id === undefined) return
    reqs.forEach((req) => {
      const reqId = idOf.get(req)
      if (reqId === undefined) return
      push(prereqs, id, reqId)
      push(dependents, reqId, id)
    })
  })
  return { prereqs, dependents }
}

/** 沿索引求传递闭包（前置的前置、依赖方的依赖方一并带上），结果不含起点自身 */
export function closureOf(ids: Iterable<number>, map: Map<number, number[]>): number[] {
  const start = new Set(ids)
  const seen = new Set<number>()
  const stack = [...start]
  while (stack.length) {
    const id = stack.pop() as number
    map.get(id)?.forEach((next) => {
      if (seen.has(next) || start.has(next)) return
      seen.add(next)
      stack.push(next)
    })
  }
  return [...seen]
}

/**
 * 补齐前置：ids 里有依赖方却缺前置时补上，原顺序不变、补的追加在末尾。
 * 只补前置按钮本身：现有依赖都在同一页面下，上级已随依赖方授出
 */
export function withPrereqs(ids: readonly number[], tree: readonly PermTreeNode[]): number[] {
  const missing = closureOf(ids, buildPrereqIndex(tree).prereqs)
  return [...ids, ...missing]
}
