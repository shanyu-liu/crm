// @ts-nocheck
/**
 * 权限管理 Mock 数据（角色 / 菜单）
 * 字段与页面消费保持一致：
 * - 角色：id/name/label/remark/status/createTime + menuIds（权限分配）
 * - 菜单：type 数字（0目录/1菜单/2按钮）+ perms/orderNum/isShow/router/viewPath/keepAlive
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'

// 注册角色审计字段中文名与状态枚举
registerEntityFields(
  'role',
  { name: '角色名称', label: '角色标识', remark: '备注', status: '状态' },
  { enumMaps: { status: { 0: '禁用', 1: '启用' } } }
)

// 注册菜单审计字段中文名与枚举（类型、显示状态）
registerEntityFields(
  'menu',
  {
    name: '菜单名称',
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

// ==================== 角色数据 ====================
const mockRoles = [
  {
    id: 1,
    name: '系统管理员',
    label: 'sys_admin',
    remark: '系统技术管理人员，拥有全量数据及系统管理功能权限',
    menuIds: [1, 11, 12, 2, 21, 22, 8, 81, 82, 83, 9, 91, 92],
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-01-07 10:00:00'
  },
  {
    id: 2,
    name: '省公司管理员',
    label: 'province_admin',
    remark: '省公司级别的管理人员，可查看全省所有组织的风险数据',
    menuIds: [1, 11, 12, 2, 21, 22],
    status: 1,
    createTime: '2024-01-02 10:00:00',
    updateTime: '2025-01-06 15:30:00'
  },
  {
    id: 3,
    name: '分公司管理员',
    label: 'branch_admin',
    remark: '分公司级别的管理人员，可查看本分公司及下属库站的风险数据',
    menuIds: [1, 11, 2, 21],
    status: 1,
    createTime: '2024-01-03 10:00:00',
    updateTime: '2025-01-05 09:20:00'
  },
  {
    id: 4,
    name: '区/片公司管理员',
    label: 'district_admin',
    remark: '区/片公司级别的管理人员，可查看本区/片公司及下属库站的风险数据',
    menuIds: [1, 11, 2],
    status: 0,
    createTime: '2024-01-04 10:00:00',
    updateTime: '2025-01-04 14:10:00'
  },
  {
    id: 5,
    name: '库站管理员',
    label: 'station_admin',
    remark: '库站级别的管理人员，可查看和维护本库站的风险数据',
    menuIds: [1, 11],
    status: 1,
    createTime: '2024-01-05 10:00:00',
    updateTime: '2025-01-03 11:45:00'
  },
  {
    id: 6,
    name: '销售主管',
    label: 'sales_manager',
    remark: '销售团队负责人，可查看和管理本团队的客户与商机数据',
    menuIds: [1, 11, 12, 2, 21],
    status: 1,
    createTime: '2024-02-01 10:00:00',
    updateTime: '2025-01-08 10:00:00'
  },
  {
    id: 7,
    name: '销售专员',
    label: 'sales_staff',
    remark: '一线销售人员，仅可查看和维护本人负责的客户数据',
    menuIds: [1, 11],
    status: 1,
    createTime: '2024-02-01 10:00:00',
    updateTime: '2025-01-08 10:00:00'
  },
  {
    id: 8,
    name: '财务专员',
    label: 'finance_staff',
    remark: '财务核算人员，可查看合同金额及开票相关数据',
    menuIds: [1, 11, 2, 22],
    status: 1,
    createTime: '2024-02-05 10:00:00',
    updateTime: '2025-01-09 10:00:00'
  },
  {
    id: 9,
    name: '技术支持',
    label: 'tech_support',
    remark: '技术支持人员，可查看设备与巡检统计数据',
    menuIds: [1, 11, 2, 22],
    status: 0,
    createTime: '2024-02-05 10:00:00',
    updateTime: '2025-01-09 10:00:00'
  },
  {
    id: 10,
    name: '只读访客',
    label: 'guest_readonly',
    remark: '临时访客账号，仅可查看工作台首页（已停用）',
    menuIds: [1, 11],
    status: 0,
    createTime: '2024-06-01 10:00:00',
    updateTime: '2025-05-01 10:00:00'
  },
  {
    id: 11,
    name: '数据分析员',
    label: 'data_analyst',
    remark: '数据分析岗，可查看全部报表中心统计数据',
    menuIds: [1, 11, 12, 2, 21, 22],
    status: 1,
    createTime: '2024-06-01 10:00:00',
    updateTime: '2025-05-01 10:00:00'
  }
]

mockRoles.push(
  ...['区域市场主管', '合同审核专员', '投标资料管理员', '经营分析员'].map((name, index) => ({
    ...mockRoles[index],
    id: index + 20,
    name,
    label: `demo_role_${index + 1}`,
    remark: `${name}固定演示角色`,
    menuIds: [1, 11, 2, 21, 22],
    status: index === 3 ? 0 : 1,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 业务编号补齐（JS-年月-流水-校验位）：须在补种 push 之后执行，否则新 push 的记录拿不到编号
stampBizCode(mockRoles, 'role')

let nextRoleId = 24

// ==================== 菜单数据 ====================
// type：0=目录 1=菜单 2=按钮；isShow：1=显示 0=隐藏
const mockMenus = [
  {
    id: 1,
    parentId: null,
    name: '工作台',
    type: 0,
    icon: 'Monitor',
    router: '/dashboard',
    perms: '',
    viewPath: '',
    orderNum: 1,
    isShow: 1,
    keepAlive: 0,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00',
    children: [
      {
        id: 11,
        parentId: 1,
        name: '我的工作台',
        type: 1,
        icon: 'HomeFilled',
        router: '/dashboard/workbench',
        viewPath: '/dashboard/workbench/index.vue',
        perms: 'dashboard:workbench:view',
        orderNum: 1,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      },
      {
        id: 12,
        parentId: 1,
        name: '数据大屏',
        type: 1,
        icon: 'DataBoard',
        router: '/dashboard/screen',
        viewPath: '/dashboard/screen/index.vue',
        perms: 'dashboard:screen:view',
        orderNum: 2,
        isShow: 1,
        keepAlive: 0,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      }
    ]
  },
  {
    id: 2,
    parentId: null,
    name: '报表中心',
    type: 0,
    icon: 'PieChart',
    router: '/report',
    perms: '',
    viewPath: '',
    orderNum: 2,
    isShow: 1,
    keepAlive: 0,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00',
    children: [
      {
        id: 21,
        parentId: 2,
        name: '巡检统计',
        type: 1,
        icon: 'TrendCharts',
        router: '/report/inspection',
        viewPath: '/report/inspection/index.vue',
        perms: 'report:inspection:view',
        orderNum: 1,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      },
      {
        id: 22,
        parentId: 2,
        name: '设备统计',
        type: 1,
        icon: 'Histogram',
        router: '/report/equipment',
        viewPath: '/report/equipment/index.vue',
        perms: 'report:equipment:view',
        orderNum: 2,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      }
    ]
  },
  {
    id: 8,
    parentId: null,
    name: '组织管理',
    type: 0,
    icon: 'OfficeBuilding',
    router: '/organization',
    perms: '',
    viewPath: '',
    orderNum: 8,
    isShow: 1,
    keepAlive: 0,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00',
    children: [
      {
        id: 81,
        parentId: 8,
        name: '部门管理',
        type: 1,
        icon: 'Share',
        router: '/organization/department',
        viewPath: '/organization/department/index.vue',
        perms: 'org:department:view',
        orderNum: 1,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      },
      {
        id: 82,
        parentId: 8,
        name: '用户管理',
        type: 1,
        icon: 'User',
        router: '/organization/user',
        viewPath: '/organization/user/index.vue',
        perms: 'org:user:view',
        orderNum: 2,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00',
        children: [
          {
            id: 821,
            parentId: 82,
            name: '新增用户',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'org:user:add',
            orderNum: 1,
            isShow: 1,
            keepAlive: 0,
            createTime: '2024-01-01 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 822,
            parentId: 82,
            name: '编辑用户',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'org:user:edit',
            orderNum: 2,
            isShow: 1,
            keepAlive: 0,
            createTime: '2024-01-01 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 823,
            parentId: 82,
            name: '删除用户',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'org:user:delete',
            orderNum: 3,
            isShow: 1,
            keepAlive: 0,
            createTime: '2024-01-01 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          }
        ]
      },
      {
        id: 83,
        parentId: 8,
        name: '岗位管理',
        type: 1,
        icon: 'Postcard',
        router: '/organization/position',
        viewPath: '/organization/position/index.vue',
        perms: 'org:position:view',
        orderNum: 3,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      }
    ]
  },
  {
    id: 9,
    parentId: null,
    name: '权限管理',
    type: 0,
    icon: 'Lock',
    router: '/permission',
    perms: '',
    viewPath: '',
    orderNum: 9,
    isShow: 1,
    keepAlive: 0,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00',
    children: [
      {
        id: 91,
        parentId: 9,
        name: '角色管理',
        type: 1,
        icon: 'Avatar',
        router: '/permission/role',
        viewPath: '/permission/role/index.vue',
        perms: 'perm:role:view',
        orderNum: 1,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00',
        children: [
          {
            id: 911,
            parentId: 91,
            name: '新增角色',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'perm:role:add',
            orderNum: 1,
            isShow: 1,
            keepAlive: 0,
            createTime: '2024-01-01 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 912,
            parentId: 91,
            name: '分配权限',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'perm:role:assign',
            orderNum: 2,
            isShow: 1,
            keepAlive: 0,
            createTime: '2024-01-01 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 913,
            parentId: 91,
            name: '删除角色',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'perm:role:delete',
            orderNum: 3,
            isShow: 1,
            keepAlive: 0,
            createTime: '2024-01-01 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          }
        ]
      },
      {
        id: 92,
        parentId: 9,
        name: '菜单管理',
        type: 1,
        icon: 'Menu',
        router: '/permission/menu',
        viewPath: '/permission/menu/index.vue',
        perms: 'perm:menu:view',
        orderNum: 2,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      }
    ]
  },
  {
    id: 10,
    parentId: null,
    name: '系统配置',
    type: 0,
    icon: 'Setting',
    router: '/system',
    perms: '',
    viewPath: '',
    orderNum: 10,
    isShow: 1,
    keepAlive: 0,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00',
    children: [
      {
        id: 101,
        parentId: 10,
        name: '数据字典',
        type: 1,
        icon: 'Collection',
        router: '/system/dictionary',
        viewPath: '/system/dictionary/index.vue',
        perms: 'system:dict:view',
        orderNum: 1,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      },
      {
        id: 102,
        parentId: 10,
        name: '操作日志',
        type: 1,
        icon: 'Document',
        router: '/system/log',
        viewPath: '/system/log/index.vue',
        perms: 'system:log:view',
        orderNum: 2,
        isShow: 0,
        keepAlive: 0,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      }
    ]
  }
]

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
      (role) => role.name.toLowerCase().includes(kw) || role.label.toLowerCase().includes(kw)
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

/** 新增角色 */
export function addRoleMock(data) {
  const id = nextRoleId++
  const createTime = new Date().toLocaleString('zh-CN')
  const newRole = {
    id,
    code: nextBizCode('role', id, createTime),
    name: data.name || '',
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
    entityName: newRole.name,
    action: 'create',
    summary: `新增角色「${newRole.name}」`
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
    updateTime: new Date().toLocaleString('zh-CN')
  }
  return true
}

/** 更新角色 */
export function updateRoleMock(id, data) {
  const index = mockRoles.findIndex((role) => role.id === id)
  if (index === -1) return false
  const before = { ...mockRoles[index] }
  applyRoleUpdate(id, data)
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('role', id, mockRoles[index].name, before, data)
  return true
}

/** 删除角色 */
export function deleteRoleMock(id) {
  const index = mockRoles.findIndex((role) => role.id === id)
  if (index === -1) throw new Error('角色不存在')
  const removed = mockRoles[index]
  mockRoles.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'role',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除角色「${removed.name}」`
  })
  return true
}

/** 批量删除角色 */
export function batchDeleteRolesMock(ids = []) {
  ids.forEach((id) => {
    const index = mockRoles.findIndex((role) => role.id === id)
    if (index !== -1) mockRoles.splice(index, 1)
  })
  return true
}

/** 更新角色状态 */
export function updateRoleStatusMock(id, status) {
  const ok = applyRoleUpdate(id, { status })
  if (ok) {
    const role = mockRoles.find((r) => r.id === id)
    // 记录状态变更操作日志
    recordAudit({
      entityType: 'role',
      entityId: id,
      entityName: role ? role.name : '',
      action: 'status',
      summary: `角色「${role ? role.name : ''}」状态变更为${status === 1 ? '启用' : '禁用'}`
    })
  }
  return ok
}

/** 获取角色的菜单权限 ID 列表 */
export function getRoleMenusMock(id) {
  const role = mockRoles.find((role) => role.id === id)
  return role ? role.menuIds || [] : []
}

/** 设置角色的菜单权限 */
export function setRoleMenusMock(roleId, menuIds) {
  const ok = applyRoleUpdate(roleId, { menuIds })
  if (ok) {
    const role = mockRoles.find((r) => r.id === roleId)
    // 记录权限分配操作日志
    recordAudit({
      entityType: 'role',
      entityId: roleId,
      entityName: role ? role.name : '',
      action: 'assign',
      summary: `角色「${role ? role.name : ''}」分配菜单权限（共 ${Array.isArray(menuIds) ? menuIds.length : 0} 项）`
    })
  }
  return ok
}

// ==================== 菜单 Mock 函数 ====================

mockMenus.push(
  ...Array.from({ length: 8 }, (_, index) => ({
    ...mockMenus[index % mockMenus.length],
    id: index + 2000,
    parentId: null,
    name: `${['经营报表', '区域看板', '资信预警', '合同风险'][index % 4]}${index + 1}`,
    type: 1,
    router: `/demo/menu-${index + 1}`,
    perms: `demo:menu:${index + 1}:view`,
    viewPath: `/demo/menu-${index + 1}/index.vue`,
    orderNum: index + 20,
    isShow: index % 4 === 3 ? 0 : 1,
    keepAlive: index % 2,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00',
    children: []
  }))
)

let nextMenuId = 2008

/** 在菜单树中按 id 查找节点及其所在数组 */
function findMenuNode(list, id) {
  for (const menu of list) {
    if (menu.id === id) return { node: menu, siblings: list }
    if (menu.children) {
      const found = findMenuNode(menu.children, id)
      if (found) return found
    }
  }
  return null
}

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
    parentId: data.parentId ?? null,
    name: data.name || '',
    type: data.type ?? 1,
    icon: data.icon || '',
    router: data.router || '',
    viewPath: data.viewPath || '',
    perms: data.perms || '',
    orderNum: data.orderNum || 1,
    isShow: data.isShow ?? 1,
    keepAlive: data.keepAlive ?? 0,
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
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
    summary: `新增菜单「${menu.name}」`
  })
}

/** 更新菜单 */
export function updateMenuMock(id, data) {
  const found = findMenuNode(mockMenus, id)
  if (!found) return false
  const before = { ...found.node }
  Object.assign(found.node, data, { updateTime: new Date().toLocaleString('zh-CN') })
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('menu', id, found.node.name, before, data)
  return true
}

/** 删除菜单 */
export function deleteMenuMock(id) {
  const found = findMenuNode(mockMenus, id)
  if (!found) throw new Error('菜单不存在')
  const removedName = found.node.name
  const idx = found.siblings.findIndex((m) => m.id === id)
  found.siblings.splice(idx, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'menu',
    entityId: id,
    entityName: removedName,
    action: 'delete',
    summary: `删除菜单「${removedName}」`
  })
  return true
}

/** 更新菜单显示状态 */
export function updateMenuStatusMock(id, isShow) {
  const found = findMenuNode(mockMenus, id)
  if (!found) return false
  found.node.isShow = isShow
  found.node.updateTime = new Date().toLocaleString('zh-CN')
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'menu',
    entityId: id,
    entityName: found.node.name,
    action: 'status',
    summary: `菜单「${found.node.name}」显示状态变更为${isShow === 1 ? '显示' : '隐藏'}`
  })
  return true
}
