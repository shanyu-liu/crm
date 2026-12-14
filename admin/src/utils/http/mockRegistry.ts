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

// 接口权限守卫：由 mock 层注册（utils 层不 import mock）。只在 request 层调用 handler 前执行，
// 探针与单测直接 matchMock 调 handler、不经过这里，因此不受登录人权限影响
type MockPermGuard = (method: string, url: string) => void
const permGuards: MockPermGuard[] = []

/**
 * 注册接口权限守卫：无权限时抛错拦截本次请求
 * @param guard 入参为大写请求方法与接口路径
 */
export function registerMockPermGuard(guard: MockPermGuard): void {
  permGuards.push(guard)
}

/**
 * 执行全部接口权限守卫（request 层在调用 mock handler 前调用）
 * @param method 请求方法
 * @param url 接口路径
 */
export function runMockPermGuards(method: string, url: string): void {
  const m = method.toUpperCase()
  permGuards.forEach((guard) => guard(m, url))
}

// 读取前钩子：按精确路径登记（如系统定时检查只挂在待办、线索、商机等相关列表的读取上）
const beforeReadHandlers: Array<{ paths: Set<string>; handler: () => void }> = []

// 读取前处理抛出的错误：读取照常返回，但留痕供探针与排查读取；只保留最近若干条，避免反复读取时无限增长
const beforeReadErrors: Array<{ url: string; message: string }> = []
const MAX_BEFORE_READ_ERRORS = 50

/**
 * 最近读取前处理抛出的错误（副本）
 * @returns 每条含触发的接口路径与错误信息
 */
export function getMockBeforeReadErrors() {
  return beforeReadErrors.map((e) => ({ ...e }))
}

/** 错误转文本：Firefox / Safari 的 stack 只含调用帧、不含报错文案，缺了就把 message 拼在前面 */
function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  const stack = error.stack || ''
  return stack.includes(error.message) ? stack : `${error.message}\n${stack}`.trim()
}

/**
 * 注册在指定 GET 路径读取前运行的处理（原型无定时任务，用于在相关读取时触发系统检查）
 * @param paths 触发的接口路径（精确匹配，不含查询参数）
 * @param handler 无参处理函数
 */
export function registerMockBeforeRead(paths: string[], handler: () => void) {
  beforeReadHandlers.push({ paths: new Set(paths), handler })
}

/** 取命中该读取路径的前置处理 */
function beforeReadFor(url: string) {
  return beforeReadHandlers.filter((item) => item.paths.has(url)).map((item) => item.handler)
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
      if (m === 'GET' || m === 'HEAD') {
        const beforeRead = beforeReadFor(url)
        if (!beforeRead.length) return route.handler
        return (ctx) => {
          beforeRead.forEach((handler) => {
            // 读取前处理只做系统检查，单个处理出错不中断本次读取（写操作的前置检查才有意拦截）；
            // 定时检查的单项错误已记入其 lastErrors，能抛到这里的是处理整体失败，记入 beforeReadErrors 留痕
            try {
              handler()
            } catch (error) {
              beforeReadErrors.push({ url, message: errorText(error) })
              if (beforeReadErrors.length > MAX_BEFORE_READ_ERRORS) beforeReadErrors.shift()
            }
          })
          return route.handler(ctx)
        }
      }
      if (!beforeWriteHandlers.length) return route.handler
      return (ctx) => {
        beforeWriteHandlers.forEach((handler) => handler())
        return route.handler(ctx)
      }
    }
  }
  return null
}

/**
 * 按段匹配动态路径（pattern 中以 : 开头的段匹配任意值）
 * @param url 实际接口路径
 * @param pattern 注册的路径模式
 * @returns 是否匹配
 */
export function matchDynamic(url: string, pattern: string): boolean {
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
