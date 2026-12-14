/**
 * 登录状态（Context）
 * 令牌存本地；当前登录人由 admin mock 在登录时记录（setAuditOperator），
 * 这里只缓存展示与判断用的信息：账号、档案编号 id、是否超管、姓名、部门（按钮可见性仍以服务端校验为准）
 */
import { useCallback, useMemo, useState } from 'react'
import { fetchLogin, fetchLogout, fetchCurrentPerson, fetchCurrentUser, logoutQuietly } from '@/api/auth'
import { getToken, setToken } from '@/bridge/http'
import { UserContext } from './userContext'

const PROFILE_KEY = 'crm_mobile_profile'

/** 读取本地缓存的登录人信息 */
function readProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null')
  } catch {
    return null
  }
}

/**
 * 读取本地登录态：令牌与登录人缓存须同时存在，缺一即视为未登录并清掉两者的残留
 * 已知边缘情况（接受现状）：多标签页下，若 A 页登录已写令牌、尚未写登录人缓存时 B 页刷新，
 * 这里会清掉 A 页刚写的令牌，A 页后续请求 401 被踢回登录页；窗口仅为两次取人请求的耗时
 */
function readSession() {
  const token = getToken()
  const profile = readProfile()
  if (token && profile) return { token, profile }
  if (token) setToken('')
  // 残留或损坏的登录人缓存一并清掉，避免 useRecent 等按旧账号读取
  localStorage.removeItem(PROFILE_KEY)
  return { token: '', profile: null }
}

export function UserProvider({ children }) {
  const [initial] = useState(readSession)
  const [token, setTokenState] = useState(initial.token)
  const [profile, setProfile] = useState(initial.profile)

  // 登录：取令牌后再取当前登录人姓名与部门
  const login = useCallback(async (username, password) => {
    const { data } = await fetchLogin({ username, password })
    if (!data?.token) throw new Error('登录失败，未获取到令牌')
    setToken(data.token)
    // 等两个请求都结束再判断：避免一个先失败后，另一个迟到的 401 清掉下一次登录写入的新令牌
    const [personRes, meRes] = await Promise.allSettled([fetchCurrentPerson(), fetchCurrentUser()])
    const failed = [personRes, meRes].find((r) => r.status === 'rejected')
    if (failed) {
      // 取登录人失败：先回滚令牌，再静默通知服务端注销这次登录（显式带令牌头，不依赖本地令牌，不等结果，避免慢网下按钮久转）
      setToken('')
      void logoutQuietly(data.token)
      throw failed.reason
    }
    const person = personRes.value?.data
    const me = meRes.value?.data
    const next = {
      username,
      id: me?.id ?? null,
      isAdmin: !!me?.isAdmin,
      name: person?.applicant || me?.name || username,
      dept: person?.applicantDept || ''
    }
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next))
    setTokenState(data.token)
    setProfile(next)
  }, [])

  // 退出：通知服务端后清本地状态，服务端失败也照样退出
  const logout = useCallback(async () => {
    try {
      await fetchLogout(getToken())
    } catch {
      // 请求层已提示；服务端退出失败不影响本地退出
    } finally {
      setToken('')
      localStorage.removeItem(PROFILE_KEY)
      // 清掉会话内保存的筛选与页签位置，避免下一个登录的账号沿用（如上一个人选的「下属」）
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('crm_mobile_'))
        .forEach((k) => sessionStorage.removeItem(k))
      setTokenState('')
      setProfile(null)
    }
  }, [])

  const value = useMemo(() => ({ token, profile, login, logout }), [token, profile, login, logout])
  return <UserContext.Provider value={value}>{children}</UserContext.Provider>
}
