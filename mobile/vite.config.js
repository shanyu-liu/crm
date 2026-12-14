import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'
import pxtorem from 'postcss-pxtorem'

const MOBILE_SRC = fileURLToPath(new URL('./src', import.meta.url))
const ADMIN_SRC = fileURLToPath(new URL('../admin/src', import.meta.url))
// admin 的 http 封装依赖 Pinia/vue-router/i18n，移动端改用同形状替身
const ADMIN_HTTP_SHIM = path.join(MOBILE_SRC, 'bridge', 'adminHttp.js')

/** 统一为正斜杠，便于前缀比较 */
const norm = (p) => p.split(path.sep).join('/')
const ADMIN_ROOT = norm(ADMIN_SRC) + '/'
const ADMIN_HTTP_DIR = ADMIN_ROOT + 'utils/http'
const ADMIN_ROUTE_MODULES = ADMIN_ROOT + 'router/modules/'

/**
 * 把 `@/` 等前缀换成绝对路径：admin/src 内的文件指回 admin/src，其余指 mobile/src
 * @returns {string|null} 不需要改写时返回 null
 */
function rewriteSpecifier(source, importer) {
  const fromAdmin = !!importer && norm(importer).startsWith(ADMIN_ROOT)
  if (source.startsWith('@admin/')) return path.join(ADMIN_SRC, source.slice(7))
  if (source.startsWith('@/')) return path.join(fromAdmin ? ADMIN_SRC : MOBILE_SRC, source.slice(2))
  if (fromAdmin && source.startsWith('@imgs/')) return path.join(ADMIN_SRC, 'assets', 'img', source.slice(6))
  if (fromAdmin && source.startsWith('.')) return path.resolve(path.dirname(importer), source)
  return null
}

/**
 * 复用 admin mock 的解析桥
 * 1. `@/` 按引用方所在工程解析，`@admin/` 固定指 admin/src
 * 2. 对 admin `utils/http` 封装（index）的引用重定向到移动端替身，mockRegistry/pagination 等纯函数照常使用
 * 3. admin 路由模块只被字段位置目录读菜单标题，去掉其中的 .vue 懒加载，避免牵进 Vue 依赖
 */
function adminBridge() {
  return {
    name: 'crm-admin-bridge',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      const target = rewriteSpecifier(source, importer)
      if (!target) return null
      const resolved = await this.resolve(target, importer, { ...options, skipSelf: true })
      if (!resolved) return null
      const id = norm(resolved.id)
      if (id === ADMIN_HTTP_DIR + '/index.ts') return ADMIN_HTTP_SHIM
      return resolved
    },
    transform(code, id) {
      if (!norm(id).startsWith(ADMIN_ROUTE_MODULES)) return null
      return { code: code.replace(/\(\)\s*=>\s*import\(\s*['"][^'"]+\.vue['"]\s*\)/g, 'null'), map: null }
    }
  }
}

export default defineConfig({
  base: '/',
  plugins: [adminBridge(), react()],
  define: {
    // admin 代码里引用的编译期常量
    __APP_VERSION__: JSON.stringify('mobile')
  },
  resolve: {
    // admin 源码里的三方依赖统一从 mobile 的 node_modules 解析
    dedupe: ['pinyin-pro', 'dayjs', 'axios']
  },
  css: {
    postcss: {
      plugins: [
        // px 转 rem，设计稿 375px，根字体 37.5px
        pxtorem({
          rootValue: 37.5,
          propList: ['*'],
          exclude: /node_modules/
        })
      ]
    }
  },
  server: {
    host: true,
    port: 3100,
    open: true,
    // 只放行移动端自身与 admin/src（复用 mock），不开放仓库其他目录
    fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), ADMIN_SRC] }
  }
})
