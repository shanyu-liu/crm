import request from '@/utils/http'

// ==================== 部门管理 ====================

/**
 * 获取部门树
 */
export function getDepartmentTree() {
  return request.get<any[]>({
    url: '/admin/sys/department/tree'
  })
}

/**
 * 获取部门列表（分页）
 */
export function getDepartmentList(params?: {
  keyword?: string
  status?: number
  page?: number
  pageSize?: number
}) {
  return request.get({
    url: '/admin/sys/department/list',
    params
  })
}

/**
 * 新增部门
 */
export function addDepartment(data: {
  name: string
  parentId?: number | null
  type?: string
  leader?: string
  phone?: string
  orderNum?: number
}) {
  return request.post({
    url: '/admin/sys/department/add',
    data
  })
}

/**
 * 更新部门
 */
export function updateDepartment(data: {
  id: number
  name?: string
  parentId?: number | null
  type?: string
  leader?: string
  phone?: string
  orderNum?: number
}) {
  return request.put({
    url: '/admin/sys/department/update',
    data
  })
}

/**
 * 删除部门
 */
export function deleteDepartment(id: number) {
  return request.del({
    url: `/admin/sys/department/delete/${id}`
  })
}

/**
 * 更新部门状态
 */
export function updateDepartmentStatus(id: number, status: number) {
  return request.put({
    url: '/admin/sys/department/update-status',
    data: { id, status }
  })
}

// ==================== 用户管理 ====================

/**
 * 获取用户列表（分页）
 */
export function getUserList(params?: {
  keyword?: string
  status?: number
  departmentId?: number
  /** 岗位 ID */
  positionId?: number
  /** 入职（创建）时间起（含），格式 yyyy-MM-dd */
  startTime?: string
  /** 入职（创建）时间止（含），格式 yyyy-MM-dd */
  endTime?: string
  page?: number
  pageSize?: number
}) {
  return request.get<{
    list: any[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/sys/user/list',
    params
  })
}

/**
 * 获取用户详情
 */
export function getUserDetail(id: number) {
  return request.get({
    url: `/admin/sys/user/detail/${id}`
  })
}

/**
 * 获取当前登录人的人员档案（工号、部门等）
 * GET /admin/sys/user/current-person
 * 由服务端按当前登录人认定档案：登录账号编号与人员档案编号不同源，不能用账号编号查档案。
 * 未关联人员档案时 data 为 null
 */
export function getCurrentPerson() {
  return request.get({
    url: '/admin/sys/user/current-person'
  })
}

/** 当前登录人可见人员选项的返回结构 */
export interface VisibleUserOptionsResult {
  /** 当前登录人是否超级管理员 */
  isSuperAdmin: boolean
  /** 列表中是否有本人以外的人员（即有下属，超管恒为有） */
  hasSubordinate: boolean
  /** 可选人员：超管为全部人员，其余为本人及所有层级下属 */
  list: { id: number; name: string }[]
}

/**
 * 获取当前登录人可见的人员选项（负责人、创建人筛选共用）
 * GET /admin/sys/user/visible-options
 * 由服务端按当前登录人认定范围：超管返回全部人员；非超管返回本人及所有层级下属
 */
export function getVisibleUserOptions() {
  return request.get<VisibleUserOptionsResult>({
    url: '/admin/sys/user/visible-options'
  })
}

/**
 * 新增用户
 */
export function addUser(data: {
  username: string
  password: string
  name?: string
  nickName?: string
  phone?: string
  email?: string
  departmentId?: number
  positionId?: number
  roleIds?: number[]
}) {
  return request.post({
    url: '/admin/sys/user/add',
    data
  })
}

/**
 * 更新用户
 */
export function updateUser(data: {
  id: number
  name?: string
  nickName?: string
  phone?: string
  email?: string
  departmentId?: number
  positionId?: number
  roleIds?: number[]
  remark?: string
}) {
  return request.put({
    url: '/admin/sys/user/update',
    data
  })
}

/**
 * 删除用户
 */
export function deleteUser(id: number) {
  return request.del({
    url: `/admin/sys/user/delete/${id}`
  })
}

/**
 * 批量删除用户
 */
export function batchDeleteUsers(ids: number[]) {
  return request.post({
    url: '/admin/sys/user/batch-delete',
    data: { ids }
  })
}

/**
 * 更新用户状态
 */
export function updateUserStatus(id: number, status: number) {
  return request.put({
    url: '/admin/sys/user/update-status',
    data: { id, status }
  })
}

/**
 * 移动用户到其他部门
 */
export function moveUser(userId: number, departmentId: number) {
  return request.post({
    url: '/admin/sys/user/move',
    data: { userId, departmentId }
  })
}

// ==================== 岗位管理 ====================

/**
 * 获取岗位列表
 */
export function getPositionList(params?: {
  keyword?: string
  status?: number
  /** 创建时间起（含），格式 yyyy-MM-dd */
  startTime?: string
  /** 创建时间止（含），格式 yyyy-MM-dd */
  endTime?: string
  page?: number
  pageSize?: number
}) {
  return request.get<{
    list: any[]
    pagination: { page: number; pageSize: number; total: number }
  }>({
    url: '/admin/sys/position/list',
    params
  })
}

/**
 * 新增岗位
 */
export function addPosition(data: {
  name: string
  description?: string
  orderNum?: number
  status?: number
}) {
  return request.post({
    url: '/admin/sys/position/add',
    data
  })
}

/**
 * 更新岗位
 */
export function updatePosition(data: {
  id: number
  name?: string
  description?: string
  orderNum?: number
  status?: number
}) {
  return request.put({
    url: '/admin/sys/position/update',
    data
  })
}

/**
 * 删除岗位
 */
export function deletePosition(id: number) {
  return request.del({
    url: `/admin/sys/position/delete/${id}`
  })
}
