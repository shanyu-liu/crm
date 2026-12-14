/**
 * admin 端 `@/utils/http` 的移动端替身
 * admin/src/api/*.ts 与 admin mock 依赖链会 import 这个模块。原实现牵涉 Pinia、vue-router、i18n，
 * 移动端用不了，所以由 vite 插件 adminBridge 重定向到这里。
 * 对外形状保持一致：get/post/put/del/request，返回 { code, message, data }。
 */
import { dispatch } from './http'

/**
 * 以指定方法发起请求
 * @param {string} method HTTP 方法
 * @returns {(config: object) => Promise<{code:number,message:string,data:any}>}
 */
const withMethod = (method) => (config) => dispatch({ ...config, method })

const api = {
  get: withMethod('GET'),
  post: withMethod('POST'),
  put: withMethod('PUT'),
  del: withMethod('DELETE'),
  request: (config) => dispatch(config)
}

export default api
