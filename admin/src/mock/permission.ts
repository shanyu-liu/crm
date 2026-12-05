// @ts-nocheck
/**
 * 权限管理 Mock 数据（角色 / 菜单）
 * 字段与页面消费保持一致：
 * - 角色：id/name/label/remark/status/createTime + menuIds（权限分配）
 * - 菜单：type 数字（0目录/1菜单/2按钮）+ perms/orderNum/isShow/router/viewPath/keepAlive
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate, diffFields } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { nowDateTime } from '@/utils/dataprocess/format'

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

// ==================== 角色数据 ====================
const mockRoles = [
  {
    id: 1,
    roleName: '系统管理员',
    label: 'sys_admin',
    remark: '系统技术管理人员，拥有全量数据及系统管理功能权限',
    // 授父必授至少一个子：授权树非 check-strictly，「有父无子」回显不出来，原样保存会丢父节点权限。
    // 系统管理员补齐用户管理(821-823)/角色管理(911-913)按钮
    menuIds: [
      1, 11, 12, 2, 21, 22, 4, 41, 411, 412, 413, 42, 8, 81, 82, 821, 822, 823, 83, 9, 91, 911, 912,
      913, 92
    ],
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-01-07 10:00:00'
  },
  {
    id: 2,
    roleName: '省公司管理员',
    label: 'province_admin',
    remark: '省公司级别的管理人员，可查看全省所有组织的风险数据',
    menuIds: [1, 11, 12, 2, 21, 22],
    status: 1,
    createTime: '2024-01-02 10:00:00',
    updateTime: '2025-01-06 15:30:00'
  },
  {
    id: 3,
    roleName: '分公司管理员',
    label: 'branch_admin',
    remark: '分公司级别的管理人员，可查看本分公司及下属库站的风险数据',
    menuIds: [1, 11, 2, 21],
    status: 1,
    createTime: '2024-01-03 10:00:00',
    updateTime: '2025-01-05 09:20:00'
  },
  {
    id: 4,
    roleName: '区/片公司管理员',
    label: 'district_admin',
    remark: '区/片公司级别的管理人员，可查看本区/片公司及下属库站的风险数据',
    // 授了报表中心(2)须至少授一个子菜单，否则回显丢失（同上）；与分公司管理员同口径补 21
    menuIds: [1, 11, 2, 21],
    status: 0,
    createTime: '2024-01-04 10:00:00',
    updateTime: '2025-01-04 14:10:00'
  },
  {
    id: 5,
    roleName: '库站管理员',
    label: 'station_admin',
    remark: '库站级别的管理人员，可查看和维护本库站的风险数据',
    menuIds: [1, 11],
    status: 1,
    createTime: '2024-01-05 10:00:00',
    updateTime: '2025-01-03 11:45:00'
  },
  {
    id: 6,
    roleName: '销售主管',
    label: 'sales_manager',
    remark: '销售团队负责人，可查看和管理本团队的客户与商机数据',
    menuIds: [1, 11, 12, 2, 21],
    status: 1,
    createTime: '2024-02-01 10:00:00',
    updateTime: '2025-01-08 10:00:00'
  },
  {
    id: 7,
    roleName: '销售专员',
    label: 'sales_staff',
    remark: '一线销售人员，仅可查看和维护本人负责的客户数据',
    menuIds: [1, 11],
    status: 1,
    createTime: '2024-02-01 10:00:00',
    updateTime: '2025-01-08 10:00:00'
  },
  {
    id: 8,
    roleName: '财务专员',
    label: 'finance_staff',
    remark: '财务核算人员，可查看合同金额及开票相关数据',
    menuIds: [1, 11, 2, 22],
    status: 1,
    createTime: '2024-02-05 10:00:00',
    updateTime: '2025-01-09 10:00:00'
  },
  {
    id: 9,
    roleName: '技术支持',
    label: 'tech_support',
    remark: '技术支持人员，可查看设备与巡检统计数据',
    menuIds: [1, 11, 2, 22],
    status: 0,
    createTime: '2024-02-05 10:00:00',
    updateTime: '2025-01-09 10:00:00'
  },
  {
    id: 10,
    roleName: '只读访客',
    label: 'guest_readonly',
    remark: '临时访客账号，仅可查看工作台首页（已停用）',
    menuIds: [1, 11],
    status: 0,
    createTime: '2024-06-01 10:00:00',
    updateTime: '2025-05-01 10:00:00'
  },
  {
    id: 11,
    roleName: '数据分析员',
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
    roleName: name,
    label: `demo_role_${index + 1}`,
    remark: `${name}业务角色权限`,
    menuIds: [1, 11, 2, 21, 22],
    status: index === 3 ? 0 : 1,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 标书材料库和企业资信库是全员可读的公共资料库；操作按钮仍由角色单独配置。
mockRoles.forEach((role) => {
  role.menuIds = [...new Set([...(role.menuIds || []), 4, 41, 42])]
})

// 业务编号补齐（JS-年月-流水-校验位）：须在补种 push 之后执行，否则新 push 的记录拿不到编号
stampBizCode(mockRoles, 'role')

let nextRoleId = 24

// ==================== 菜单数据 ====================
// type：0=目录 1=菜单 2=按钮；isShow：1=显示 0=隐藏
const mockMenus = [
  {
    id: 4,
    parentId: null,
    name: '标书与资信',
    type: 0,
    icon: 'FolderOpened',
    router: '/bidding',
    perms: '',
    viewPath: '',
    orderNum: 4,
    isShow: 1,
    keepAlive: 0,
    createTime: '2026-11-12 09:00:00',
    updateTime: '2026-11-12 09:00:00',
    children: [
      {
        id: 41,
        parentId: 4,
        name: '标书材料库',
        type: 1,
        icon: 'Folder',
        router: '/bidding/material',
        viewPath: '/bidding/material/index.vue',
        perms: 'bidding:material:view',
        orderNum: 1,
        isShow: 1,
        keepAlive: 1,
        createTime: '2026-11-12 09:00:00',
        updateTime: '2026-11-12 09:00:00',
        children: [
          {
            id: 411,
            parentId: 41,
            name: '材料审核',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'bidding:material:audit',
            orderNum: 1,
            isShow: 1,
            keepAlive: 0,
            createTime: '2026-11-12 09:00:00',
            updateTime: '2026-11-12 09:00:00'
          },
          {
            id: 412,
            parentId: 41,
            name: '回收站',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'bidding:material:recycle',
            orderNum: 2,
            isShow: 1,
            keepAlive: 0,
            createTime: '2026-11-12 09:00:00',
            updateTime: '2026-11-12 09:00:00'
          },
          {
            id: 413,
            parentId: 41,
            name: '借阅审批',
            type: 2,
            icon: '',
            router: '',
            viewPath: '',
            perms: 'bidding:credit:borrow-approve',
            orderNum: 3,
            isShow: 1,
            keepAlive: 0,
            createTime: '2026-11-12 09:00:00',
            updateTime: '2026-11-12 09:00:00'
          }
        ]
      },
      {
        id: 42,
        parentId: 4,
        name: '企业资信库',
        type: 1,
        icon: 'Collection',
        router: '/bidding/credit',
        viewPath: '/bidding/credit/index.vue',
        perms: 'bidding:credit:view',
        orderNum: 2,
        isShow: 1,
        keepAlive: 1,
        createTime: '2026-11-12 09:00:00',
        updateTime: '2026-11-12 09:00:00'
      }
    ]
  },
  {
    id: 3,
    parentId: null,
    name: '客户管理',
    type: 0,
    icon: 'User',
    router: '/customer',
    perms: '',
    viewPath: '',
    orderNum: 3,
    isShow: 1,
    keepAlive: 0,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2026-11-10 09:00:00',
    children: [
      {
        id: 31,
        parentId: 3,
        name: '客户档案',
        type: 1,
        icon: 'User',
        router: '/customer/archive',
        viewPath: '/customer/archive/index.vue',
        perms: 'customer:archive:view',
        orderNum: 1,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      },
      {
        id: 32,
        parentId: 3,
        name: '拜访记录',
        type: 1,
        icon: 'Notebook',
        router: '/customer/visit',
        viewPath: '/visit/index.vue',
        perms: 'customer:visit:view',
        orderNum: 2,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      },
      {
        id: 33,
        parentId: 3,
        name: '客户全景',
        type: 1,
        icon: 'DataAnalysis',
        router: '/customer/panorama',
        viewPath: '/customer-panorama/index.vue',
        perms: 'customer:panorama:view',
        orderNum: 3,
        isShow: 1,
        keepAlive: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2025-03-01 09:00:00'
      }
    ]
  },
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
  const id = nextRoleId++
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

/** 更新角色 */
export function updateRoleMock(id, data) {
  const index = mockRoles.findIndex((role) => role.id === id)
  if (index === -1) return false
  const before = { ...mockRoles[index] }
  applyRoleUpdate(id, data)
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

// ==================== 操作日志基线登记 ====================
/** 把菜单树拍平成一维，基线要覆盖每一级菜单 */
function flattenMenus(list) {
  const out = []
  const walk = (nodes) => {
    ;(nodes || []).forEach((n) => {
      out.push(n)
      if (Array.isArray(n.children) && n.children.length) walk(n.children)
    })
  }
  walk(list)
  return out
}

// 角色与菜单是系统初始化预置数据，无创建人字段，落「超级管理员」
registerAuditBaseline('role', {
  records: () => mockRoles,
  id: (r) => r.id,
  name: (r) => r.roleName,
  time: (r) => r.createTime,
  fallbackOperator: '超级管理员',
  summary: (r, name) => `新增角色「${name}」`
})

registerAuditBaseline('menu', {
  records: () => flattenMenus(mockMenus),
  id: (m) => m.id,
  name: (m) => m.name,
  time: (m) => m.createTime,
  fallbackOperator: '超级管理员',
  summary: (m, name) => `新增菜单「${name}」`
})
