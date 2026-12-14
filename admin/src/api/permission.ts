import request from '@/utils/http'

/**
 * 获取角色列表（分页）
 */
export function getRoleList(params?: {
  /** 角色编号（JS-年月-流水-校验位，模糊匹配） */
  code?: string
  keyword?: string
  status?: number | string
  /** 创建时间范围起（YYYY-MM-DD，含当日） */
  startTime?: string
  /** 创建时间范围止（YYYY-MM-DD，含当日全天） */
  endTime?: string
  page?: number
  pageSize?: number
}) {
  return request.get<{
    list: any[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/sys/role/list',
    params
  })
}

/**
 * 获取角色详情
 */
export function getRoleDetail(id: number) {
  return request.get({
    url: `/admin/sys/role/detail/${id}`
  })
}

/**
 * 新增角色
 */
export function addRole(data: {
  roleName: string
  label?: string
  remark?: string
  status?: number
}) {
  return request.post({
    url: '/admin/sys/role/add',
    data
  })
}

/**
 * 更新角色
 */
export function updateRole(data: {
  id: number
  roleName?: string
  label?: string
  remark?: string
  status?: number
}) {
  return request.put({
    url: '/admin/sys/role/update',
    data
  })
}

/**
 * 删除角色
 */
export function deleteRole(id: number) {
  return request.del({
    url: `/admin/sys/role/delete/${id}`
  })
}

/**
 * 批量删除角色
 */
export function batchDeleteRoles(ids: number[]) {
  return request.post({
    url: '/admin/sys/role/batch-delete',
    data: { ids }
  })
}

/**
 * 更新角色状态
 */
export function updateRoleStatus(id: number, status: number) {
  return request.put({
    url: '/admin/sys/role/update-status',
    data: { id, status }
  })
}

/**
 * 获取角色菜单权限
 */
export function getRoleMenus(id: number) {
  return request.get<number[]>({
    url: `/admin/sys/role/getMenus/${id}`
  })
}

/**
 * 设置角色菜单权限；失败不自动弹窗，由调用方（角色分配权限抽屉）按步骤统一提示
 */
export function setRoleMenus(roleId: number, menuIds: number[]) {
  return request.post({
    url: '/admin/sys/role/setMenus',
    data: { roleId, menuIds },
    showErrorMessage: false
  })
}

/**
 * 角色字段权限条目：某角色对某位置（菜单 / 子页面 / 子模块）内某字段的可见、可编辑。
 * 只记录受限字段，未出现的字段默认可见可编辑；不可见必不可编辑
 */
export interface RoleFieldPerm {
  menu: string
  subPage: string
  subModule: string
  /** 字段编码；业务记录里的数据键按 fieldKey 映射 */
  dictCode: string
  /** 1 可见 / 0 不可见 */
  visible: 0 | 1
  /** 1 可编辑 / 0 只读 */
  editable: 0 | 1
}

/**
 * 获取角色字段权限（仅返回受限条目）
 * GET /admin/sys/role/getFieldPerms/:id
 * @param id 角色 id
 */
export function getRoleFieldPerms(id: number) {
  return request.get<RoleFieldPerm[]>({
    url: `/admin/sys/role/getFieldPerms/${id}`
  })
}

/**
 * 整体覆盖设置角色字段权限；可见且可编辑的条目等同默认值，可不传。
 * 失败不自动弹窗，由调用方（角色分配权限抽屉）按步骤统一提示
 * POST /admin/sys/role/setFieldPerms
 * @param roleId 角色 id
 * @param perms 字段权限条目
 */
export function setRoleFieldPerms(roleId: number, perms: RoleFieldPerm[]) {
  return request.post({
    url: '/admin/sys/role/setFieldPerms',
    data: { roleId, perms },
    showErrorMessage: false
  })
}

/**
 * 获取菜单树
 */
export function getMenuTree() {
  return request.get<any[]>({
    url: '/admin/sys/menu/tree'
  })
}

/**
 * 获取菜单列表（分页）
 */
export function getMenuList(params?: {
  keyword?: string
  type?: number
  parentId?: number
  page?: number
  pageSize?: number
}) {
  return request.get({
    url: '/admin/sys/menu/list',
    params
  })
}

/**
 * 新增菜单
 */
export function addMenu(data: {
  parentId?: number
  name: string
  router?: string
  perms?: string
  type: number
  icon?: string
  orderNum?: number
  viewPath?: string
  keepAlive?: number
  isShow?: number
}) {
  return request.post({
    url: '/admin/sys/menu/add',
    data
  })
}

/**
 * 更新菜单
 */
export function updateMenu(data: {
  id: number
  parentId?: number
  name?: string
  router?: string
  perms?: string
  type?: number
  icon?: string
  orderNum?: number
  viewPath?: string
  keepAlive?: number
  isShow?: number
}) {
  return request.put({
    url: '/admin/sys/menu/update',
    data
  })
}

/**
 * 删除菜单
 */
export function deleteMenu(id: number) {
  return request.del({
    url: `/admin/sys/menu/delete/${id}`
  })
}

/**
 * 更新菜单状态（显示/隐藏）
 */
export function updateMenuStatus(id: number, isShow: number) {
  return request.put({
    url: '/admin/sys/menu/update-status',
    data: { id, status: isShow }
  })
}
