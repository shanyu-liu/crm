/**
 * 认证相关 API（复用 admin 接口定义，路径与后台一致）
 * - fetchLogin：POST /admin/open/login
 * - fetchLogout：POST /admin/open/logout
 */
import { dispatch } from '@/bridge/http'

export { fetchLogin, fetchLogout } from '@admin/api/auth'

/**
 * 当前登录人姓名与所属部门（按登录人由服务端解析）
 * GET /admin/crm/visit/applicant
 */
export { getVisitApplicant as fetchCurrentPerson } from '@admin/api/visit'

/**
 * 当前登录人档案编号与是否超级管理员（用于「我负责的」筛选与按钮显隐）
 * GET /admin/crm/bidding/material/current-user
 */
export { getMaterialCurrentUser as fetchCurrentUser } from '@admin/api/biddingMaterial'

/**
 * 静默注销：尽力通知服务端注销指定令牌，失败不提示、不跳登录，结果一律忽略
 * 用于登录后取登录人失败的回滚路径，避免注销失败的提示盖掉真正的失败原因
 * POST /admin/open/logout（路径须与 admin/src/api/auth.ts 的 fetchLogout 保持一致；
 * 因 admin fetchLogout 不能透传 showErrorMessage/headers，此处单独发请求）
 * @param {string} token 本次登录拿到的令牌
 * @returns {Promise<void>}
 */
export function logoutQuietly(token) {
  return dispatch({
    url: '/admin/open/logout',
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    skipAuthHandler: true,
    showErrorMessage: false
  }).then(
    () => undefined,
    () => undefined
  )
}
