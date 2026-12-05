// 路由页面懒加载探针：逐个执行各路由模块里 children 的 component()，
// 报告哪些页面模块在加载（求值）阶段抛错。浏览器里这类错误会让导航被中止，表现为「点菜单不跳转」，
// 而 vue-tsc / eslint 一律零报错（@ts-nocheck 模块的缺失导出、模块顶层运行时异常、循环依赖 TDZ）。
import { installBrowserShim } from './entry'

async function main() {
  installBrowserShim()
  // file-saver 模块顶层探测 'download' in HTMLAnchorElement.prototype，node 里缺这个全局
  const g = globalThis as any
  if (!g.HTMLAnchorElement) g.HTMLAnchorElement = class {}
  await import('@/mock/index')
  const { routeModules } = await import('@/router/modules')
  let ok = 0
  let bad = 0
  for (const mod of routeModules as any[]) {
    for (const child of [mod, ...(mod.children || [])]) {
      if (typeof child.component !== 'function') continue
      const label = `${mod.path}/${child === mod ? '' : child.path}`
      try {
        await child.component()
        ok++
      } catch (e: any) {
        bad++
        const head = String(e?.stack || e)
          .split('\n')
          .slice(0, 4)
          .join('\n    ')
        process.stdout.write(`BAD ${label}\n    ${head}\n`)
      }
    }
  }
  process.stdout.write(`ok=${ok} bad=${bad}\n`)
  // 有页面加载失败，或一个都没加载到（路由模块为空、无函数型 component，属于空跑），都按失败退出
  if (bad > 0 || ok === 0) process.exitCode = 1
}

main().catch((e) => {
  process.stderr.write(`探针异常：${String(e?.stack || e)}\n`)
  process.exitCode = 2
})
