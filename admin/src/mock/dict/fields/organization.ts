// @ts-nocheck
import { loc } from '../placementCatalog'

/**
 * 组织管理模块字段定义：部门/职位/用户三实体的 dictCode→dictName→fieldType 映射。
 * 供「字段编排页」画布展示字段名，及导出配置驱动按 dictCode 取列表头文案。
 * id 段：部门 900-906，职位 910-912，用户 920-927。
 */
export const organizationFields = [
  // ===== 组织管理 / 部门管理 / 部门信息 =====
  {
    id: 900,
    dictCode: 'departmentName',
    dataKey: 'name',
    dictName: '部门名称',
    ...loc('organization', 'org_department', 'dept_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 901,
    dictCode: 'departmentCode',
    dataKey: 'code',
    dictName: '部门代码',
    ...loc('organization', 'org_department', 'dept_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 902,
    dictCode: 'type',
    dictName: '类型',
    ...loc('organization', 'org_department', 'dept_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 903,
    dictCode: 'leader',
    dictName: '负责人',
    ...loc('organization', 'org_department', 'dept_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 904,
    dictCode: 'departmentPhone',
    dataKey: 'phone',
    dictName: '联系电话',
    ...loc('organization', 'org_department', 'dept_basic'),
    fieldType: 'phone',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 905,
    dictCode: 'orderNum',
    dictName: '排序',
    ...loc('organization', 'org_department', 'dept_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 906,
    dictCode: 'departmentStatus',
    dataKey: 'status',
    dictName: '状态',
    ...loc('organization', 'org_department', 'dept_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 组织管理 / 职位管理 / 职位信息 =====
  {
    id: 910,
    dictCode: 'positionName',
    dataKey: 'name',
    dictName: '岗位名称',
    ...loc('organization', 'org_position', 'position_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 911,
    dictCode: 'positionDescription',
    dataKey: 'description',
    dictName: '岗位描述',
    ...loc('organization', 'org_position', 'position_basic'),
    fieldType: 'textarea',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 912,
    dictCode: 'orderNum',
    dictName: '排序',
    ...loc('organization', 'org_position', 'position_basic'),
    fieldType: 'number',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  // ===== 组织管理 / 用户管理 / 用户信息 =====
  {
    id: 920,
    dictCode: 'userName',
    dataKey: 'name',
    dictName: '姓名',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 921,
    dictCode: 'username',
    dictName: '账号',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'text',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 922,
    dictCode: 'userDept',
    dataKey: 'department',
    dictName: '所属部门',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'department',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 923,
    dictCode: 'position',
    dictName: '岗位',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 924,
    dictCode: 'userRoles',
    dictName: '角色',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'multiSelect',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 925,
    dictCode: 'userMobile',
    dataKey: 'phone',
    dictName: '手机号',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'phone',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 926,
    dictCode: 'email',
    dictName: '邮箱',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'email',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 927,
    dictCode: 'userStatus',
    dataKey: 'status',
    dictName: '状态',
    ...loc('organization', 'org_user', 'user_basic'),
    fieldType: 'select',
    status: 1,
    createTime: '2024-01-05 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]
