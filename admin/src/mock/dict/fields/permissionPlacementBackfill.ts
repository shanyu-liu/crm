/**
 * 一码一名拆分 · 补定义（permission）：以下位置此前没有本位置定义，只能按编码降级借用别处定义。
 * 现补上本位置定义，属性复制自原借用定义（列表列只复制 fieldType/status），页面渲染与数据键不变。
 * 必须排在聚合表末尾（见 dictionary.ts 注释），不改变任何既有位置的降级命中。
 */
import { loc } from '../placementCatalog'
import { backfillDef as bf } from './placementBackfillDef'

const permRoleRoleList = loc('permission', 'perm_role', 'role_list')
const permMenuMenuList = loc('permission', 'perm_menu', 'menu_list')

export const permissionPlacementBackfillFields = [
  bf(84352, permRoleRoleList, 'roleCode', '角色编号', 'input', { dataKey: 'code' }),
  bf(84353, permRoleRoleList, 'roleName', '角色名称', 'text'),
  bf(84354, permRoleRoleList, 'label', '角色标识', 'text'),
  bf(84355, permRoleRoleList, 'roleRemark', '备注', 'textarea', { dataKey: 'remark' }),
  bf(84356, permRoleRoleList, 'createTime', '创建时间', 'datetime'),
  bf(84357, permRoleRoleList, 'updateTime', '更新时间', 'datetime'),
  bf(84358, permMenuMenuList, 'menuName', '菜单名称', 'text', { dataKey: 'name' }),
  bf(84359, permMenuMenuList, 'type', '类型', 'text'),
  bf(84360, permMenuMenuList, 'icon', '图标', 'text'),
  bf(84361, permMenuMenuList, 'perms', '权限标识', 'text'),
  bf(84362, permMenuMenuList, 'orderNum', '排序', 'number'),
  bf(84363, permMenuMenuList, 'createTime', '创建时间', 'datetime'),
  bf(84364, permMenuMenuList, 'updateTime', '更新时间', 'datetime'),
  bf(84365, permMenuMenuList, 'isShow', '显示', 'select')
]
