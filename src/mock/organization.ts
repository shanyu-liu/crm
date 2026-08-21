// @ts-nocheck
/**
 * 组织管理 Mock 数据（部门 / 用户 / 岗位）
 * 字段与页面消费保持一致：
 * - 用户：name + 嵌套 department/position + userRoles
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 * - 部门树字段：name/type/leader/orderNum/status/children
 * 角色与菜单的 Mock 见 permission.ts
 */

import { mockPositions } from './position'
import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册部门审计字段中文名与状态枚举
registerEntityFields(
  'department',
  {
    name: '部门名称',
    type: '部门类型',
    leader: '负责人',
    phone: '联系电话',
    orderNum: '排序',
    status: '状态'
  },
  { enumMaps: { status: { 0: '禁用', 1: '启用' } } }
)

// 注册用户审计字段中文名与状态枚举
registerEntityFields(
  'user',
  {
    name: '姓名',
    username: '账号',
    phone: '手机号',
    email: '邮箱',
    departmentId: '所属部门',
    positionId: '岗位',
    status: '状态'
  },
  { enumMaps: { status: { 0: '禁用', 1: '启用' } } }
)

// ==================== 部门数据 ====================
const mockDepartments = [
  {
    id: 1,
    name: '总公司',
    parentId: null,
    type: '省公司',
    leader: '张三',
    phone: '13800138001',
    orderNum: 1,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00',
    children: [
      {
        id: 2,
        name: '北京分公司',
        parentId: 1,
        type: '分公司',
        leader: '李四',
        phone: '13800138002',
        orderNum: 1,
        status: 1,
        createTime: '2024-01-02 10:00:00',
        updateTime: '2025-03-01 09:00:00',
        children: [
          {
            id: 21,
            name: '技术部',
            parentId: 2,
            type: '部门',
            leader: '王五',
            phone: '13800138021',
            orderNum: 1,
            status: 1,
            createTime: '2024-01-03 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 22,
            name: '市场部',
            parentId: 2,
            type: '部门',
            leader: '赵六',
            phone: '13800138022',
            orderNum: 2,
            status: 1,
            createTime: '2024-01-03 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 23,
            name: '运维部',
            parentId: 2,
            type: '部门',
            leader: '钱十二',
            phone: '13800138023',
            orderNum: 3,
            status: 0,
            createTime: '2024-02-10 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 24,
            name: '华北区公司',
            parentId: 2,
            type: '区/片公司',
            leader: '冯十三',
            phone: '13800138024',
            orderNum: 4,
            status: 1,
            createTime: '2024-02-10 10:00:00',
            updateTime: '2025-03-01 09:00:00',
            children: [
              {
                id: 241,
                name: '石景山库站',
                parentId: 24,
                type: '库站',
                leader: '陈十四',
                phone: '13800138241',
                orderNum: 1,
                status: 1,
                createTime: '2024-02-11 10:00:00',
                updateTime: '2025-03-01 09:00:00'
              }
            ]
          }
        ]
      },
      {
        id: 3,
        name: '上海分公司',
        parentId: 1,
        type: '分公司',
        leader: '孙七',
        phone: '13800138003',
        orderNum: 2,
        status: 1,
        createTime: '2024-01-02 10:00:00',
        updateTime: '2025-03-01 09:00:00',
        children: [
          {
            id: 31,
            name: '财务部',
            parentId: 3,
            type: '部门',
            leader: '周八',
            phone: '13800138031',
            orderNum: 1,
            status: 1,
            createTime: '2024-01-03 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 32,
            name: '人事部',
            parentId: 3,
            type: '部门',
            leader: '吴九',
            phone: '13800138032',
            orderNum: 2,
            status: 1,
            createTime: '2024-01-03 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 33,
            name: '销售部',
            parentId: 3,
            type: '部门',
            leader: '郑十',
            phone: '13800138033',
            orderNum: 3,
            status: 1,
            createTime: '2024-01-03 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          }
        ]
      },
      {
        id: 4,
        name: '广州分公司',
        parentId: 1,
        type: '分公司',
        leader: '王十一',
        phone: '13800138004',
        orderNum: 3,
        status: 0,
        createTime: '2024-01-02 10:00:00',
        updateTime: '2025-03-01 09:00:00',
        children: [
          {
            id: 41,
            name: '技术支持部',
            parentId: 4,
            type: '部门',
            leader: '褚十五',
            phone: '13800138041',
            orderNum: 1,
            status: 1,
            createTime: '2024-03-05 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          },
          {
            id: 42,
            name: '天河库站',
            parentId: 4,
            type: '库站',
            leader: '卫十六',
            phone: '13800138042',
            orderNum: 2,
            status: 1,
            createTime: '2024-03-05 10:00:00',
            updateTime: '2025-03-01 09:00:00'
          }
        ]
      }
    ]
  }
]

mockDepartments.push(
  ...['华东交付中心', '华南市场中心', '西部项目中心', '中部运营中心'].map((name, index) => ({
    ...mockDepartments[0],
    id: index + 300,
    name,
    parentId: null,
    type: '部门',
    leader: ['周敏', '吴强', '郑洁', '冯磊'][index],
    phone: `13800139${String(index + 300).padStart(3, '0')}`,
    orderNum: index + 20,
    status: index === 3 ? 0 : 1,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00',
    children: []
  }))
)

let nextDepartmentId = 304

// ==================== 用户数据 ====================
// 字段与用户管理页面一致：name/username/phone/email/status/departmentId/positionId
// 嵌套对象：department:{id,name}、position:{id,name}、userRoles:[{role:{id,name}}]
const mockUsers = [
  {
    id: 1,
    username: 'admin',
    name: '管理员',
    phone: '13800138000',
    email: '1144837984@qq.com',
    status: 1,
    departmentId: 1,
    department: { id: 1, name: '总公司' },
    positionId: 1,
    position: { id: 1, name: '总经理' },
    userRoles: [{ role: { id: 1, name: '系统管理员' } }],
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 3,
    username: 'liuzhy002',
    name: '李四',
    phone: '13800138002',
    email: 'lisi@example.com',
    status: 1,
    departmentId: 2,
    department: { id: 2, name: '北京分公司' },
    positionId: 2,
    position: { id: 2, name: '分公司经理' },
    userRoles: [{ role: { id: 3, name: '分公司管理员' } }],
    createTime: '2024-01-02 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 4,
    username: 'wangwu003',
    name: '王五',
    phone: '13800138021',
    email: 'wangwu@example.com',
    status: 1,
    departmentId: 21,
    department: { id: 21, name: '技术部' },
    positionId: 3,
    position: { id: 3, name: '部门经理' },
    userRoles: [{ role: { id: 5, name: '库站管理员' } }],
    createTime: '2024-01-03 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 5,
    username: 'zhaoliu004',
    name: '赵六',
    phone: '13800138022',
    email: 'zhaoliu@example.com',
    status: 1,
    departmentId: 22,
    department: { id: 22, name: '市场部' },
    positionId: 3,
    position: { id: 3, name: '部门经理' },
    userRoles: [{ role: { id: 5, name: '库站管理员' } }],
    createTime: '2024-01-03 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 6,
    username: 'sunqi005',
    name: '孙七',
    phone: '13800138003',
    email: 'sunqi@example.com',
    status: 1,
    departmentId: 3,
    department: { id: 3, name: '上海分公司' },
    positionId: 2,
    position: { id: 2, name: '分公司经理' },
    userRoles: [{ role: { id: 3, name: '分公司管理员' } }],
    createTime: '2024-01-02 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 7,
    username: 'zhouba006',
    name: '周八',
    phone: '13800138031',
    email: 'zhouba@example.com',
    status: 0,
    departmentId: 31,
    department: { id: 31, name: '财务部' },
    positionId: 4,
    position: { id: 4, name: '员工' },
    userRoles: [{ role: { id: 5, name: '库站管理员' } }],
    createTime: '2024-01-03 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 8,
    username: 'wujiu007',
    name: '吴九',
    phone: '13800138032',
    email: 'wujiu@example.com',
    status: 1,
    departmentId: 32,
    department: { id: 32, name: '人事部' },
    positionId: 4,
    position: { id: 4, name: '员工' },
    userRoles: [{ role: { id: 5, name: '库站管理员' } }],
    createTime: '2024-01-03 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 9,
    username: 'qianshier008',
    name: '钱十二',
    phone: '13800138023',
    email: 'qianshier@example.com',
    status: 0,
    departmentId: 23,
    department: { id: 23, name: '运维部' },
    positionId: 9,
    position: { id: 9, name: '技术工程师' },
    userRoles: [{ role: { id: 9, name: '技术支持' } }],
    createTime: '2024-02-10 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 10,
    username: 'fengshisan009',
    name: '冯十三',
    phone: '13800138024',
    email: 'fengshisan@example.com',
    status: 1,
    departmentId: 24,
    department: { id: 24, name: '华北区公司' },
    positionId: 5,
    position: { id: 5, name: '区/片公司经理' },
    userRoles: [{ role: { id: 4, name: '区/片公司管理员' } }],
    createTime: '2024-02-10 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 11,
    username: 'chenshisi010',
    name: '陈十四',
    phone: '13800138241',
    email: 'chenshisi@example.com',
    status: 1,
    departmentId: 241,
    department: { id: 241, name: '石景山库站' },
    positionId: 6,
    position: { id: 6, name: '库站站长' },
    userRoles: [{ role: { id: 5, name: '库站管理员' } }],
    createTime: '2024-02-11 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 12,
    username: 'zhengshi011',
    name: '郑十',
    phone: '13800138033',
    email: 'zhengshi@example.com',
    status: 1,
    departmentId: 33,
    department: { id: 33, name: '销售部' },
    positionId: 7,
    position: { id: 7, name: '销售主管' },
    userRoles: [{ role: { id: 6, name: '销售主管' } }],
    createTime: '2024-03-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 13,
    username: 'chushiwu012',
    name: '褚十五',
    phone: '13800138041',
    email: 'chushiwu@example.com',
    status: 1,
    departmentId: 41,
    department: { id: 41, name: '技术支持部' },
    positionId: 9,
    position: { id: 9, name: '技术工程师' },
    userRoles: [{ role: { id: 9, name: '技术支持' } }],
    createTime: '2024-03-05 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 14,
    username: 'weishiliu013',
    name: '卫十六',
    phone: '13800138042',
    email: 'weishiliu@example.com',
    status: 1,
    departmentId: 42,
    department: { id: 42, name: '天河库站' },
    positionId: 6,
    position: { id: 6, name: '库站站长' },
    userRoles: [{ role: { id: 5, name: '库站管理员' } }],
    createTime: '2024-03-05 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 15,
    username: 'zhaomm014',
    name: '赵敏敏',
    phone: '13800138050',
    email: 'zhaomm@example.com',
    status: 1,
    departmentId: 33,
    department: { id: 33, name: '销售部' },
    positionId: 8,
    position: { id: 8, name: '销售专员' },
    userRoles: [{ role: { id: 7, name: '销售专员' } }],
    createTime: '2024-03-10 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 16,
    username: 'sunll015',
    name: '孙丽丽',
    phone: '13800138051',
    email: 'sunll@example.com',
    status: 1,
    departmentId: 31,
    department: { id: 31, name: '财务部' },
    positionId: 10,
    position: { id: 10, name: '财务专员' },
    userRoles: [{ role: { id: 8, name: '财务专员' } }],
    createTime: '2024-03-12 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 17,
    username: 'zhoutt016',
    name: '周婷婷',
    phone: '13800138052',
    email: 'zhoutt@example.com',
    status: 0,
    departmentId: 31,
    department: { id: 31, name: '财务部' },
    positionId: 10,
    position: { id: 10, name: '财务专员' },
    userRoles: [{ role: { id: 8, name: '财务专员' } }],
    createTime: '2024-03-12 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 18,
    username: 'wuqf017',
    name: '吴强峰',
    phone: '13800138053',
    email: 'wuqf@example.com',
    status: 1,
    departmentId: 22,
    department: { id: 22, name: '市场部' },
    positionId: 7,
    position: { id: 7, name: '销售主管' },
    userRoles: [{ role: { id: 6, name: '销售主管' } }],
    createTime: '2024-03-15 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 19,
    username: 'zhengxy018',
    name: '郑晓阳',
    phone: '13800138054',
    email: 'zhengxy@example.com',
    status: 1,
    departmentId: 22,
    department: { id: 22, name: '市场部' },
    positionId: 8,
    position: { id: 8, name: '销售专员' },
    userRoles: [{ role: { id: 7, name: '销售专员' } }],
    createTime: '2024-03-15 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 20,
    username: 'wangjh019',
    name: '王建华',
    phone: '13800138055',
    email: 'wangjh@example.com',
    status: 1,
    departmentId: 21,
    department: { id: 21, name: '技术部' },
    positionId: 9,
    position: { id: 9, name: '技术工程师' },
    userRoles: [{ role: { id: 11, name: '数据分析员' } }],
    createTime: '2024-03-18 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 21,
    username: 'liym020',
    name: '李亚萌',
    phone: '13800138056',
    email: 'liym@example.com',
    status: 1,
    departmentId: 21,
    department: { id: 21, name: '技术部' },
    positionId: 11,
    position: { id: 11, name: '实习生' },
    userRoles: [{ role: { id: 10, name: '只读访客' } }],
    createTime: '2024-08-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 22,
    username: 'hujb021',
    name: '胡建波',
    phone: '13800138057',
    email: 'hujb@example.com',
    status: 0,
    departmentId: 41,
    department: { id: 41, name: '技术支持部' },
    positionId: 12,
    position: { id: 12, name: '外包顾问' },
    userRoles: [{ role: { id: 10, name: '只读访客' } }],
    createTime: '2024-08-05 10:00:00',
    updateTime: '2025-05-01 09:00:00'
  },
  {
    id: 23,
    username: 'linsq022',
    name: '林思琪',
    phone: '13800138058',
    email: 'linsq@example.com',
    status: 1,
    departmentId: 2,
    department: { id: 2, name: '北京分公司' },
    positionId: 3,
    position: { id: 3, name: '部门经理' },
    userRoles: [{ role: { id: 2, name: '省公司管理员' } }],
    createTime: '2024-04-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 24,
    username: 'gaozy023',
    name: '高振宇',
    phone: '13800138059',
    email: 'gaozy@example.com',
    status: 1,
    departmentId: 24,
    department: { id: 24, name: '华北区公司' },
    positionId: 4,
    position: { id: 4, name: '员工' },
    userRoles: [{ role: { id: 4, name: '区/片公司管理员' } }],
    createTime: '2024-04-05 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  }
]

mockUsers.push(
  ...['周敏', '吴强', '郑洁', '冯磊', '蒋欣'].map((name, index) => ({
    ...mockUsers[index],
    id: index + 200,
    username: `demo_user_${index + 1}`,
    name,
    phone: `13900138${String(index + 200).padStart(3, '0')}`,
    email: `demo.user${index + 1}@crm-demo.example.com`,
    status: index === 4 ? 0 : 1,
    departmentId: index < 4 ? index + 300 : 1,
    department: {
      id: index < 4 ? index + 300 : 1,
      name: index < 4 ? mockDepartments[index + 1].name : '总公司'
    },
    positionId: (index % 4) + 1,
    position: { id: (index % 4) + 1, name: mockPositions[index % 4].name },
    userRoles: [
      {
        role: {
          id: (index % 4) + 2,
          name: ['市场人员', '销售经理', '投标人员', '合同管理员'][index % 4]
        }
      }
    ],
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

let nextUserId = 205

// ==================== 部门 Mock 函数 ====================

/** 递归按名称筛选部门树 */
function filterDepartmentsByName(departments, name) {
  return departments
    .map((dept) => {
      const matched = dept.name.includes(name)
      const children = dept.children ? filterDepartmentsByName(dept.children, name) : []
      if (matched || children.length > 0) {
        return { ...dept, children: children.length > 0 ? children : dept.children }
      }
      return null
    })
    .filter(Boolean)
}

/** 获取部门树 */
export function getDepartmentTreeMock(params = {}) {
  const { name } = params || {}
  if (name) {
    return filterDepartmentsByName(mockDepartments, name)
  }
  return mockDepartments
}

/** 获取部门列表（与树结构一致，页面以树形展示） */
export function getDepartmentListMock(params = {}) {
  return getDepartmentTreeMock(params)
}

/** 新增部门 */
export function addDepartmentMock(data) {
  const newDept = {
    id: nextDepartmentId++,
    name: data.name || '',
    parentId: data.parentId || null,
    type: data.type || '部门',
    leader: data.leader || '',
    phone: data.phone || '',
    orderNum: data.orderNum || 1,
    status: data.status ?? 1,
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  if (data.parentId) {
    const addToParent = (list) => {
      for (const dept of list) {
        if (dept.id === data.parentId) {
          dept.children = dept.children || []
          dept.children.push(newDept)
          return true
        }
        if (dept.children && addToParent(dept.children)) return true
      }
      return false
    }
    addToParent(mockDepartments)
  } else {
    mockDepartments.push(newDept)
  }
  // 记录新增操作日志
  recordAudit({
    entityType: 'department',
    entityId: newDept.id,
    entityName: newDept.name,
    action: 'create',
    summary: `新增部门「${newDept.name}」`
  })
  return newDept
}

/** 更新部门 */
export function updateDepartmentMock(id, data) {
  let before = null
  let name = ''
  const updateInTree = (list) => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        before = { ...list[i] }
        list[i] = { ...list[i], ...data, updateTime: new Date().toLocaleString('zh-CN') }
        name = list[i].name
        return true
      }
      if (list[i].children && updateInTree(list[i].children)) return true
    }
    return false
  }
  const ok = updateInTree(mockDepartments)
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  if (ok && before) recordUpdate('department', id, name, before, data)
  return ok
}

/** 更新部门状态 */
export function updateDepartmentStatusMock(id, status) {
  let name = ''
  const updateInTree = (list) => {
    for (const dept of list) {
      if (dept.id === id) {
        dept.status = status
        dept.updateTime = new Date().toLocaleString('zh-CN')
        name = dept.name
        return true
      }
      if (dept.children && updateInTree(dept.children)) return true
    }
    return false
  }
  const ok = updateInTree(mockDepartments)
  // 记录状态变更操作日志
  if (ok) {
    recordAudit({
      entityType: 'department',
      entityId: id,
      entityName: name,
      action: 'status',
      summary: `部门「${name}」状态变更为${status === 1 ? '启用' : '禁用'}`
    })
  }
  return ok
}

/** 删除部门 */
export function deleteDepartmentMock(id) {
  let removedName = ''
  const deleteFromTree = (list) => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        removedName = list[i].name
        list.splice(i, 1)
        return true
      }
      if (list[i].children && deleteFromTree(list[i].children)) return true
    }
    return false
  }
  if (deleteFromTree(mockDepartments)) {
    // 记录删除操作日志
    recordAudit({
      entityType: 'department',
      entityId: id,
      entityName: removedName,
      action: 'delete',
      summary: `删除部门「${removedName}」`
    })
    return true
  }
  throw new Error('部门不存在')
}

// ==================== 用户 Mock 函数 ====================

/** 获取用户列表（分页） */
export function getUserListMock(params = {}) {
  const {
    keyword,
    departmentId,
    status,
    positionId,
    startTime,
    endTime,
    page = 1,
    pageSize = 10
  } = params || {}
  let filtered = [...mockUsers]

  // 关键词匹配：姓名 / 账号 / 手机号
  if (keyword) {
    filtered = filtered.filter(
      (u) =>
        u.name?.includes(keyword) || u.username?.includes(keyword) || u.phone?.includes(keyword)
    )
  }
  if (departmentId !== undefined && departmentId !== null && departmentId !== '') {
    const deptId = typeof departmentId === 'string' ? parseInt(departmentId) : departmentId
    filtered = filtered.filter((u) => u.departmentId === deptId)
  }
  if (status !== undefined && status !== null && status !== '') {
    const statusValue = typeof status === 'string' ? parseInt(status) : status
    filtered = filtered.filter((u) => u.status === statusValue)
  }
  if (positionId !== undefined && positionId !== null && positionId !== '') {
    const posId = typeof positionId === 'string' ? parseInt(positionId) : positionId
    filtered = filtered.filter((u) => u.positionId === posId)
  }
  if (startTime) {
    filtered = filtered.filter((u) => u.createTime >= startTime)
  }
  if (endTime) {
    const end = endTime + ' 23:59:59'
    filtered = filtered.filter((u) => u.createTime <= end)
  }

  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + Number(pageSize))
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 获取用户详情 */
export function getUserDetailMock(id) {
  const user = mockUsers.find((u) => u.id === id)
  if (!user) throw new Error('用户不存在')
  return user
}

/**
 * 按用户 ID 取用户姓名（供商机自动分配等场景把人员 ID 映射为展示名）
 * 找不到时返回空串，由调用方兜底
 */
export function getUserNameByIdMock(id) {
  const user = mockUsers.find((u) => u.id === Number(id))
  return user ? user.name : ''
}

/** 新增用户 */
export function addUserMock(data) {
  const dept = findDepartmentById(data.departmentId)
  const pos = mockPositions.find((p) => p.id === data.positionId)
  const newUser = {
    id: nextUserId++,
    username: data.username || '',
    name: data.name || '',
    phone: data.phone || '',
    email: data.email || '',
    status: data.status ?? 1,
    departmentId: data.departmentId,
    department: dept ? { id: dept.id, name: dept.name } : undefined,
    positionId: data.positionId,
    position: pos ? { id: pos.id, name: pos.name } : undefined,
    userRoles: buildUserRoles(data.roleIds),
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  mockUsers.unshift(newUser)
  // 记录新增操作日志
  recordAudit({
    entityType: 'user',
    entityId: newUser.id,
    entityName: newUser.name,
    action: 'create',
    summary: `新增用户「${newUser.name}」`
  })
  return newUser
}

/** 在部门树中按 id 查找部门 */
function findDepartmentById(id) {
  if (id === undefined || id === null) return null
  const find = (list) => {
    for (const dept of list) {
      if (dept.id === id) return dept
      if (dept.children) {
        const found = find(dept.children)
        if (found) return found
      }
    }
    return null
  }
  return find(mockDepartments)
}

/** 根据角色 id 列表构造 userRoles 结构 */
function buildUserRoles(roleIds) {
  if (!Array.isArray(roleIds)) return []
  return roleIds.map((rid) => ({ role: { id: rid, name: `角色${rid}` } }))
}

/** 更新用户 */
export function updateUserMock(id, data) {
  const index = mockUsers.findIndex((u) => u.id === id)
  if (index === -1) return false
  const before = { ...mockUsers[index] }
  const patch = { ...data }
  // 同步嵌套的部门/岗位/角色展示对象
  if (data.departmentId !== undefined) {
    const dept = findDepartmentById(data.departmentId)
    patch.department = dept ? { id: dept.id, name: dept.name } : undefined
  }
  if (data.positionId !== undefined) {
    const pos = mockPositions.find((p) => p.id === data.positionId)
    patch.position = pos ? { id: pos.id, name: pos.name } : undefined
  }
  if (data.roleIds !== undefined) {
    patch.userRoles = buildUserRoles(data.roleIds)
    delete patch.roleIds
  }
  mockUsers[index] = {
    ...mockUsers[index],
    ...patch,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('user', id, mockUsers[index].name, before, data)
  return true
}

/** 删除用户 */
export function deleteUserMock(id) {
  const index = mockUsers.findIndex((u) => u.id === id)
  if (index === -1) throw new Error('用户不存在')
  const removed = mockUsers[index]
  mockUsers.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'user',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除用户「${removed.name}」`
  })
  return true
}

/** 批量删除用户 */
export function batchDeleteUsersMock(ids = []) {
  ids.forEach((id) => {
    const index = mockUsers.findIndex((u) => u.id === id)
    if (index !== -1) mockUsers.splice(index, 1)
  })
  return true
}

/** 更新用户状态 */
export function updateUserStatusMock(id, status) {
  const index = mockUsers.findIndex((u) => u.id === id)
  if (index === -1) return false
  mockUsers[index].status = status
  mockUsers[index].updateTime = new Date().toLocaleString('zh-CN')
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'user',
    entityId: id,
    entityName: mockUsers[index].name,
    action: 'status',
    summary: `用户「${mockUsers[index].name}」状态变更为${status === 1 ? '启用' : '禁用'}`
  })
  return true
}

/** 移动用户到其他部门 */
export function moveUserMock(userId, departmentId) {
  const index = mockUsers.findIndex((u) => u.id === userId)
  if (index === -1) throw new Error('用户不存在')
  const dept = findDepartmentById(departmentId)
  mockUsers[index].departmentId = departmentId
  mockUsers[index].department = dept ? { id: dept.id, name: dept.name } : undefined
  mockUsers[index].updateTime = new Date().toLocaleString('zh-CN')
  // 记录部门调整操作日志
  recordAudit({
    entityType: 'user',
    entityId: userId,
    entityName: mockUsers[index].name,
    action: 'action',
    summary: `用户「${mockUsers[index].name}」调整部门至「${dept ? dept.name : departmentId}」`
  })
  return true
}
