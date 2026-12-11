/**
 * 让 tsx 在 Node 里加载 mock 模块链时，把静态资源（图片/字体/样式）当作空模块。
 * 原因：mock → utils/http → store → @/config 会引入 .png，Node 原生不认识该扩展名。
 * 用法：tsx --import ./scripts/asset-stub.mjs scripts/verify-mock-coverage.ts
 */
import { registerHooks } from 'node:module'

// Vite 的 define 注入项：Node 里没有，补一个占位值（与 probe 配置一致）
globalThis.__APP_VERSION__ = 'probe'

// Node 没有浏览器存储：补一个内存实现，让 store / i18n 模块在加载期不报错
function createMemoryStorage() {
  const data = new Map()
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: (index) => Array.from(data.keys())[index] ?? null,
    get length() {
      return data.size
    }
  }
}
globalThis.localStorage ??= createMemoryStorage()
globalThis.sessionStorage ??= createMemoryStorage()

// 浏览器全局桩：与 probe/entry.ts 的 installBrowserShim 口径一致，
// vue-router 的 createWebHistory 在模块求值期就解构 window.history / window.location
globalThis.window ??= globalThis
for (const name of ['addEventListener', 'removeEventListener']) {
  if (typeof globalThis[name] !== 'function') globalThis[name] = () => {}
}
if (typeof globalThis.dispatchEvent !== 'function') globalThis.dispatchEvent = () => true
globalThis.document ??= {
  createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
  documentElement: { style: {}, classList: { add() {}, remove() {} } },
  head: { appendChild() {} },
  body: { appendChild() {} },
  addEventListener() {},
  removeEventListener() {},
  querySelector: () => null
}
globalThis.location ??= {
  href: 'http://localhost/',
  protocol: 'http:',
  host: 'localhost',
  hostname: 'localhost',
  origin: 'http://localhost',
  pathname: '/',
  search: '',
  hash: ''
}
globalThis.history ??= {
  state: {},
  length: 1,
  scrollRestoration: 'auto',
  pushState() {},
  replaceState() {},
  go() {},
  back() {},
  forward() {}
}
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} })
// navigator 在 Node 24 是只读 getter，只能 defineProperty 覆盖
if (!globalThis.navigator?.userAgent) {
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'probe', language: 'zh-CN' },
      configurable: true
    })
  } catch {
    /* 已存在且不可配置时直接沿用 */
  }
}

const ASSET_RE = /\.(png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|css|scss|less)(\?.*)?$/i

registerHooks({
  load(url, context, nextLoad) {
    if (ASSET_RE.test(url)) {
      return { format: 'module', source: 'export default ""', shortCircuit: true }
    }
    const result = nextLoad(url, context)
    // Vite 专有的 import.meta.glob / import.meta.env 在 Node 里不存在：
    // 在源码层替换成空对象，让路由等模块在加载期不报错（校验脚本只用 mock 数据，不依赖它们）
    if (/\.(ts|tsx|vue|js|mjs)(\?.*)?$/.test(url) && result.source != null) {
      const text =
        typeof result.source === 'string'
          ? result.source
          : Buffer.from(result.source).toString('utf8')
      if (text.includes('import.meta.glob') || text.includes('import.meta.env')) {
        const patched = text
          .replace(/import\.meta\.glob\s*(<[^>]*>)?\s*\([^)]*\)/g, '({})')
          .replace(/import\.meta\.env/g, '({})')
        return { ...result, source: patched }
      }
    }
    return result
  }
})
