const avatar1 = new URL('../assets/img/avatar/avatar1.webp', import.meta.url).href
import {
  setAuditOperator,
  clearAuditOperator,
  recordAudit,
  recordLoginAudit,
  getAuditOperator
} from './auditLog'

/**
 * Mock 登录数据
 * 用于产品经理前端演示，无需后端 API
 */

// Mock 用户数据
export const MOCK_USERS = [
  {
    username: 'admin',
    password: '123456',
    // 绑定的人员档案编号（organization.ts mockUsers）：超管档案与账号同为 1
    personId: 1,
    userInfo: {
      id: 1,
      createTime: '2024-01-01 10:00:00',
      updateTime: '2025-01-06 10:00:00',
      createBy: null,
      updateBy: null,
      username: 'admin',
      nickname: '超级管理员',
      email: '1144837984@qq.com',
      phone: '13800138000',
      avatar: avatar1,
      status: 1,
      lastLoginTime: '2025-01-06 10:00:00',
      lastLoginIp: '127.0.0.1',
      remark: '系统超级管理员',
      departmentId: 1,
      department: {
        id: 1,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2024-01-01 10:00:00',
        createBy: null,
        updateBy: null,
        departmentName: '总经办',
        departmentCode: 'CEO_OFFICE',
        parentId: null,
        type: 'company',
        companyId: 1,
        status: 1,
        sort: 1,
        managerId: 1,
        managerName: '超级管理员',
        phone: '13800138000',
        email: '1144837984@qq.com'
      },
      roles: [
        {
          id: 1,
          createTime: '2024-01-01 10:00:00',
          updateTime: '2024-01-01 10:00:00',
          createBy: null,
          updateBy: null,
          name: '超级管理员',
          code: 'R_SUPER',
          description: '拥有系统全部权限',
          permissions: null,
          status: 1,
          sort: 1,
          isSystem: 1
        }
      ],
      buttons: ['user:add', 'user:edit', 'user:delete', 'role:add', 'role:edit', 'role:delete']
    }
  },
  {
    username: 'user',
    password: '123456',
    // 绑定的人员档案编号：档案 214「普通用户」（与账号编号 2 不同源）
    personId: 214,
    userInfo: {
      id: 2,
      createTime: '2024-01-01 10:00:00',
      updateTime: '2025-01-06 10:00:00',
      createBy: 1,
      updateBy: null,
      username: 'user',
      nickname: '普通用户',
      email: 'user@example.com',
      phone: '13800138001',
      avatar: avatar1,
      status: 1,
      lastLoginTime: '2025-01-06 10:00:00',
      lastLoginIp: '127.0.0.1',
      remark: '普通用户账号',
      departmentId: 2,
      department: {
        id: 2,
        createTime: '2024-01-01 10:00:00',
        updateTime: '2024-01-01 10:00:00',
        createBy: 1,
        updateBy: null,
        departmentName: '产品部',
        departmentCode: 'PRODUCT',
        parentId: null,
        type: 'department',
        companyId: 1,
        status: 1,
        sort: 2,
        managerId: 2,
        managerName: '普通用户',
        phone: '13800138001',
        email: 'user@example.com'
      },
      roles: [
        {
          id: 3,
          createTime: '2024-01-01 10:00:00',
          updateTime: '2024-01-01 10:00:00',
          createBy: 1,
          updateBy: null,
          name: '普通用户',
          code: 'R_USER',
          description: '拥有系统普通权限',
          permissions: null,
          status: 1,
          sort: 3,
          isSystem: 0
        }
      ],
      buttons: ['user:view']
    }
  }
]

// personId：绑定的人员档案编号（organization.ts 演示账号档案 215-220），昵称须与档案姓名一致
const additionalAccountProfiles = [
  {
    username: 'market',
    personId: 215,
    nickname: '市场专员',
    departmentName: '市场部',
    roleName: '市场人员'
  },
  {
    username: 'sales',
    personId: 216,
    nickname: '销售经理',
    departmentName: '销售部',
    roleName: '销售经理'
  },
  {
    username: 'bidding',
    personId: 217,
    nickname: '投标专员',
    departmentName: '招投标部',
    roleName: '投标人员'
  },
  {
    username: 'contract',
    personId: 218,
    nickname: '合同管理员',
    departmentName: '法务合同部',
    roleName: '合同管理员'
  },
  {
    username: 'finance',
    personId: 219,
    nickname: '财务专员',
    departmentName: '财务部',
    roleName: '财务人员'
  },
  {
    username: 'auditor',
    personId: 220,
    nickname: '业务审核员',
    departmentName: '运营管理部',
    roleName: '审核人员'
  }
]

const mutableMockUsers: unknown[] = MOCK_USERS

mutableMockUsers.push(
  ...additionalAccountProfiles.map((profile, index) => ({
    username: profile.username,
    password: '123456',
    personId: profile.personId,
    userInfo: {
      ...MOCK_USERS[1].userInfo,
      id: index + 3,
      username: profile.username,
      nickname: profile.nickname,
      email: `${profile.username}@crm-demo.example.com`,
      phone: `138001380${String(index + 2).padStart(2, '0')}`,
      remark: `${profile.roleName}演示账号`,
      departmentId: index + 3,
      department: {
        ...MOCK_USERS[1].userInfo.department,
        id: index + 3,
        departmentName: profile.departmentName,
        departmentCode: `DEMO_${profile.username.toUpperCase()}`,
        managerId: index + 3,
        managerName: profile.nickname
      },
      roles: [
        {
          ...MOCK_USERS[1].userInfo.roles[0],
          id: index + 4,
          name: profile.roleName,
          code: `R_${profile.username.toUpperCase()}`,
          description: `${profile.roleName}业务权限`,
          sort: index + 4
        }
      ],
      buttons: ['user:view']
    }
  }))
)

/**
 * Mock 登录函数
 * @param username 用户名
 * @param password 密码
 * @returns 登录响应数据
 */
export function mockLogin(username: string, password: string) {
  const user = MOCK_USERS.find((u) => u.username === username && u.password === password)

  if (!user) {
    recordLoginAudit(username, false, '用户名或密码错误')
    throw new Error('用户名或密码错误')
  }

  const token = `mock_token_${username}_${Date.now()}`
  const refreshToken = `mock_refresh_token_${username}_${Date.now()}`

  // 操作人记绑定的人员档案（姓名 + 档案编号），不能传账号编号：两套编号不同源，
  // currentUser() 要求编号与同名档案对上才认人。昵称即档案姓名（两边种子保持一致，探针 demo-account 守卫）；
  // 不在此处 import organization 反查姓名：organization 顶层 import 本模块，反向引用会改变 mock 求值顺序
  setAuditOperator(user.userInfo?.nickname || username, user.personId ?? null)
  recordLoginAudit(username, true)

  return {
    token,
    refreshToken,
    expire: 7200
  }
}

/**
 * Mock 获取用户信息
 * @param token Token
 * @returns 用户信息
 */
export function mockGetUserInfo(token: string) {
  // 从 token 中提取用户名
  const match = token.match(/mock_token_(\w+)_/)
  if (!match) {
    return null
  }

  const username = match[1]
  const user = MOCK_USERS.find((u) => u.username === username)

  return user ? user.userInfo : null
}

/**
 * Mock 菜单树数据（用于动态路由）
 */
export const MOCK_MENU_TREE = [
  {
    id: 1,
    name: 'Dashboard',
    path: '/dashboard',
    component: 'index',
    meta: {
      title: '仪表盘',
      icon: 'dashboard',
      isHideTab: false
    },
    children: [
      {
        id: 11,
        name: 'DashboardConsole',
        path: '/dashboard/console',
        component: 'dashboard/console/index',
        meta: {
          title: '控制台',
          icon: 'console',
          isHideTab: false
        }
      },
      {
        id: 12,
        name: 'DashboardAnalysis',
        path: '/dashboard/analysis',
        component: 'dashboard/analysis/index',
        meta: {
          title: '分析页',
          icon: 'analysis',
          isHideTab: false
        }
      }
    ]
  },
  {
    id: 2,
    name: 'Prototype',
    path: '/prototype',
    component: 'index',
    meta: {
      title: '原型中心',
      icon: 'prototype',
      isHideTab: false
    },
    children: [
      {
        id: 21,
        name: 'PrototypeList',
        path: '/prototype/list',
        component: 'prototype/list/index',
        meta: {
          title: '原型列表',
          icon: 'list',
          isHideTab: false
        }
      },
      {
        id: 22,
        name: 'PrototypeCategory',
        path: '/prototype/category',
        component: 'prototype/category/index',
        meta: {
          title: '原型分类',
          icon: 'category',
          isHideTab: false
        }
      }
    ]
  },
  {
    id: 3,
    name: 'ChartWorkshop',
    path: '/chart-workshop',
    component: 'index',
    meta: {
      title: '图表工作坊',
      icon: 'chart',
      isHideTab: false
    },
    children: [
      {
        id: 31,
        name: 'UserCharts',
        path: '/chart-workshop/user-charts',
        component: 'chart-workshop/user-charts/index',
        meta: {
          title: '我的图表',
          icon: 'user-chart',
          isHideTab: false
        }
      },
      {
        id: 32,
        name: 'ChartGallery',
        path: '/chart-workshop/gallery',
        component: 'chart-workshop/gallery/index',
        meta: {
          title: '图表画廊',
          icon: 'gallery',
          isHideTab: false
        }
      }
    ]
  },
  {
    id: 4,
    name: 'Template',
    path: '/template',
    component: 'index',
    meta: {
      title: '模板展示',
      icon: 'template',
      isHideTab: false
    },
    children: [
      {
        id: 41,
        name: 'TemplateCards',
        path: '/template/cards',
        component: 'template/cards/index',
        meta: {
          title: '卡片',
          icon: 'card',
          isHideTab: false
        }
      },
      {
        id: 42,
        name: 'TemplateCharts',
        path: '/template/charts',
        component: 'template/charts/index',
        meta: {
          title: '图表',
          icon: 'chart',
          isHideTab: false
        }
      }
    ]
  }
]

/**
 * Mock 获取用户菜单树
 * @returns 菜单树数据
 */
export function mockGetUserMenuTree() {
  return MOCK_MENU_TREE
}

/**
 * Mock 获取验证码
 * @returns 验证码数据
 */
export function mockGetCaptcha() {
  // 生成一个简单的 Mock 验证码 ID
  const captchaId = `mock_captcha_${Date.now()}`

  // 返回一个简单的 Base64 图片（1x1 透明像素）
  // 在 Mock 模式下，验证码不做实际验证
  const captchaImage =
    'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIwIiBoZWlnaHQ9IjQwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxMjAiIGhlaWdodD0iNDAiIGZpbGw9IiNmNWY1ZjUiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjE0IiBmaWxsPSIjOTk5IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkb21pbmFudC1iYXNlbGluZT0ibWlkZGxlIj5Nb2NrIOmqjOivgTwvdGV4dD48L3N2Zz4='

  return {
    captchaId,
    captchaImage
  }
}

/**
 * Mock 退出登录
 * @returns 退出结果（拦截层会包装为 { code: 200, data, message }）
 */
export function mockLogout() {
  // 先记日志再清操作人，否则登出日志会记成默认的超级管理员
  const name = getAuditOperator()
  recordAudit({
    entityType: 'loginSession',
    entityId: 0,
    entityName: name,
    action: 'action',
    summary: `「${name}」退出登录`
  })
  clearAuditOperator()
  return { success: true }
}

/**
 * Mock 获取权限标识列表
 * @returns 当前用户的按钮权限标识数组
 */
export function mockGetPerms() {
  // 演示环境固定返回超级管理员的权限标识
  return MOCK_USERS[0].userInfo.buttons || []
}

/**
 * Mock 刷新 token
 * @param refreshToken 刷新令牌
 * @returns 新的 token 与有效期
 */
export function mockRefreshToken(refreshToken?: string) {
  const username = refreshToken?.match(/^mock_refresh_token_(\w+)_/)?.[1]
  if (!username || !MOCK_USERS.some((user) => user.username === username)) {
    throw new Error('刷新令牌无效，请重新登录')
  }

  return {
    token: `mock_token_${username}_${Date.now()}`,
    expire: 7200
  }
}

/**
 * Mock 校验验证码
 * @returns 校验结果（演示环境恒为通过）
 */
export function mockVerifyCaptcha() {
  return { valid: true }
}
