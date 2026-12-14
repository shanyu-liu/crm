// @ts-nocheck
/**
 * 组织管理 Mock 数据（部门 / 用户 / 岗位）
 * 字段与页面消费保持一致：
 * - 用户：name + 嵌套 department/position + userRoles
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 * - 部门树字段：name/type/leader/orderNum/status/children
 * 角色与菜单的 Mock 见 permission.ts
 */

import { mockPositions, registerPositionUsageCounter } from './position'
import { getRoleNameByIdMock, registerRoleUsageCounter } from './permission'
import { recordAudit, recordUpdate, getAuditOperator } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { stampBizCode, nextBizCode } from './bizCode'
// 登录账号：auth.ts 只 import auditLog 与 accountStatus，此处引用不成环（仅在函数体内读取）
import { MOCK_USERS } from './auth'
// 账号停用查询从无依赖的 accountStatus 直接引入，不经 auth 转手，任何求值顺序下都不会落入 TDZ
import { registerAccountActiveResolver } from './accountStatus'
import { notifyUserDeactivated } from './userLifecycle'
import { nowDateTime } from '@/utils/dataprocess/format'

// 注册部门审计字段中文名与状态枚举
registerEntityFields(
  'department',
  {
    name: '部门名称',
    // 只登记名称侧，由 deptAuditShape 从 parentId 反查后传入。parentId 无枚举映射，
    // 登记了只会在日志里显示「上级部门: 3 → 5」的裸数字
    parentName: '上级部门',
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
    // 部门/岗位/角色一律登记「可读名称」侧，由 userAuditShape 从嵌套对象拍平后传入。
    // 刻意不登记 departmentId/positionId：它们没有枚举映射，登记了会让日志显示
    // 「所属部门: 3 → 5」的裸数字；且与名称侧同名标签并存时，一份快照会出现两行「所属部门」。
    departmentName: '所属部门',
    positionName: '岗位',
    roleNames: '角色',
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

// 业务编号补齐（BM-年月-流水-校验位）：部门树须先拍平，stampBizCode 只遍历一维数组，
// 直接传 mockDepartments 只会给顶层「总公司」打上编号，子部门全部为空
stampBizCode(flattenDepartments(mockDepartments), 'department')

let nextDepartmentId = 304

// ==================== 用户数据 ====================
// 字段与用户管理页面一致：name/username/phone/email/status/departmentId/positionId
// 嵌套对象：department:{id,name}、position:{id,name}、userRoles:[{role:{id,name}}]
const mockUsers = [
  {
    id: 1,
    username: 'admin',
    // 姓名与登录态 nickname 保持一致：auth.ts 及各业务种子里 id=1 一律显示「超级管理员」，
    // 档案侧原写「管理员」是唯一孤例，会让按 ownerId 反查出的工号与界面显示的姓名分属两条口径
    name: '超级管理员',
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
    department: (() => {
      const id = index < 4 ? index + 300 : 1
      const department = mockDepartments.find((item) => item.id === id)
      return { id, name: department?.name || '' }
    })(),
    positionId: (index % 4) + 1,
    position: { id: (index % 4) + 1, name: mockPositions[index % 4].name },
    userRoles: [
      {
        role: {
          id: [7, 6, 9, 8, 10][index],
          name: getRoleNameByIdMock([7, 6, 9, 8, 10][index])
        }
      }
    ],
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

// 业务种子里被大量引用为负责人/创建人/审批人但档案缺失的业务人员。
// 缺档案的后果是按 ownerId 反查工号恒为空（合同 14 条、招投标 12 条负责人工号列永久空白），
// 且这些姓名在审批流/费用/材料等模块共出现 240 余处，删姓名不可行，只能补档案。
mockUsers.push(
  ...[
    // dept/pos/role 三段的 id 与名称成对写在一起，便于核对；角色按岗位归口而非统一挂管理员，
    // 这批人在种子里的实际职责就是负责人/审批人
    { name: '张伟', dept: [22, '市场部'], pos: [7, '销售主管'], role: [6, '销售主管'] },
    { name: '王建国', dept: [21, '技术部'], pos: [3, '部门经理'], role: [9, '技术支持'] },
    { name: '李娜', dept: [33, '销售部'], pos: [7, '销售主管'], role: [6, '销售主管'] },
    { name: '李慧敏', dept: [31, '财务部'], pos: [3, '部门经理'], role: [8, '财务专员'] },
    { name: '王强', dept: [23, '运维部'], pos: [4, '员工'], role: [9, '技术支持'] },
    { name: '陈晨', dept: [41, '技术支持部'], pos: [4, '员工'], role: [9, '技术支持'] },
    // 判重审批/转化审批演示商机及其跟进、审批流里的负责人，原先缺档案导致 ID 与姓名错配
    { name: '陈杰', dept: [33, '销售部'], pos: [7, '销售主管'], role: [6, '销售主管'] },
    { name: '赵丽华', dept: [22, '市场部'], pos: [4, '员工'], role: [6, '销售主管'] },
    { name: '孙国庆', dept: [33, '销售部'], pos: [4, '员工'], role: [6, '销售主管'] }
  ].map((item, index) => ({
    id: index + 205,
    username: `staff_${String(index + 205)}`,
    name: item.name,
    phone: `13900139${String(index + 205).padStart(3, '0')}`,
    email: `staff${index + 205}@crm-demo.example.com`,
    status: 1,
    departmentId: item.dept[0],
    department: { id: item.dept[0], name: item.dept[1] },
    positionId: item.pos[0],
    position: { id: item.pos[0], name: item.pos[1] },
    userRoles: [{ role: { id: item.role[0], name: item.role[1] } }],
    createTime: '2024-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }))
)

/**
 * 演示登录账号绑定的人员档案（编号 214-220），auth.ts 账号的 personId 指向这里。
 * 账号编号与档案编号不同源，currentUser() 只认「编号 + 同名档案」，不建档案账号就提交不了审批。
 * 姓名与账号昵称一致；部门按角色挑，且所在部门链上有在职负责人，「本人+下属」数据范围才成立。
 * 编号须与 auth.ts 的 personId 一一对应，改动两边同步
 */
mockUsers.push(
  ...[
    // [档案编号, 账号, 姓名, 部门编号, 岗位编号, 角色编号]；名称一律按编号从部门/岗位/角色档案反查，不手写
    [214, 'user', '普通用户', 21, 4, 9], // 技术部，上级王五
    [215, 'market', '市场专员', 22, 8, 7], // 市场部，上级赵六
    [216, 'sales', '销售经理', 33, 7, 6], // 销售部，上级郑十
    [217, 'bidding', '投标专员', 22, 4, 22], // 部门树无招投标部，挂市场部，上级赵六
    [218, 'contract', '合同管理员', 2, 4, 21], // 部门树无法务合同部，挂北京分公司，上级李四
    [219, 'finance', '财务专员', 31, 10, 8], // 财务部，上级周八
    [220, 'auditor', '业务审核员', 32, 4, 11] // 无运营管理部（中部运营中心已停用），挂人事部，上级吴九
  ].map(([id, key, name, deptId, posId, roleId]) => ({
    id,
    username: `demo_${key}`,
    name,
    phone: `13900140${String(id).padStart(3, '0')}`,
    email: `${key}@crm-demo.example.com`,
    status: 1,
    departmentId: deptId,
    department: {
      id: deptId,
      name: flattenDepartments(mockDepartments).find((d) => d.id === deptId)?.name || ''
    },
    positionId: posId,
    position: { id: posId, name: mockPositions.find((p) => p.id === posId)?.name || '' },
    userRoles: [{ role: { id: roleId, name: getRoleNameByIdMock(roleId) } }],
    createTime: '2024-03-01 09:00:00',
    updateTime: '2025-03-01 09:00:00'
  }))
)

// 业务编号补齐（工号 GH-年月-流水-校验位）
stampBizCode(mockUsers, 'user')

// 登录时按绑定档案判断账号是否停用（3.5.8.6-3）：绑定的档案已被删除时按停用处理，不再放行
registerAccountActiveResolver((personId) => {
  const person = mockUsers.find((u) => u.id === Number(personId))
  return !!person && Number(person.status) === 1
})

// 演示种子申请单只记了申请人姓名：按初始档案（此刻姓名唯一）定格「姓名 → 人员 ID」，
// 运行时再建同名用户也不会把历史申请单归到新人名下或因重名变成无法判定
const SEED_PERSON_ID_BY_NAME = (() => {
  const map = new Map()
  const dup = new Set()
  mockUsers.forEach((u) => {
    if (!u.name) return
    if (map.has(u.name)) dup.add(u.name)
    else map.set(u.name, u.id)
  })
  dup.forEach((n) => map.delete(n))
  return map
})()

// 接在演示账号档案（214-220）之后
let nextUserId = 221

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

/**
 * 部门记录转审计快照形状：把 parentId 反查成上级部门名称。
 * 顶层部门（parentId 为 null）落「顶层」而不是空，否则 snapshotFields 会整行跳过，
 * 看日志的人分不清「是顶层」还是「没记」。
 */
function deptAuditShape(dept) {
  const parent = dept.parentId ? findDepartmentById(dept.parentId) : null
  return {
    ...dept,
    parentId: undefined,
    parentName: parent ? parent.name : '顶层'
  }
}

/** 新增部门 */
export function addDepartmentMock(data) {
  const deptId = nextDepartmentId++
  const createdAt = nowDateTime()
  const newDept = {
    id: deptId,
    // 与种子同源派生，保证新建部门的编号格式与存量一致
    code: nextBizCode('department', deptId, createdAt),
    name: data.name || '',
    parentId: data.parentId || null,
    type: data.type || '部门',
    leader: data.leader || '',
    phone: data.phone || '',
    orderNum: data.orderNum || 1,
    status: data.status ?? 1,
    createTime: createdAt,
    updateTime: createdAt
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
    summary: `新增部门「${newDept.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值。
    // 调用点在节点已挂到父级之后，故 deptAuditShape 能反查到上级名称
    data: deptAuditShape(newDept)
  })
  return newDept
}

/** 更新部门 */
export function updateDepartmentMock(id, data) {
  let before = null
  let name = ''
  let updated = null
  // siblings 记住节点原来挂在哪个数组里，改上级时要先从这里摘掉
  let siblings = null
  const updateInTree = (list) => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        before = { ...list[i] }
        list[i] = { ...list[i], ...data, updateTime: nowDateTime() }
        name = list[i].name
        updated = list[i]
        siblings = list
        return true
      }
      if (list[i].children && updateInTree(list[i].children)) return true
    }
    return false
  }
  const ok = updateInTree(mockDepartments)
  // 「没提交这个字段」与「提交了空值」必须分开判：上级选择器可清空，清空时请求体里
  // parentId 是 undefined 而不是缺键，用 !== undefined 判会把「移到顶层」整个跳过 ——
  // 字段被改成空、树里却还挂在原父下，日志与部门树对不上
  const wantMove = 'parentId' in data
  // 用 || 而非 ?? 收敛：部门 id 从 1 起递增，任何假值（undefined/null/0/''）都只能表示顶层。
  // 若用 ?? 则 0 会漏过归一，落成「字段记 0、树挂在根下」——正是这里要消灭的两种顶层表示并存
  const nextParentId = data.parentId || null
  // 归一要放在搬树判断之外：请求体里的顶层有两种写法（编辑表单回填发 null、清空选择器发
  // undefined），两者归一后相等 → 搬树分支不进，但上方的展开赋值已把原样值写进节点。
  // 若只在分支内归一，「清空一个本已为空的上级」就会给节点留下 undefined，而种子里顶层是 null
  if (ok && wantMove) updated.parentId = nextParentId
  // 改了上级就要真的搬树位置：只改 parentId 字段会让部门树里它还挂在原父下
  if (ok && before && wantMove && nextParentId !== (before.parentId || null)) {
    const target = nextParentId ? findDepartmentById(nextParentId) : null
    // 拒绝把节点挂到自己或自己的子孙下：那样会把这棵子树从树上摘掉且再也找不回来
    const inOwnSubtree =
      nextParentId === id ||
      flattenDepartments(updated.children || []).some((d) => d.id === nextParentId)
    if (inOwnSubtree || (nextParentId && !target)) {
      // 非法上级：回滚字段，不搬树，也不记日志
      const idx = siblings.findIndex((d) => d.id === id)
      if (idx !== -1) siblings[idx] = before
      throw new Error(inOwnSubtree ? '上级部门不能是自身或其下级部门' : '上级部门不存在')
    }
    const idx = siblings.findIndex((d) => d.id === id)
    // siblings 就是刚命中节点的那个数组，定位必然成功；不兜底是因为「摘不掉却照样挂上去」
    // 会让同一节点同时出现在旧父与新父下，比抛错难查得多
    if (idx === -1) throw new Error('部门节点定位失败')
    siblings.splice(idx, 1)
    if (target) {
      target.children = target.children || []
      target.children.push(updated)
    } else {
      mockDepartments.push(updated)
    }
  }
  // 两侧都过 deptAuditShape，不能直接传请求体 data：diffFields 只遍历 after 自身的键，
  // 而请求体里上级部门的键名是 parentId（未登记标签）→ 被跳过，只调整上级时整条日志不产生
  if (ok && before) {
    const after = findDepartmentById(id)
    recordUpdate('department', id, name, deptAuditShape(before), deptAuditShape(after || before))
  }
  return ok
}

/** 更新部门状态 */
export function updateDepartmentStatusMock(id, status) {
  let name = ''
  // 改写前拷贝状态，供日志出「状态：启用 → 禁用」的前后值
  let beforeStatus = null
  const updateInTree = (list) => {
    for (const dept of list) {
      if (dept.id === id) {
        beforeStatus = dept.status
        dept.status = status
        dept.updateTime = nowDateTime()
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
      summary: `部门「${name}」状态变更为${status === 1 ? '启用' : '禁用'}`,
      before: { status: beforeStatus },
      after: { status }
    })
  }
  return ok
}

/** 删除部门 */
export function deleteDepartmentMock(id) {
  let removedName = ''
  // 删除前留一份完整记录，供操作日志留档「删掉的是什么数据」
  let removed = null
  let descendants = []
  const deleteFromTree = (list) => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        removedName = list[i].name
        removed = deptAuditShape(list[i])
        // splice 会带走整棵子树，摘要必须写清波及范围：子部门自己的日志随记录一起消失
        // （基线是从 records() 惰性派生的），只记父节点会让「这些下级部门去哪了」无从追溯
        descendants = flattenDepartments(list[i].children || []).map((d) => d.name)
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
      summary: descendants.length
        ? `删除部门「${removedName}」（含 ${descendants.length} 个下级：${descendants.join('、')}）`
        : `删除部门「${removedName}」`,
      // 删除前数据留档：日志里可见被删掉的是什么数据
      data: removed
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

  // 关键词匹配：姓名 / 账号 / 手机号 / 工号（工号不区分大小写，同名人员可按工号区分）
  if (keyword) {
    const codeKeyword = String(keyword).toUpperCase()
    filtered = filtered.filter(
      (u) =>
        u.name?.includes(keyword) ||
        u.username?.includes(keyword) ||
        u.phone?.includes(keyword) ||
        String(u.code || '')
          .toUpperCase()
          .includes(codeKeyword)
    )
  }
  if (departmentId !== undefined && departmentId !== null && departmentId !== '') {
    const deptId = typeof departmentId === 'string' ? parseInt(departmentId) : departmentId
    // 含下级部门：点组织树上级节点（如总公司）应看到整棵子树的人，而非只看直属
    const root = findDepartmentById(deptId)
    const deptIds = new Set(root ? flattenDepartments([root]).map((d) => d.id) : [deptId])
    filtered = filtered.filter((u) => deptIds.has(u.departmentId))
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
  const list = filtered.slice(start, start + Number(pageSize)).map(withUserRefNames)
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 覆盖审计读取全量用户种子，不受分页、筛选与数据权限影响。 */
export function getUserRowsForMockAudit() {
  return mockUsers.map((user) => ({
    ...user,
    userRoles: (user.userRoles || []).map((entry) => ({ ...entry, role: { ...entry.role } }))
  }))
}

/**
 * 用户的部门/岗位/角色名称读取时按 id 派生：三者都可改名，落在用户记录上的快照会在改名后静默过期。
 * 返回浅拷贝，不写回种子；反查不到（已删）才回落快照
 */
function withUserRefNames(u) {
  const dept = u.departmentId != null ? findDepartmentById(u.departmentId) : null
  const pos = u.positionId != null ? mockPositions.find((p) => p.id === u.positionId) : null
  return {
    ...u,
    department: dept ? { id: dept.id, name: dept.name } : u.department,
    position: pos ? { id: pos.id, name: pos.name } : u.position,
    userRoles: (u.userRoles || []).map((ur) => {
      const name = getRoleNameByIdMock(ur?.role?.id)
      return name ? { ...ur, role: { ...ur.role, name } } : ur
    })
  }
}

/** 获取用户详情 */
export function getUserDetailMock(id) {
  const user = mockUsers.find((u) => u.id === id)
  if (!user) throw new Error('用户不存在')
  return withUserRefNames(user)
}

/** 获取用户当前角色 ID，供业务按钮权限按角色菜单树判定。 */
export function getUserRoleIdsMock(id) {
  const user = mockUsers.find((u) => u.id === Number(id))
  return (user?.userRoles || []).map((entry) => Number(entry?.role?.id)).filter(Number.isFinite)
}

/**
 * 按用户 ID 取用户姓名（供需要实时反查人员展示名的场景使用）
 * 找不到时返回空串，由调用方兜底
 */
export function getUserNameByIdMock(id) {
  const user = mockUsers.find((u) => u.id === Number(id))
  return user ? user.name : ''
}

/** 用户是否存在且启用（status=1）：需要校验有效人员的场景使用 */
export function isUserActiveMock(id) {
  const user = mockUsers.find((u) => u.id === Number(id))
  return !!user && Number(user.status) === 1
}

/**
 * 按用户 ID 取工号（供各模块的负责人/创建人/对接人列配套展示编号）
 * 与 getUserNameByIdMock 空值口径一致返回空串：两者成对渲染，一侧显 '-' 另一侧显空会错位
 */
export function getUserCodeByIdMock(id) {
  const user = mockUsers.find((u) => u.id === Number(id))
  return user ? user.code || '' : ''
}

/**
 * 把业务种子里的「人员 ID / 人员姓名」成对字段按姓名对齐到真实档案 ID
 *
 * 为什么需要：各业务 mock 的种子把 ID 与姓名写成两条独立表达式（如合同/招投标/商机的批量
 * 生成器用 `ownerId: (index % 5) + 1` 配一张固定姓名数组），ID 与姓名压根不对应。这在只显示
 * 姓名的年代看不出来，但一旦按 ID 反查工号，就会出现「姓名是李慧敏、工号是李四的」这种错配。
 *
 * 为什么对齐 ID 而不是改姓名：姓名是界面展示值，且在审批流/费用/材料等模块共被引用 240 余处，
 * 改姓名会牵动大面积演示数据；ID 只是内部外键，没有任何硬编码常量比较依赖它的具体取值。
 *
 * 为什么在模块加载期就地改写种子（而非读取时派生）：列表按 `ownerName` 做 includes 筛选，
 * 若读取时才派生姓名，就会出现「界面显示档案名、筛选比对旧种子名」的静默失效。
 *
 * 重名处理：姓名在档案里不唯一时按姓名反查有歧义，不猜人，保留种子原编号（认人只按编号）。
 *
 * @param {Array} records 业务种子数组（就地改写）
 * @param {Array<[string,string]>} pairs 成对字段名，形如 [['ownerId','ownerName']]
 */
export function alignPersonIdsByName(records, pairs) {
  // 该函数在应用启动即随各业务 mock 顶层执行，传错参会表现为整站白屏而非局部报错，故先早退
  if (!Array.isArray(records) || !Array.isArray(pairs)) return
  // 只认档案里唯一的姓名：重名时不猜人，保留种子原编号（认人只按编号）
  const idByName = new Map()
  const dupNames = new Set()
  mockUsers.forEach((u) => {
    if (!u.name) return
    if (idByName.has(u.name)) dupNames.add(u.name)
    else idByName.set(u.name, u.id)
  })
  dupNames.forEach((n) => idByName.delete(n))
  records.forEach((record) => {
    if (!record) return
    pairs.forEach(([idKey, nameKey]) => {
      const name = record[nameKey]
      // 姓名为空（待分配、系统衍生记录）不动；姓名不在档案里也不动，宁可留空工号也不错指他人
      if (!name) return
      const realId = idByName.get(name)
      if (realId != null) {
        if (record[idKey] !== realId) record[idKey] = realId
      } else if (dupNames.has(name)) {
        // 重名：原编号只在恰好指向一个同名的人时保留，否则置空（不让编号指向不同名的人）
        const owner = mockUsers.find((u) => u.id === Number(record[idKey]))
        if (owner?.name !== name) record[idKey] = null
      }
    })
  })
}

/** 按部门 ID 取部门名称（部门可改名，业务侧读取时据此实时反查），查不到返回空串 */
export function getDepartmentNameByIdMock(id) {
  if (id == null) return ''
  const dept = flattenDepartments(mockDepartments).find((d) => d.id === Number(id))
  return dept ? dept.name || '' : ''
}

/**
 * 按姓名取首个同名用户 ID，查不到返回 null。
 * 重名时会认错人：业务代码一律改用 uniqueUserIdByName（认人只按编号，存量只按唯一姓名回填），
 * 本函数只保留给测试与探针按已知唯一姓名取编号
 */
export function getUserIdByNameMock(name) {
  if (!name) return null
  return mockUsers.find((u) => u.name === name)?.id ?? null
}

/**
 * 按姓名取人员编号，仅当档案里恰好一人叫这个名字时返回；重名或查不到返回 null。
 * 用于给只记了姓名的存量记录补编号：重名时取首个会把单据归到同名的另一个人名下，宁可留空。
 * @param {string} name 人员姓名
 * @returns {number|null} 唯一匹配的人员编号
 */
export function uniqueUserIdByName(name) {
  if (!name) return null
  const hits = mockUsers.filter((u) => u.name === name)
  return hits.length === 1 ? hits[0].id : null
}

/**
 * 给业务记录回填缺失的人员编号（就地改写，模块加载期调用一次）：
 * 只补编号为空且姓名在档案中唯一的记录，已有编号的不动；重名或档案里没有此人的保持 null。
 * 编号由姓名唯一反查得到，(编号, 姓名) 天然指向同一个人。
 * @param {Array} records 业务记录数组
 * @param {Array<[string,string]>} pairs 成对字段名，形如 [['applicantId','applicant']]
 */
export function backfillPersonIdsByUniqueName(records, pairs) {
  // 模块顶层调用，传错参会白屏，先早退
  if (!Array.isArray(records) || !Array.isArray(pairs)) return
  records.forEach((record) => {
    if (!record) return
    pairs.forEach(([idKey, nameKey]) => {
      if (record[idKey] != null) return
      record[idKey] = uniqueUserIdByName(record[nameKey])
    })
  })
}

/**
 * 处理人文本取本人姓名：超管代审记录形如「超级管理员（代 李四）」，实际处理人是括号前的人
 * @param {string} text 处理记录上的处理人文本
 */
export function handlerBaseName(text) {
  if (!text) return ''
  const s = String(text)
  const i = s.indexOf('（代 ')
  return i >= 0 ? s.slice(0, i) : s
}

/**
 * 给只记了处理人姓名的存量审批记录回填处理人编号（就地改写，加载期调用）：
 * 代审文本先取括号前的本人姓名，再走 backfillPersonIdsByUniqueName 的唯一姓名口径，
 * 已有编号的不动，重名或档案里查不到的保持 null
 * @param {Array} records 审批记录（或节点）数组
 * @param {string} idKey 处理人编号字段，默认 handlerId
 * @param {string} nameKey 处理人姓名字段，默认 handler
 * @param {string} fallbackName 姓名字段为空时按此姓名解析（与该来源审批记录展示的兜底处理人一致）
 */
export function backfillHandlerIdsByUniqueName(
  records,
  idKey = 'handlerId',
  nameKey = 'handler',
  fallbackName = ''
) {
  if (!Array.isArray(records)) return
  const KEY = '__handlerBaseName'
  const views = records
    .filter((r) => r && r[idKey] == null)
    .map((r) => ({
      record: r,
      [KEY]: handlerBaseName(r[nameKey] || fallbackName),
      [idKey]: null
    }))
  backfillPersonIdsByUniqueName(views, [[idKey, KEY]])
  views.forEach((v) => {
    v.record[idKey] = v[idKey]
  })
}

/** 按用户 ID 取所属部门 { id, name }（部门名称按部门档案实时反查），查不到返回 null */
export function getUserDepartmentMock(id) {
  const user = mockUsers.find((u) => u.id === Number(id))
  const deptId = user?.department?.id ?? user?.departmentId
  if (deptId == null) return null
  return {
    id: Number(deptId),
    name: getDepartmentNameByIdMock(deptId) || user?.department?.name || ''
  }
}

/**
 * 按部门负责人逐级上溯，取某人员的在职上级（离职口径 = 账号禁用 status=0）
 * 从本人所在部门起找负责人；负责人是本人、已禁用或档案里查不到时，继续找上一级部门，
 * 直到组织树顶层。部门负责人只存姓名，按姓名反查人员 ID（档案姓名唯一，见 alignPersonIdsByName）。
 * @param {number} userId 人员 ID
 * @returns {{ownerId:number, ownerName:string}|null} 找到的在职上级；整条链都没有返回 null
 */
export function resolveActiveSuperiorMock(userId) {
  const user = mockUsers.find((u) => u.id === Number(userId))
  if (!user) return null
  const depts = flattenDepartments(mockDepartments)
  let dept = depts.find((d) => d.id === Number(user.department?.id ?? user.departmentId))
  // visited 防 parentId 成环导致死循环
  const visited = new Set()
  while (dept && !visited.has(dept.id)) {
    visited.add(dept.id)
    // 部门负责人只记了姓名：按唯一姓名认人，重名不猜人
    const leaderId = uniqueUserIdByName(dept.leader)
    if (leaderId != null && leaderId !== user.id && isUserActiveMock(leaderId)) {
      return { ownerId: leaderId, ownerName: getUserNameByIdMock(leaderId) }
    }
    dept = dept.parentId == null ? null : depts.find((d) => d.id === Number(dept.parentId))
  }
  return null
}

/**
 * 按申请人身份取所属部门名称：每个人取自己的部门，同名人员不互相串用
 * - 有 ID：先认人员档案（ID 与姓名都一致），不是档案人员再认登录账号（ID 与昵称都一致）取账号自带部门；
 *   两套 ID 不同源（如登录账号 id=3 是「市场专员」、档案 id=3 是「李四」），必须连姓名一起比对，
 *   ID 撞上别人时宁可留空也不显示他人部门
 * - 无 ID（只记了姓名的演示种子）：按初始档案定格的「姓名 → ID」取，与运行时新增的同名用户无关
 * @returns 部门名称，无法确定时返回空串
 */
export function getPersonDepartmentNameMock(id, name) {
  const hasId = id !== null && id !== undefined && id !== ''
  const personId = hasId ? Number(id) : SEED_PERSON_ID_BY_NAME.get(name)
  const u = personId == null ? null : mockUsers.find((x) => x.id === personId)
  const user = u && (!name || u.name === name) ? u : null
  if (!user && hasId) {
    const account = MOCK_USERS.find(
      (a) => a.userInfo?.id === Number(id) && a.userInfo?.nickname === name
    )
    // 账号部门 id 与部门树也不同源（账号 id=2 是「产品部」、部门树 id=2 是「北京分公司」），只取名称
    return account?.userInfo?.department?.departmentName || ''
  }
  if (!user) return ''
  return getUserDepartmentMock(user.id)?.name || ''
}

/** 按部门 ID 取部门编码（部门树须拍平查找，子部门不在顶层数组里） */
export function getDepartmentCodeByIdMock(id) {
  if (id == null) return ''
  const dept = flattenDepartments(mockDepartments).find((d) => d.id === Number(id))
  return dept ? dept.code || '' : ''
}

/**
 * 人员是否属于某部门（含其全部下级部门）
 * 供客户「协同归属」按部门判定客户经理：选了上级部门，下级部门的人也算
 * @returns 人员或部门查不到时返回 false
 */
export function isUserInDepartmentTreeMock(userId, deptId) {
  if (userId == null || deptId == null) return false
  const root = flattenDepartments(mockDepartments).find((d) => d.id === Number(deptId))
  const userDept = getUserDepartmentMock(userId)
  if (!root || !userDept) return false
  return flattenDepartments([root]).some((d) => d.id === userDept.id)
}

/**
 * 某人员是否为上级的下属：上级是该人员所在部门或其任一上级部门的负责人（本人不算自己的下属）
 * 部门负责人只存姓名，按姓名反查人员编号；用于「本人看自己、上级看下属」的数据范围
 * @param superiorId 上级人员编号
 * @param userId 被查看的人员编号
 */
export function isUserSubordinateMock(superiorId, userId) {
  if (superiorId == null || userId == null || Number(superiorId) === Number(userId)) return false
  const depts = flattenDepartments(mockDepartments)
  const userDept = getUserDepartmentMock(userId)
  let dept = userDept ? depts.find((d) => d.id === userDept.id) : null
  // visited 防 parentId 成环导致死循环
  const visited = new Set()
  while (dept && !visited.has(dept.id)) {
    visited.add(dept.id)
    if (uniqueUserIdByName(dept.leader) === Number(superiorId)) return true
    dept = dept.parentId == null ? null : depts.find((d) => d.id === Number(dept.parentId))
  }
  return false
}

/** 新增用户 */
/**
 * 用户记录转审计快照形状：部门/岗位/角色在记录里是嵌套对象，扁平化成可读名称后再入快照。
 *
 * 必须抹掉 departmentId/positionId：这两个字段名已登记为「所属部门」「岗位」且没有枚举映射，
 * 裸传会让快照显示「所属部门: 3」这类无意义数字；roleNames 也只有在此拼好才会出现在快照里
 * （snapshotFields 只遍历已登记字段，裸记录里的 userRoles 不在登记表内 → 角色整行丢失）。
 */
function userAuditShape(user) {
  return {
    ...user,
    departmentId: undefined,
    positionId: undefined,
    departmentName: user.department ? user.department.name : '',
    positionName: user.position ? user.position.name : '',
    roleNames: (user.userRoles || []).map((r) => r.role.name).join('、')
  }
}

export function addUserMock(data) {
  const dept = findDepartmentById(data.departmentId)
  const pos = mockPositions.find((p) => p.id === data.positionId)
  const userId = nextUserId++
  const createdAt = nowDateTime()
  const newUser = {
    id: userId,
    // 工号与种子同源派生（GH-年月-流水-校验位）
    code: nextBizCode('user', userId, createdAt),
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
    createTime: createdAt,
    updateTime: createdAt
  }
  mockUsers.unshift(newUser)
  // 记录新增操作日志
  recordAudit({
    entityType: 'user',
    entityId: newUser.id,
    entityName: newUser.name,
    action: 'create',
    summary: `新增用户「${newUser.name}」`,
    data: userAuditShape(newUser)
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

/**
 * 根据角色 id 列表构造 userRoles 结构。
 * 名称必须查真表：种子用户的 userRoles 里存的是真名（「系统管理员」等），
 * 这里若拼「角色2」占位，编辑角色后日志会记成「角色: 系统管理员 → 角色2」——右侧是假名。
 * 查不到（角色已删除）或名称为空时才退化成「角色{id}」占位，两种情形在结果上不作区分。
 * 先滤掉空 id，否则占位名会渲染成「角色null」直接进用户日志的「角色」字段。
 */
function buildUserRoles(roleIds) {
  if (!Array.isArray(roleIds)) return []
  return roleIds
    .filter((rid) => rid !== null && rid !== undefined && rid !== '')
    .map((rid) => ({
      role: { id: rid, name: getRoleNameByIdMock(rid) || `角色${rid}` }
    }))
}

/** 更新用户 */
export function updateUserMock(id, data) {
  const index = mockUsers.findIndex((u) => u.id === id)
  if (index === -1) return false
  // 改动前也取实时名：部门/岗位/角色改名后，before 若用种子快照、after 按实时名重建，
  // 用户什么都没改保存也会记一条「所属部门：旧名 → 新名」伪改动
  const before = withUserRefNames(mockUsers[index])
  const wasActive = Number(mockUsers[index].status) === 1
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
    updateTime: nowDateTime()
  }
  // 记录编辑操作日志：两侧都过 userAuditShape，不能直接传请求体 data。
  // diffFields 只遍历 after 自身的键，而请求体里角色的键名是 roleIds（未登记标签）→ 被跳过，
  // 只改角色时 changes 为空、整条日志不产生；部门/岗位同理，登记的是名称侧
  // （departmentName/positionName），请求体给的是 departmentId/positionId。扁平化后两问题一起解决。
  // 未变更的字段两侧归一后相等，diffFields 自行过滤，不会刷成全量。
  recordUpdate(
    'user',
    id,
    mockUsers[index].name,
    userAuditShape(before),
    // 与 before 对称取实时名：部分更新（如只改状态）不重建部门/岗位/角色名，否则会记反向伪改动
    userAuditShape(withUserRefNames(mockUsers[index]))
  )
  // 编辑表单里把状态改成停用，与单独切换状态同样联动
  if (wasActive && Number(mockUsers[index].status) !== 1) notifyUserDeactivated(id, 'disable')
  return true
}

/** 超级管理员 id（与审批中心 SUPER_ADMIN_ID 同值）：多类审批只认它，删掉后无人可审 */
const SUPER_ADMIN_USER_ID = 1

/**
 * 删除用户守卫：超级管理员与当前登录人不可删。
 * 「当前登录人」按姓名在人员档案里反查：getAuditOperatorId 存的是登录账号表（auth.ts MOCK_USERS）
 * 的 userInfo.id，与人员档案 mockUsers 的 id 不同源，直接比 id 会误拒别人、放过自己
 */
function assertUserDeletable(id) {
  if (Number(id) === SUPER_ADMIN_USER_ID) throw new Error('超级管理员不可删除')
  const target = mockUsers.find((u) => u.id === Number(id))
  const operator = getAuditOperator()
  if (target && operator && target.name === operator) throw new Error('不能删除当前登录用户')
}

/** 删除用户 */
export function deleteUserMock(id) {
  const index = mockUsers.findIndex((u) => u.id === id)
  if (index === -1) throw new Error('用户不存在')
  assertUserDeletable(id)
  const removed = mockUsers[index]
  mockUsers.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'user',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除用户「${removed.name}」`,
    // 删除前数据留档：与新增/批量删除共用同一形状函数，保证快照口径一致
    data: userAuditShape(removed)
  })
  notifyUserDeactivated(id, 'delete')
  return true
}

/** 批量删除用户 */
export function batchDeleteUsersMock(ids = []) {
  // 先整体校验：含超管/本人则整批不删
  ids.forEach((id) => assertUserDeletable(id))
  ids.forEach((id) => {
    const index = mockUsers.findIndex((u) => u.id === id)
    if (index === -1) return
    const removed = mockUsers[index]
    mockUsers.splice(index, 1)
    // 逐条记录删除操作日志：批量入口不委托单条函数，故在此就地埋点
    recordAudit({
      entityType: 'user',
      entityId: id,
      entityName: removed.name,
      action: 'delete',
      summary: `批量删除用户「${removed.name}」`,
      // 删除前数据留档：与新增走同一形状函数，否则同一实体两处快照口径不一
      data: userAuditShape(removed)
    })
    notifyUserDeactivated(id, 'delete')
  })
  return true
}

/** 更新用户状态 */
export function updateUserStatusMock(id, status) {
  const index = mockUsers.findIndex((u) => u.id === id)
  if (index === -1) return false
  const beforeStatus = mockUsers[index].status
  mockUsers[index].status = status
  mockUsers[index].updateTime = nowDateTime()
  // 记录状态变更操作日志（带状态前后值）
  recordAudit({
    entityType: 'user',
    entityId: id,
    entityName: mockUsers[index].name,
    action: 'status',
    summary: `用户「${mockUsers[index].name}」状态变更为${status === 1 ? '启用' : '禁用'}`,
    before: { status: beforeStatus },
    after: { status }
  })
  // 启用 → 停用时通知业务模块关闭该人名下的待办
  if (Number(beforeStatus) === 1 && Number(status) !== 1) notifyUserDeactivated(id, 'disable')
  return true
}

/** 移动用户到其他部门 */
export function moveUserMock(userId, departmentId) {
  const index = mockUsers.findIndex((u) => u.id === userId)
  if (index === -1) throw new Error('用户不存在')
  const dept = findDepartmentById(departmentId)
  // 调整前取实时部门名，日志出「所属部门：旧 → 新」
  const beforeDeptName = userAuditShape(withUserRefNames(mockUsers[index])).departmentName
  mockUsers[index].departmentId = departmentId
  mockUsers[index].department = dept ? { id: dept.id, name: dept.name } : undefined
  mockUsers[index].updateTime = nowDateTime()
  // 记录部门调整操作日志
  recordAudit({
    entityType: 'user',
    entityId: userId,
    entityName: mockUsers[index].name,
    action: 'action',
    summary: `用户「${mockUsers[index].name}」调整部门至「${dept ? dept.name : departmentId}」`,
    before: { departmentName: beforeDeptName },
    after: { departmentName: dept ? dept.name : '' }
  })
  return true
}

// ==================== 操作日志基线登记 ====================
/** 把部门树拍平成一维，基线要覆盖每一级部门 */
function flattenDepartments(list) {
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

// 组织架构是系统初始化预置数据，无创建人字段，落「超级管理员」
registerAuditBaseline('department', {
  records: () => flattenDepartments(mockDepartments),
  id: (d) => d.id,
  name: (d) => d.name,
  time: (d) => d.createTime,
  fallbackOperator: '超级管理员',
  summary: (d, name) => `新增部门「${name}」`
})

// 删除角色/岗位守卫：引用计数由本模块注册（对方不能反向 import 本模块）
registerRoleUsageCounter(
  (roleId) =>
    mockUsers.filter((u) =>
      (u.userRoles || []).some((ur) => Number(ur?.role?.id) === Number(roleId))
    ).length
)
registerPositionUsageCounter(
  (positionId) => mockUsers.filter((u) => Number(u.positionId) === Number(positionId)).length
)

registerAuditBaseline('user', {
  records: () => mockUsers,
  id: (u) => u.id,
  name: (u) => u.name,
  time: (u) => u.createTime,
  fallbackOperator: '超级管理员',
  summary: (u, name) => `新增用户「${name}(${u.username})」`
})
