import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'

test('商机分配列表注册 GET mock 路由并返回分页数据', async () => {
  const vite = await createServer({
    configFile: false,
    define: { __APP_VERSION__: JSON.stringify('test') },
    plugins: [
      {
        name: 'data-only-http',
        enforce: 'pre',
        resolveId(id) {
          if (/^(?:@|.*\/src)\/utils\/http(?:\/index(?:\.ts)?)?$/.test(id.replaceAll('\\', '/')))
            return '\0test-http'
        },
        load(id) {
          if (id === '\0test-http' || /\/utils\/http\/index\.ts$/.test(id))
            return 'export default {}'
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

    const { matchMock } = await vite.ssrLoadModule('/src/utils/http/mockRegistry.ts')
    const handler = matchMock('GET', '/admin/crm/opportunity-assign/pending')
    assert.ok(handler, '商机分配列表 GET mock 路由已注册')
    const result = handler({
      url: '/admin/crm/opportunity-assign/pending',
      params: { page: 1, pageSize: 20 }
    })
    assert.ok(Array.isArray(result.list))
    assert.ok(result.pagination)
  } finally {
    await vite.close()
  }
})
