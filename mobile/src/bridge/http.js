/**
 * 移动端统一请求分发
 * 开启 mock 时用 admin 注册表的 matchMock 就地处理，返回结构与 admin http 层一致：{ code, message, data }。
 * 未命中 mock 的接口走 axios 真实网络。错误统一 Toast 提示，showErrorMessage:false 可关闭。
 */
import axios from 'axios'
import { Toast } from 'antd-mobile'
import { matchMock } from '@admin/utils/http/mockRegistry'
import { clampPageParams } from '@admin/utils/http/pagination'

/** 是否启用 admin mock（默认启用，显式设为 false 才关闭） */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

const TOKEN_KEY = 'crm_mobile_token'

/** 读取本地登录令牌 */
export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''

/** 写入或清除本地登录令牌 */
export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

const axiosInstance = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/', timeout: 15000 })

axiosInstance.interceptors.request.use((config) => {
  const token = getToken()
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`
  return config
})

/**
 * mock 返回值深拷贝：mock 常直接返回种子对象引用，页面改动会写穿种子
 * @param {any} data mock 返回值
 */
function cloneMockResponse(data) {
  if (data === null || typeof data !== 'object') return data
  try {
    return structuredClone(data)
  } catch {
    return data
  }
}

/** 统一错误提示 */
function showError(message, config) {
  if (config.showErrorMessage === false || redirectingToLogin) return
  Toast.show({ content: message || '操作失败', icon: 'fail' })
}

const UNAUTHORIZED = 401
// 已触发跳登录：并发请求的 401 不再重复提示、重复跳转（整页跳转后模块重新加载，标记自然复位）
let redirectingToLogin = false

/** 是否为登录失效（业务码或 HTTP 状态 401），与 admin http 层判定一致 */
function isUnauthorized(e, body) {
  return body?.code === UNAUTHORIZED || e?.response?.status === UNAUTHORIZED
}

/**
 * 登录失效：清本地令牌、登录人缓存和会话筛选，整页跳回登录页
 * 已在登录页（如登录接口本身返回 401）时只清令牌，不跳转
 */
function handleUnauthorized(message, config) {
  if (redirectingToLogin) return
  showError(message || '登录已失效，请重新登录', config)
  setToken('')
  localStorage.removeItem('crm_mobile_profile')
  Object.keys(sessionStorage)
    .filter((k) => k.startsWith('crm_mobile_'))
    .forEach((k) => sessionStorage.removeItem(k))
  if (window.location.pathname === '/login') return
  redirectingToLogin = true
  window.location.replace('/login')
}

/**
 * 走 mock 注册表处理一次请求
 * @returns {Promise<object>|null} 未命中返回 null
 */
function dispatchMock(config, method) {
  const handler = matchMock(method, config.url || '')
  if (!handler) return null
  try {
    const data = handler({ params: clampPageParams(config.params), data: config.data, url: config.url || '' })
    if (config.showSuccessMessage) Toast.show({ content: '操作成功', icon: 'success' })
    return Promise.resolve({ code: 200, message: '', data: cloneMockResponse(data ?? null) })
  } catch (e) {
    const message = e?.message || '操作失败'
    showError(message, config)
    const err = new Error(message)
    err.code = 500
    return Promise.reject(err)
  }
}

/**
 * 发起请求：POST/PUT 只传 params 时挪到 data，与 admin http 层一致
 * @param {object} config axios 风格配置（url/method/params/data/headers/showErrorMessage/showSuccessMessage）
 * @returns {Promise<{code:number,message:string,data:any}>}
 */
export async function dispatch(config) {
  const method = (config.method || 'GET').toUpperCase()
  const cfg = { ...config, method }
  if (['POST', 'PUT'].includes(method) && cfg.params && !cfg.data) {
    cfg.data = cfg.params
    cfg.params = undefined
  }
  if (USE_MOCK) {
    const mocked = dispatchMock(cfg, method)
    if (mocked) return mocked
  }
  let body
  try {
    const res = await axiosInstance.request(cfg)
    body = res.data || {}
    if (body.code !== undefined && body.code !== 200) {
      // 带上业务码，与 mock 分支一致；调用方据此判断请求层是否已提示
      const err = new Error(body.message || body.msg || '操作失败')
      err.code = body.code
      throw err
    }
    return { code: body.code ?? 200, message: body.message || '', data: body.data }
  } catch (e) {
    const message = e?.response?.data?.message || e?.message || '网络请求失败'
    if (isUnauthorized(e, body)) {
      // 退出登录等终态请求带 skipAuthHandler：401 不跳转、不弹错，交给调用方处理（与 admin 一致）
      // 只取服务端文案；缺省时用 handleUnauthorized 的「登录已失效」，不用兜底文案或 axios 英文报错
      if (!cfg.skipAuthHandler) handleUnauthorized(e?.response?.data?.message || body?.message || body?.msg, cfg)
    } else {
      showError(message, cfg)
    }
    return Promise.reject(e instanceof Error ? e : new Error(message))
  }
}
