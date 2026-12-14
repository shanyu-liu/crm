import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

const storage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
  clear: () => undefined,
  key: () => null,
  length: 0
}
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
Object.defineProperty(globalThis, 'sessionStorage', { value: storage, configurable: true })
Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true })
Object.assign(globalThis, { addEventListener() {}, removeEventListener() {} })
Object.defineProperty(globalThis, 'location', {
  value: {
    href: 'http://localhost/',
    origin: 'http://localhost',
    pathname: '/',
    search: '',
    hash: ''
  },
  configurable: true
})
Object.defineProperty(globalThis, 'history', {
  value: { state: {}, pushState() {}, replaceState() {}, go() {}, back() {}, forward() {} },
  configurable: true
})
Object.defineProperty(globalThis, 'document', {
  value: {
    createElement: () => ({
      style: {},
      setAttribute() {},
      appendChild() {},
      classList: { add() {} }
    }),
    body: { appendChild() {} },
    documentElement: { style: { setProperty() {} }, classList: { add() {}, remove() {} } },
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => []
  },
  configurable: true
})

test('立项审批已驳回的招投标项目不可作废', async () => {
  const vite = await createServer({
    configFile: false,
    define: { __APP_VERSION__: JSON.stringify('test') },
    plugins: [
      {
        name: 'bidding-project-void-test-assets',
        enforce: 'pre',
        load(id) {
          if (/\.(?:png|jpe?g|svg)$/.test(id)) return `export default ${JSON.stringify(id)}`
        }
      }
    ],
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('../', import.meta.url)),
        '@imgs': fileURLToPath(new URL('../assets/img', import.meta.url))
      }
    },
    server: { middlewareMode: true },
    appType: 'custom'
  })
  try {
    const microtasks: VoidFunction[] = []
    const enqueue = globalThis.queueMicrotask
    globalThis.queueMicrotask = (callback) => {
      microtasks.push(callback)
    }
    try {
      await vite.ssrLoadModule('/src/mock/index.ts')
    } finally {
      globalThis.queueMicrotask = enqueue
    }
    microtasks.forEach((callback) => callback())
    const bidding = await vite.ssrLoadModule('/src/mock/bidding.ts')
    const { setAuditOperator } = await vite.ssrLoadModule('/src/mock/auditLog.ts')
    setAuditOperator('超级管理员', 1)
    const rejectedProjectId = 44
    const before = bidding.getBiddingDetailMock(rejectedProjectId)

    assert.equal(before.approvalStatus, '已驳回')
    assert.throws(() => bidding.voidBiddingMock(rejectedProjectId), /立项审批已驳回的项目不可作废/)

    const after = bidding.getBiddingDetailMock(rejectedProjectId)
    assert.equal(after.voided, before.voided)
    assert.equal(after.approvalStatus, '已驳回')

    assert.equal(bidding.voidBiddingMock(38), true)
    assert.equal(bidding.getBiddingDetailMock(38).voided, true)
    assert.equal(bidding.getBiddingDetailMock(38).approvalStatus, '待提交')
  } finally {
    await vite.close()
  }
})
