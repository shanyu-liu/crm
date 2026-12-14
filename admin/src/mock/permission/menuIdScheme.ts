/**
 * 菜单节点 id 编码与节点工厂：菜单树按路由模块重建时统一 id 分段与默认字段。
 *
 * id 分段（互不相交，运行时新增菜单不会撞上种子数据）：
 * - 目录：1-10，沿用旧 id（1 工作台、3 客户、4 招投标、5 线索、6 商机、7 合同、8 组织、9 权限、10 系统配置）
 * - 运行时新增：permission/menuCrud.ts 的 nextMenuId 从 2008 起递增，落在 2008-9999
 * - 页面：10000 + 目录id×100 + 页序（如线索列表 10501）；保留旧 id 的页面（11、31-33、41、42、81-83、91、92、101、102）不按此编码
 * - 按钮：1000000 + 目录id×10000 + 页序×100 + 按钮序（如线索列表·新增 1050101）；保留旧 id 的按钮（411、412、413、821-823、911-913）不按此编码
 *
 * 本文件不从路由文件 import：路由模块会拉入 vue 组件，进入 mock 求值顺序会出问题。
 */

/** 菜单节点（type：0=目录 1=菜单 2=按钮；isShow：1=显示 0=隐藏） */
export interface MockMenuNode {
  id: number
  parentId: number | null
  name: string
  type: number
  icon: string
  router: string
  viewPath: string
  perms: string
  orderNum: number
  isShow: number
  keepAlive: number
  createTime: string
  updateTime: string
  children?: MockMenuNode[]
}

/** 种子数据的创建 / 更新时间 */
export interface SeedTime {
  createTime: string
  updateTime: string
}

/** 本轮按路由新建节点的默认时间 */
export const NEW_SEED_TIME: SeedTime = {
  createTime: '2026-11-12 09:00:00',
  updateTime: '2026-11-12 09:00:00'
}

/** 首批预置节点（工作台、客户、组织、权限、系统配置）的原始时间，保持基线日志不变 */
export const LEGACY_SEED_TIME: SeedTime = {
  createTime: '2024-01-01 10:00:00',
  updateTime: '2025-03-01 09:00:00'
}

/** 计算页面节点 id */
export function pageId(dir: number, seq: number): number {
  return 10000 + dir * 100 + seq
}

/** 计算按钮节点 id */
export function buttonId(dir: number, seq: number, btn: number): number {
  return 1000000 + dir * 10000 + seq * 100 + btn
}

/** 路由模块描述：目录 id、路由前缀、权限标识模块段、视图目录 */
export interface MenuModule {
  dir: number
  base: string
  perm: string
  /** 视图目录（views 下的相对路径），缺省等于 base */
  viewBase?: string
}

interface DirInput {
  id: number
  name: string
  router: string
  icon: string
  orderNum: number
  time?: SeedTime
  children: MockMenuNode[]
}

/** 目录节点 */
export function dirNode(o: DirInput): MockMenuNode {
  return {
    id: o.id,
    parentId: null,
    name: o.name,
    type: 0,
    icon: o.icon,
    router: o.router,
    perms: '',
    viewPath: '',
    orderNum: o.orderNum,
    isShow: 1,
    keepAlive: 0,
    ...(o.time || NEW_SEED_TIME),
    children: o.children
  }
}

interface PageOptions {
  /** 保留旧 id 时传入，缺省按页序编码 */
  id?: number
  icon?: string
  isShow?: number
  /** 视图路径，缺省为 `${viewBase}/${path}/index.vue` */
  viewPath?: string
  time?: SeedTime
  children?: MockMenuNode[]
}

/**
 * 按路由 child path 生成页面节点：router = 模块前缀 + child path，
 * perms = `{模块}:{child path}:view`，orderNum = 页序
 */
export function routePage(
  mod: MenuModule,
  seq: number,
  path: string,
  name: string,
  opts: PageOptions = {}
): MockMenuNode {
  const viewBase = mod.viewBase ?? mod.base
  const node: MockMenuNode = {
    id: opts.id ?? pageId(mod.dir, seq),
    parentId: null,
    name,
    type: 1,
    icon: opts.icon ?? '',
    router: `${mod.base}/${path}`,
    viewPath: opts.viewPath ?? `${viewBase}/${path}/index.vue`,
    perms: `${mod.perm}:${path}:view`,
    orderNum: seq,
    isShow: opts.isShow ?? 1,
    keepAlive: 1,
    ...(opts.time || NEW_SEED_TIME)
  }
  if (opts.children?.length) node.children = opts.children
  return node
}

interface ButtonInput {
  /** 保留旧 id 时传入，缺省按 buttonId(dir, seq, orderNum) 编码 */
  id?: number
  name: string
  perms: string
  orderNum: number
  time?: SeedTime
}

/** 按钮节点 */
export function buttonNode(mod: MenuModule | null, seq: number, o: ButtonInput): MockMenuNode {
  // 不挂模块（mod 为 null）时无法编码 id，必须显式传入，避免多个按钮落成重复的 0
  if (o.id === undefined && !mod) throw new Error(`按钮「${o.name}」未挂模块，必须显式传入 id`)
  const id = o.id ?? buttonId((mod as MenuModule).dir, seq, o.orderNum)
  return {
    id,
    parentId: null,
    name: o.name,
    type: 2,
    icon: '',
    router: '',
    viewPath: '',
    perms: o.perms,
    orderNum: o.orderNum,
    isShow: 1,
    keepAlive: 0,
    ...(o.time || NEW_SEED_TIME)
  }
}

/** 按钮清单项：[按钮名称, 动作词]；动作词即 perms 末段，roleGrants 按它筛选授权 */
export type ButtonSpec = readonly [name: string, action: string]

/**
 * 按页面批量生成按钮节点：perms = `{模块}:{child path}:{动作}`，按钮序（orderNum）按清单顺序从 1 起。
 * 按钮 id 由按钮序编码，清单只能在末尾追加；调整顺序会改变 id，已授权的角色会丢按钮
 */
export function pageButtons(
  mod: MenuModule,
  seq: number,
  path: string,
  specs: readonly ButtonSpec[]
): MockMenuNode[] {
  return specs.map(([name, action], i) =>
    buttonNode(mod, seq, { name, perms: `${mod.perm}:${path}:${action}`, orderNum: i + 1 })
  )
}

/**
 * 按树结构回填 parentId：工厂产出的节点 parentId 一律为 null，
 * 由这里统一按挂载位置写入，避免手写 parentId 与实际挂载位置不一致
 */
export function linkParents(list: MockMenuNode[], parentId: number | null = null): MockMenuNode[] {
  list.forEach((node) => {
    node.parentId = parentId
    if (node.children?.length) linkParents(node.children, node.id)
  })
  return list
}
