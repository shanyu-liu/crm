// @ts-nocheck
/**
 * 菜单增删改 Mock：从 permission.ts 迁出，函数体保持不变。
 * 全部操作作用于 ./menus 导出的唯一 mockMenus 实例；删菜单时级联清理 ./roleSeeds 的同一 mockRoles 实例。
 */
import { recordAudit, recordUpdate } from '../auditLog'
import { registerAuditBaseline } from '../auditBaseline'
import { registerEntityFields } from '../auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
import { mockMenus } from './menus'
import { mockRoles } from './roleSeeds'
import { findMenuNode, flattenMenus } from './menuTree'

// 注册菜单审计字段中文名与枚举（类型、显示状态）
registerEntityFields(
  'menu',
  {
    name: '菜单名称',
    // parentName 由 menuAuditShape 从 parentId 反查：不记上级则删除后无从得知它原来挂在哪，
    // 放不回原位置；登记 parentId 本身又只会显示「上级菜单: 9」的裸数字
    parentName: '上级菜单',
    type: '类型',
    router: '路由',
    perms: '权限标识',
    orderNum: '排序',
    isShow: '显示状态'
  },
  {
    enumMaps: {
      type: { 0: '目录', 1: '菜单', 2: '按钮' },
      isShow: { 0: '隐藏', 1: '显示' }
    }
  }
)

/**
 * 菜单记录转审计快照形状：把 parentId 反查成上级菜单名称。
 * 顶层节点（parentId 为 0/null）落「顶层」而不是空，否则 snapshotFields 会整行跳过，
 * 看日志的人分不清「是顶层」还是「没记」。
 */
function menuAuditShape(menu) {
  const pid = menu.parentId
  const parent = pid ? findMenuNode(mockMenus, pid) : null
  return {
    ...menu,
    parentId: undefined,
    parentName: parent ? parent.node.name : '顶层'
  }
}

let nextMenuId = 2008

/** 获取菜单树 */
export function getMenuTreeMock() {
  return mockMenus
}

/** 获取菜单列表（树形结构，与菜单树一致） */
export function getMenuListMock() {
  return mockMenus
}

/** 新增菜单 */
export function addMenuMock(data) {
  const newMenu = {
    id: nextMenuId++,
    // 与 updateMenuMock 同口径用 ||：菜单 id 从 1 起，任何假值都只表示顶层。
    // 用 ?? 会让 parentId=0 落成「字段记 0、下方 if(data.parentId) 又按顶层挂」的矛盾状态
    parentId: data.parentId || null,
    name: data.name || '',
    type: data.type ?? 1,
    icon: data.icon || '',
    router: data.router || '',
    viewPath: data.viewPath || '',
    perms: data.perms || '',
    orderNum: data.orderNum || 1,
    isShow: data.isShow ?? 1,
    keepAlive: data.keepAlive ?? 0,
    createTime: nowDateTime(),
    updateTime: nowDateTime()
  }
  if (data.parentId) {
    const found = findMenuNode(mockMenus, data.parentId)
    if (found) {
      found.node.children = found.node.children || []
      found.node.children.push(newMenu)
      recordMenuCreate(newMenu)
      return newMenu
    }
  }
  mockMenus.push(newMenu)
  recordMenuCreate(newMenu)
  return newMenu
}

/** 记录菜单新增操作日志 */
function recordMenuCreate(menu) {
  recordAudit({
    entityType: 'menu',
    entityId: menu.id,
    entityName: menu.name,
    action: 'create',
    summary: `新增菜单「${menu.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值。
    // 调用点在节点已挂到父级之后，故 menuAuditShape 能反查到上级名称
    data: menuAuditShape(menu)
  })
}

/** 更新菜单 */
export function updateMenuMock(id, data) {
  const found = findMenuNode(mockMenus, id)
  if (!found) return false
  const before = { ...found.node }
  Object.assign(found.node, data, { updateTime: nowDateTime() })
  // 「没提交这个字段」与「提交了空值」必须分开判：上级选择器可清空，清空时请求体里
  // parentId 是 undefined 而不是缺键，用 !== undefined 判会把「移到顶层」整个跳过 ——
  // 字段被改成空、树里却还挂在原父下，日志与菜单树对不上
  const wantMove = 'parentId' in data
  // 用 || 而非 ?? 收敛：菜单 id 从 1 起递增，任何假值（undefined/null/0/''）都只能表示顶层。
  // 若用 ?? 则 0 会漏过归一，落成「字段记 0、树挂在根下」——正是这里要消灭的两种顶层表示并存
  const nextParentId = data.parentId || null
  // 归一要放在搬树判断之外：编辑表单回填时顶层被写成 undefined（菜单页 row.parentId ?? undefined），
  // 于是「编辑顶层菜单但不动上级」提交的就是 undefined，归一后与原值相等 → 搬树分支不进，
  // 而上方 Object.assign 已把 undefined 写进节点。只在分支内归一，这类节点就会留下 undefined
  if (wantMove) found.node.parentId = nextParentId
  // 改了上级就要真的搬树位置：只改 parentId 字段会让菜单树里它还挂在原父下
  if (wantMove && nextParentId !== (before.parentId || null)) {
    const target = nextParentId ? findMenuNode(mockMenus, nextParentId) : null
    // 拒绝挂到自己或自己的子孙下：那样会把这棵子树从树上摘掉且再也找不回来
    const inOwnSubtree =
      nextParentId === id ||
      flattenMenus(found.node.children || []).some((m) => m.id === nextParentId)
    if (inOwnSubtree || (nextParentId && !target)) {
      // 非法上级：回滚字段，不搬树，也不记日志
      Object.assign(found.node, before)
      throw new Error(inOwnSubtree ? '上级菜单不能是自身或其下级菜单' : '上级菜单不存在')
    }
    const idx = found.siblings.findIndex((m) => m.id === id)
    // siblings 就是刚命中节点的那个数组，定位必然成功；不兜底是因为「摘不掉却照样挂上去」
    // 会让同一节点同时出现在旧父与新父下，比抛错难查得多
    if (idx === -1) {
      Object.assign(found.node, before)
      throw new Error('菜单节点定位失败')
    }
    found.siblings.splice(idx, 1)
    if (target) {
      target.node.children = target.node.children || []
      target.node.children.push(found.node)
    } else {
      mockMenus.push(found.node)
    }
  }
  // 两侧都过 menuAuditShape：请求体里的键是 parentId（未登记标签）→ 会被 diffFields 跳过，
  // 只调整上级菜单时整条日志不产生；过形状后比对的是可读的 parentName
  recordUpdate('menu', id, found.node.name, menuAuditShape(before), menuAuditShape(found.node))
  return true
}

/** 删除菜单 */
export function deleteMenuMock(id) {
  const found = findMenuNode(mockMenus, id)
  if (!found) throw new Error('菜单不存在')
  // 删除前留一份完整记录，供操作日志留档「删掉的是什么数据」
  const removed = menuAuditShape(found.node)
  const removedName = found.node.name
  // splice 会带走整棵子树，摘要必须写清波及范围：子节点自己的日志随记录一起消失
  // （基线是从 records() 惰性派生的），只记父节点会让「这些下级菜单去哪了」无从追溯
  const descendants = flattenMenus(found.node.children).map((m) => m.name)
  const removedIds = new Set([id, ...flattenMenus(found.node.children).map((m) => m.id)])
  // 删除前取名称：splice 后子树已不在菜单树里，反查只能得到「菜单{id}」
  const nameOfRemoved = new Map(
    [found.node, ...flattenMenus(found.node.children)].map((m) => [m.id, m.name])
  )
  const idx = found.siblings.findIndex((m) => m.id === id)
  found.siblings.splice(idx, 1)
  // 级联清理角色权限里的孤儿菜单 id（含整棵子树），否则角色 menuIds 永久残留已删菜单；
  // 被收回权限的角色各记一条，否则打开角色日志看不到权限为何少了
  mockRoles.forEach((r) => {
    if (!Array.isArray(r.menuIds)) return
    const lost = r.menuIds.filter((mid) => removedIds.has(mid))
    if (!lost.length) return
    r.menuIds = r.menuIds.filter((mid) => !removedIds.has(mid))
    recordAudit({
      entityType: 'role',
      entityId: r.id,
      entityName: r.roleName,
      action: 'assign',
      summary: `因删除菜单「${removedName}」自动移除 ${lost.length} 项菜单权限`,
      changes: [
        {
          field: 'menuRemoved',
          label: '移除菜单权限',
          before: lost.map((mid) => nameOfRemoved.get(mid) || `菜单${mid}`).join('、'),
          after: '空'
        }
      ]
    })
  })
  // 记录删除操作日志
  recordAudit({
    entityType: 'menu',
    entityId: id,
    entityName: removedName,
    action: 'delete',
    summary: descendants.length
      ? `删除菜单「${removedName}」（含 ${descendants.length} 个下级：${descendants.join('、')}）`
      : `删除菜单「${removedName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

/** 更新菜单显示状态 */
export function updateMenuStatusMock(id, isShow) {
  const found = findMenuNode(mockMenus, id)
  if (!found) return false
  const beforeIsShow = found.node.isShow
  found.node.isShow = isShow
  found.node.updateTime = nowDateTime()
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'menu',
    entityId: id,
    entityName: found.node.name,
    action: 'status',
    summary: `菜单「${found.node.name}」显示状态变更为${isShow === 1 ? '显示' : '隐藏'}`,
    before: { isShow: beforeIsShow },
    after: { isShow }
  })
  return true
}

// 菜单是系统初始化预置数据，无创建人字段，落「超级管理员」
registerAuditBaseline('menu', {
  records: () => flattenMenus(mockMenus),
  id: (m) => m.id,
  name: (m) => m.name,
  time: (m) => m.createTime,
  fallbackOperator: '超级管理员',
  summary: (m, name) => `新增菜单「${name}」`
})
