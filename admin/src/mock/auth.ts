const avatar1 = new URL('../assets/img/avatar/avatar1.webp', import.meta.url).href
import {
  setAuditOperator,
  clearAuditOperator,
  recordAudit,
  recordLoginAudit,
  getAuditOperator,
  isAuditOperatorSet
} from './auditLog'
import { isAccountActive } from './accountStatus'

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
      }
      // 角色与权限不写死在账号上：/admin/open/person 按绑定档案的角色授权实时计算（permission/session.ts）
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
      }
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
      }
    }
  }))
)

// 人员档案启用状态由 organization.ts 注入到 ./accountStatus，登录时经 isAccountActive 读取。
// 不能在此 import organization：它顶层 import 本模块，反向引用会改变 mock 求值顺序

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

  // 密码校验通过后再判断停用，避免用错误密码探测账号状态（3.5.8.6-3）
  const personActive = user.personId == null || isAccountActive(user.personId)
  if (Number(user.userInfo?.status) === 0 || !personActive) {
    recordLoginAudit(username, false, '账号已停用')
    throw new Error('账号已停用，请联系管理员')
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

// 图形验证码的签发与校验见 ./captcha.ts

/**
 * Mock 退出登录
 * @returns 退出结果（拦截层会包装为 { code: 200, data, message }）
 */
export function mockLogout() {
  // 未登录时（如未登录访问受保护地址被守卫登出）操作人是回落的默认超管，不记登出日志，避免假记录
  if (!isAuditOperatorSet()) {
    // 幂等清理：即便以后有路径改了操作人却没置位，也能兜住
    clearAuditOperator()
    return { success: true }
  }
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
 * Mock 刷新 token
 * @param refreshToken 刷新令牌
 * @returns 新的 token 与有效期
 */
export function mockRefreshToken(refreshToken?: string) {
  const username = refreshToken?.match(/^mock_refresh_token_(\w+)_/)?.[1]
  const user = username ? MOCK_USERS.find((u) => u.username === username) : undefined
  if (!user) {
    throw new Error('刷新令牌无效，请重新登录')
  }
  // 与登录同一口径：账号或绑定档案已停用时不再续期，避免已登录会话绕过停用（3.5.8.6-3）
  const personActive = user.personId == null || isAccountActive(user.personId)
  if (Number(user.userInfo?.status) === 0 || !personActive) {
    throw new Error('账号已停用，请联系管理员')
  }

  return {
    token: `mock_token_${username}_${Date.now()}`,
    expire: 7200
  }
}
