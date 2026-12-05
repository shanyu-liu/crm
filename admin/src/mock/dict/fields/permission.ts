// @ts-nocheck
import { loc } from '../placementCatalog'

/**
 * 权限管理模块字段定义：菜单/角色两实体的 dictCode→dictName→fieldType 映射。
 * 供「字段编排页」画布展示字段名，及导出配置驱动按 dictCode 取列表头文案。
 * id 段：菜单 930-939，角色 950-953。
 */
export const permissionFields = [
  // ===== 权限管理 / 菜单管理 / 菜单信息 =====
  {
    id: 930,
    dictCode: 'menuParentId',
    dataKey: 'parentId',
    dictName: '上级菜单ID',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 931,
    dictCode: 'menuName',
    dataKey: 'name',
    dictName: '菜单名称',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 932,
    dictCode: 'type',
    dictName: '类型',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 933,
    dictCode: 'icon',
    dictName: '图标',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 934,
    dictCode: 'router',
    dictName: '路由路径',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 935,
    dictCode: 'viewPath',
    dictName: '组件路径',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 936,
    dictCode: 'perms',
    dictName: '权限标识',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 937,
    dictCode: 'orderNum',
    dictName: '排序',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 938,
    dictCode: 'isShow',
    dictName: '显示',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 939,
    dictCode: 'keepAlive',
    dictName: '缓存',
    ...loc('permission', 'perm_menu', 'menu_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 权限管理 / 角色管理 / 角色信息 =====
  {
    id: 950,
    dictCode: 'roleName',
    dictName: '角色名称',
    ...loc('permission', 'perm_role', 'role_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 951,
    dictCode: 'label',
    dictName: '角色标识',
    ...loc('permission', 'perm_role', 'role_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 952,
    dictCode: 'roleRemark',
    dataKey: 'remark',
    dictName: '备注',
    ...loc('permission', 'perm_role', 'role_basic'),
    fieldType: 'textarea',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 953,
    dictCode: 'roleStatus',
    dataKey: 'status',
    dictName: '状态',
    ...loc('permission', 'perm_role', 'role_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
