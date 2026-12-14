// @ts-nocheck
/**
 * 权限管理 Mock 数据（角色 CRUD 与授权）
 * 角色种子在 ./permission/roleSeeds，菜单树在 ./permission/menus，菜单增删改在 ./permission/menuCrud。
 * 字段与页面消费保持一致：
 * - 角色：id/name/label/remark/status/createTime + menuIds（权限分配）
 * - 菜单：type 数字（0目录/1菜单/2按钮）+ perms/orderNum/isShow/router/viewPath/keepAlive
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nextBizCode, matchBizCode } from './bizCode'
import { nowDateTime } from '@/utils/dataprocess/format'
import { mockMenus } from './permission/menus'
import { mockRoles, roleIdSeq } from './permission/roleSeeds'
import { flattenMenus } from './permission/menuTree'
import { withPrereqs } from '@/utils/buttonPrereqs'

// 菜单增删改已迁到 ./permission/menuCrud，这里转出以保持 mock/index.ts 等调用方的导入路径不变
export {
  getMenuTreeMock,
  getMenuListMock,
  addMenuMock,
  updateMenuMock,
  deleteMenuMock,
  updateMenuStatusMock
} from './permission/menuCrud'

// 注册角色审计字段中文名与状态枚举。
// menuNames 由 roleAuditShape 从 menuIds 反查拍平后传入：菜单权限是角色的核心内容，
// 不登记则删除留档看不出它原本有哪些权限；直接登记 menuIds 又会输出「1、11、12」的裸 id
// （formatAuditValue 对无枚举映射的数组按顿号拼原值）。
registerEntityFields(
  'role',
  {
    roleName: '角色名称',
    code: '角色编号',
    label: '角色标识',
    menuNames: '菜单权限',
    remark: '备注',
    status: '状态'
  },
  { enumMaps: { status: { 0: '禁用', 1: '启用' } } }
)

/**
 * 角色记录转审计快照形状：把 menuIds 反查成可读的菜单名称串。
 * 与 organization.ts 的 userAuditShape 同一套路 —— 快照里只放已登记的可读字段，
 * 裸 id 数组既看不懂也无法据日志复原权限。
 */
function roleAuditShape(role) {
  return {
    ...role,
    menuIds: undefined,
    menuNames: menuNamesOf(Array.isArray(role.menuIds) ? role.menuIds : [])
  }
}

/** 菜单 id 列表 → 名称串（已删除的菜单兜底显示「菜单{id}」） */
function menuNamesOf(ids) {
  const nameById = new Map(flattenMenus(mockMenus).map((m) => [m.id, m.name]))
  return ids.map((mid) => nameById.get(mid) || `菜单${mid}`).join('、')
}

// ==================== 数据源 ====================
// 角色种子在 ./permission/roleSeeds，菜单树种子在 ./permission/menus*.ts；
// mockRoles / mockMenus 均为该处导出的唯一可变数组实例，审计与级联删除都引用它们

// ==================== 角色 Mock 函数 ====================

/** 获取角色列表（分页） */
export function getRoleListMock(params = {}) {
  const { code, keyword, status, startTime, endTime, page = 1, pageSize = 10 } = params || {}
  let filtered = [...mockRoles]
  // 角色编号模糊匹配（列表展示编号，数字 id 不再对外暴露）
  if (code) {
    filtered = filtered.filter((role) => matchBizCode(role.code, code))
  }
  if (keyword) {
    const kw = keyword.toLowerCase()
    filtered = filtered.filter(
      (role) => role.roleName.toLowerCase().includes(kw) || role.label.toLowerCase().includes(kw)
    )
  }
  if (status !== undefined && status !== null && status !== '') {
    const statusValue = Number(status)
    filtered = filtered.filter((role) => role.status === statusValue)
  }
  // 创建时间范围过滤：含起止当日（止日补全天 23:59:59）
  if (startTime) {
    filtered = filtered.filter((role) => role.createTime >= startTime)
  }
  if (endTime) {
    const end = endTime + ' 23:59:59'
    filtered = filtered.filter((role) => role.createTime <= end)
  }
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + Number(pageSize))
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 获取角色详情 */
export function getRoleDetailMock(id) {
  const role = mockRoles.find((role) => role.id === id)
  if (!role) throw new Error('角色不存在')
  return role
}

/**
 * 按 id 取角色名称，查不到返回空串。
 * 供 organization.ts 构造用户的 userRoles 展示结构用 —— 那边只有 roleIds，
 * 自己拼「角色2」这类占位名会让用户日志的「角色」字段显示假名称。
 * 显式挡掉空 id：Number(null) === 0，将来若出现 id=0 的角色会被误匹配。
 */
export function getRoleNameByIdMock(id) {
  if (id === null || id === undefined || id === '') return ''
  const role = mockRoles.find((r) => r.id === Number(id))
  return role ? role.roleName : ''
}

/** 新增角色 */
export function addRoleMock(data) {
  const id = roleIdSeq.next++
  const createTime = nowDateTime()
  const newRole = {
    id,
    code: nextBizCode('role', id, createTime),
    roleName: data.roleName || '',
    label: data.label || '',
    remark: data.remark || '',
    menuIds: data.menuIds || [],
    status: data.status ?? 1,
    createTime,
    updateTime: createTime
  }
  mockRoles.unshift(newRole)
  // 记录新增操作日志
  recordAudit({
    entityType: 'role',
    entityId: newRole.id,
    entityName: newRole.roleName,
    action: 'create',
    summary: `新增角色「${newRole.roleName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值。
    // 过 roleAuditShape 是为了让权限落成菜单名称串 —— snapshotFields 只遍历已登记字段，
    // 裸 menuIds 既未登记也看不懂
    data: roleAuditShape(newRole)
  })
  return newRole
}

/** 更新角色（内部：仅写入，不记录日志，供状态/权限变更复用） */
function applyRoleUpdate(id, data) {
  const index = mockRoles.findIndex((role) => role.id === id)
  if (index === -1) return false
  mockRoles[index] = {
    ...mockRoles[index],
    ...data,
    updateTime: nowDateTime()
  }
  return true
}

// 角色编辑接口只允许改这些基本信息；菜单授权（menuIds）只能走 setMenus，
// 否则拿到编辑权限就能顺带给角色挂任意菜单，绕过「分配权限」
const ROLE_EDITABLE_KEYS = ['roleName', 'label', 'remark', 'status']

/** 更新角色 */
export function updateRoleMock(id, data) {
  const index = mockRoles.findIndex((role) => role.id === id)
  if (index === -1) return false
  const before = { ...mockRoles[index] }
  const patch = {}
  ROLE_EDITABLE_KEYS.forEach((key) => {
    if (data && key in data) patch[key] = data[key]
  })
  applyRoleUpdate(id, patch)
  // 两侧都过 roleAuditShape，不能直接传请求体 data：diffFields 只遍历 after 自身的键，
  // 而请求体里权限的键名是 menuIds（未登记标签）→ 被跳过，只改菜单权限时整条日志不产生。
  recordUpdate(
    'role',
    id,
    mockRoles[index].roleName,
    roleAuditShape(before),
    roleAuditShape(mockRoles[index])
  )
  return true
}

/** 删除角色 */
/**
 * 注册「角色被多少用户引用」查询：用户在 organization.ts，它已 import 本模块，
 * 反向 import 会成环撞 TDZ，故由对方注册。存储挂在函数声明自身（声明提升），注册时机安全
 * @param {(roleId:number)=>number} fn
 */
export function registerRoleUsageCounter(fn) {
  registerRoleUsageCounter.fn = fn
}

/** 角色仍被用户引用时禁止删除：否则用户上残留已删角色，再编辑会落成「角色{id}」假名 */
function assertRoleDeletable(role) {
  const count = Number(registerRoleUsageCounter.fn?.(role.id)) || 0
  if (count > 0)
    throw new Error(`角色「${role.roleName}」已分配给 ${count} 个用户，请先调整用户角色再删除`)
}

export function deleteRoleMock(id) {
  const index = mockRoles.findIndex((role) => role.id === id)
  if (index === -1) throw new Error('角色不存在')
  assertRoleDeletable(mockRoles[index])
  const removed = mockRoles[index]
  mockRoles.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'role',
    entityId: id,
    entityName: removed.roleName,
    action: 'delete',
    summary: `删除角色「${removed.roleName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: roleAuditShape(removed)
  })
  return true
}

/** 批量删除角色 */
export function batchDeleteRolesMock(ids = []) {
  // 先整体校验再删：任一角色仍被引用则整批不删，避免删到一半报错留下半成品
  ids.forEach((id) => {
    const role = mockRoles.find((r) => r.id === id)
    if (role) assertRoleDeletable(role)
  })
  ids.forEach((id) => {
    const index = mockRoles.findIndex((role) => role.id === id)
    if (index === -1) return
    const removed = mockRoles[index]
    mockRoles.splice(index, 1)
    // 逐条记录删除操作日志：批量入口不委托单条函数，故在此就地埋点
    recordAudit({
      entityType: 'role',
      entityId: id,
      entityName: removed.roleName,
      action: 'delete',
      summary: `批量删除角色「${removed.roleName}」`,
      // 删除前数据留档：日志里可见被删掉的是什么数据
      data: roleAuditShape(removed)
    })
  })
  return true
}

/** 更新角色状态 */
export function updateRoleStatusMock(id, status) {
  // 改写前取旧状态，供日志出状态前后值
  const beforeStatus = mockRoles.find((r) => r.id === id)?.status
  const ok = applyRoleUpdate(id, { status })
  if (ok) {
    const role = mockRoles.find((r) => r.id === id)
    // 记录状态变更操作日志
    recordAudit({
      entityType: 'role',
      entityId: id,
      entityName: role ? role.roleName : '',
      action: 'status',
      summary: `角色「${role ? role.roleName : ''}」状态变更为${status === 1 ? '启用' : '禁用'}`,
      before: { status: beforeStatus },
      after: { status }
    })
  }
  return ok
}

/** 获取角色的菜单权限 ID 列表 */
export function getRoleMenusMock(id) {
  const role = mockRoles.find((role) => role.id === id)
  return role ? role.menuIds || [] : []
}

/** 判断角色是否配置了指定按钮权限。按钮权限与角色菜单树共用一套配置。 */
export function hasRoleButtonPermissionMock(roleIds, perm) {
  if (!Array.isArray(roleIds) || !perm) return false
  const button = flattenMenus(mockMenus).find((menu) => menu.type === 2 && menu.perms === perm)
  return !!button && roleIds.some((roleId) => getRoleMenusMock(Number(roleId)).includes(button.id))
}

/** 设置角色的菜单权限 */
export function setRoleMenusMock(roleId, menuIds) {
  const before = mockRoles.find((r) => r.id === roleId)
  // 写入前浅拷贝：applyRoleUpdate 会整体替换数组槽位，之后拿不到旧的 menuIds
  const beforeSnapshot = before ? { ...before } : null
  // 兜底补前置按钮（如提交了编辑却缺详情），与授权树的勾选联动共用 utils/buttonPrereqs 的依赖表
  menuIds = Array.isArray(menuIds) ? withPrereqs(menuIds, mockMenus) : menuIds
  const ok = applyRoleUpdate(roleId, { menuIds })
  if (ok) {
    const role = mockRoles.find((r) => r.id === roleId)
    // 按集合算增减而不是整串比对：几十项权限里勾掉一项，整串对比要人肉逐项找；
    // 授权树回传顺序与存量不同但集合不变时，整串比对还会误报「改了」。
    // 显式传 changes 而不是走 recordUpdate，一次授权只该有一条记录
    const oldIds = new Set(beforeSnapshot?.menuIds || [])
    const newIds = new Set(Array.isArray(menuIds) ? menuIds : [])
    const added = [...newIds].filter((x) => !oldIds.has(x))
    const removed = [...oldIds].filter((x) => !newIds.has(x))
    const names = menuNamesOf
    const changes = []
    if (added.length)
      changes.push({ field: 'menuAdded', label: '新增菜单权限', before: '空', after: names(added) })
    if (removed.length)
      changes.push({
        field: 'menuRemoved',
        label: '移除菜单权限',
        before: names(removed),
        after: '空'
      })
    const delta = changes.length
      ? `新增 ${added.length} 项、移除 ${removed.length} 项，`
      : '权限无变化，'
    recordAudit({
      entityType: 'role',
      entityId: roleId,
      entityName: role ? role.roleName : '',
      action: 'assign',
      summary: `角色「${role ? role.roleName : ''}」分配菜单权限（${delta}共 ${newIds.size} 项）`,
      changes
    })
  }
  return ok
}

// ==================== 操作日志基线登记 ====================
// 角色是系统初始化预置数据，无创建人字段，落「超级管理员」（菜单基线已随 CRUD 迁到 ./permission/menuCrud）
registerAuditBaseline('role', {
  records: () => mockRoles,
  id: (r) => r.id,
  name: (r) => r.roleName,
  time: (r) => r.createTime,
  fallbackOperator: '超级管理员',
  summary: (r, name) => `新增角色「${name}」`
})
