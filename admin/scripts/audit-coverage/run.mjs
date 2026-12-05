/**
 * 操作日志覆盖率校验入口
 *
 * 两步：① 用 vite 把校验本体（entry.ts）打成 SSR 产物 ② 在 node 里装浏览器全局桩后加载它
 *
 * 为什么要 shim：产物里牵进了 router / store / axios，它们在模块加载期就会读
 * window / localStorage / history 等浏览器全局。桩只需让模块加载通过，本校验不碰界面。
 *
 * 用法：node scripts/audit-coverage/run.mjs
 */
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const DIST = path.join(HERE, 'dist')
const OUT = path.join(DIST, 'check.mjs')

// 每次强制干净构建：残留旧产物会让校验读到上一轮的代码，出现「改坏了却仍通过」
if (existsSync(DIST)) rmSync(DIST, { recursive: true, force: true })

try {
  // Windows 下 npx 是 .cmd 批处理，execFileSync 无 shell 起不来，故统一走 shell
  execFileSync(
    'npx',
    ['vite', 'build', '--config', path.join(HERE, 'vite.config.mts'), '--configLoader', 'runner'],
    {
      cwd: ROOT,
      stdio: ['ignore', 'ignore', 'inherit'],
      shell: true
    }
  )
} catch {
  console.error('\n覆盖率校验：SSR 打包失败，见上方 vite 报错\n')
  process.exit(1)
}

if (!existsSync(OUT)) {
  console.error('\n覆盖率校验：打包产物缺失，可能 vite 静默失败\n')
  process.exit(1)
}

// ---- 浏览器全局桩 ----
const memStorage = () => {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size
    }
  }
}
globalThis.window = globalThis
globalThis.localStorage = memStorage()
globalThis.sessionStorage = memStorage()
globalThis.location = {
  href: 'http://localhost/',
  origin: 'http://localhost',
  pathname: '/',
  search: '',
  hash: ''
}
// vue-router 的 createWebHistory 在模块加载期读 history.state，必须给个对象
globalThis.history = {
  state: {},
  pushState() {},
  replaceState() {},
  go() {},
  back() {},
  forward() {},
  scrollRestoration: 'auto'
}
globalThis.addEventListener = () => {}
globalThis.removeEventListener = () => {}
globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
globalThis.cancelAnimationFrame = () => {}
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' })
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
globalThis.document = {
  createElement: () => ({
    style: {},
    setAttribute() {},
    appendChild() {},
    classList: { add() {} }
  }),
  body: { appendChild() {} },
  documentElement: { style: { setProperty() {} }, classList: { add() {}, remove() {} } },
  addEventListener() {},
  querySelector: () => null,
  querySelectorAll: () => []
}
// navigator 在 node 24 已内置且只读，不能赋值

try {
  await import(new URL(`file://${OUT.replace(/\\/g, '/')}`).href)
} catch (e) {
  console.error('\n覆盖率校验：加载产物失败 —', e?.message || e, '\n')
  process.exit(1)
}
process.exit(process.exitCode ?? 0)
