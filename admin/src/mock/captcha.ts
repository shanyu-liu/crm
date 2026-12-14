/**
 * Mock 图形验证码：签发、校验，以及登录接口的验证码前置校验（3.5.8.6-3）
 * 从 auth.ts 拆出，验证码状态只在本模块内维护
 */
import { recordLoginAudit } from './auditLog'
import { mockLogin } from './auth'

// 已签发、尚未使用的验证码：captchaId → 验证码文本。登录时校验一次即作废
const issuedCaptchas = new Map<string, string>()
// 只保留最近签发的若干张，避免反复刷新验证码时无限增长
const MAX_ISSUED_CAPTCHAS = 50

/**
 * Mock 获取验证码
 * 生成 4 位数字验证码并登记，图片为显示该数字的 SVG
 * @returns 验证码 ID 与图片数据
 */
export function mockGetCaptcha() {
  const captchaId = `mock_captcha_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const code = String(Math.floor(1000 + Math.random() * 9000))
  issuedCaptchas.set(captchaId, code)
  if (issuedCaptchas.size > MAX_ISSUED_CAPTCHAS) {
    issuedCaptchas.delete(issuedCaptchas.keys().next().value as string)
  }

  const svg =
    '<svg width="120" height="40" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="120" height="40" fill="#f5f5f5"/>' +
    '<text x="50%" y="50%" font-family="Arial" font-size="20" fill="#666" ' +
    `text-anchor="middle" dominant-baseline="middle">${code}</text></svg>`
  return {
    captchaId,
    captchaImage: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  }
}

/** 比对验证码是否与签发时一致（不作废）；只接受字符串输入，数组等不会被转换后放行 */
function captchaMatches(captchaId?: string, code?: unknown) {
  const expected = captchaId ? issuedCaptchas.get(captchaId) : undefined
  return !!expected && typeof code === 'string' && code.trim() === expected
}

/**
 * Mock 校验验证码：比对通过不作废（登录时还要再校验一次）；
 * 比对失败立即作废，防止把校验接口当判定口枚举出正确值再去登录
 * @param captchaId 验证码 ID
 * @param captchaCode 用户输入的验证码
 * @returns 校验结果
 */
export function mockVerifyCaptcha(captchaId?: string, captchaCode?: unknown) {
  const valid = captchaMatches(captchaId, captchaCode)
  if (!valid && captchaId) issuedCaptchas.delete(captchaId)
  return { valid }
}

/**
 * Mock 登录入口：请求带验证码时先校验验证码，再走账号密码校验
 * 登录页按需求不设验证码（用户 2026-12-10 确认），未带验证码时直接按账号密码登录；
 * 验证码校验只保留在接口侧，供带验证码的调用方使用（3.5.8.6-3）
 * @param data 登录请求体
 * @returns 登录响应数据
 */
export function mockLoginWithCaptcha(data: any) {
  const username = data?.username
  const captcha = data?.captcha
  if (captcha != null && String(captcha).trim() !== '') {
    const matched = captchaMatches(data?.captchaId, captcha)
    // 一次性：无论对错都作废，防止同一张图反复试
    if (data?.captchaId) issuedCaptchas.delete(data.captchaId)
    if (!matched) {
      recordLoginAudit(username, false, '验证码错误')
      throw new Error('验证码错误')
    }
  }
  return mockLogin(username, data?.password)
}
