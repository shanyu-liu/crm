/**
 * Mock 路由注册表
 * 集中管理所有 mock 路由，在 request 层统一拦截
 */

export type MockHandler = (ctx: { params?: any; data?: any; url: string }) => any

interface MockRoute {
  method: string
  pattern: string
  handler: MockHandler
}

const routes: MockRoute[] = []
const beforeWriteHandlers: Array<() => void> = []

/** 注册在模拟写操作前运行的业务检查。 */
export function registerMockBeforeWrite(handler: () => void) {
  beforeWriteHandlers.push(handler)
}

// 请求来源标记：批量导入期间置为「批量导入」，mock 操作日志据此在摘要前标注来源。
// 真实后端由请求头承载，mock 在同一进程内用模块级变量代替
let requestSource = ''

/** 设置当前请求来源标记（传空串清除） */
export function setMockRequestSource(source: string) {
  requestSource = source
}

/** 读取当前请求来源标记 */
export function getMockRequestSource(): string {
  return requestSource
}

/**
 * 注册 mock 路由
 */
export function mockRoute(method: string, url: string, handler: MockHandler) {
  routes.push({ method: method.toUpperCase(), pattern: url, handler })
}

/**
 * 匹配 mock 路由，返回 handler 或 null
 */
export function matchMock(method: string, url: string): MockHandler | null {
  const m = method.toUpperCase()
  for (const route of routes) {
    if (route.method !== m) continue
    if (
      route.pattern === url ||
      (route.pattern.includes(':') && matchDynamic(url, route.pattern))
    ) {
      if (m === 'GET' || m === 'HEAD' || !beforeWriteHandlers.length) return route.handler
      return (ctx) => {
        beforeWriteHandlers.forEach((handler) => handler())
        return route.handler(ctx)
      }
    }
  }
  return null
}

function matchDynamic(url: string, pattern: string): boolean {
  const urlParts = url.split('/')
  const patternParts = pattern.split('/')
  if (urlParts.length !== patternParts.length) return false
  return patternParts.every((part, i) => part.startsWith(':') || part === urlParts[i])
}

/**
 * 从 URL 中提取路径参数（最后一段作为 id）
 */
export function extractId(url: string): number {
  const parts = url.split('/')
  return Number(parts[parts.length - 1])
}
