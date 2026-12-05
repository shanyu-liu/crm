/**
 * 覆盖率校验专用的 SSR 打包配置
 *
 * 为什么要走 vite 而不是直接 tsx 跑：mock 链路经 @/api/* → utils/http → store → router，
 * 末端用到 import.meta.glob、路径别名、静态资源 import、define 常量等 vite 专有语义。
 * 在 node 里逐个打桩既脆弱又永远打不全，交给 vite 编译一次即全部就位。
 *
 * 由 run.mjs 调用，不参与应用构建。
 */
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const p = (rel: string) => path.resolve(ROOT, rel)

export default defineConfig({
  plugins: [vue()],
  // 与主配置的别名保持一致，任一新增须同步
  resolve: {
    alias: {
      '@': p('src'),
      '@views': p('src/views'),
      '@imgs': p('src/assets/img'),
      '@icons': p('src/assets/icons'),
      '@utils': p('src/utils'),
      '@stores': p('src/store'),
      '@plugins': p('src/plugins'),
      '@styles': p('src/assets/styles')
    }
  },
  // 与主配置的 define 保持一致：编译期常量缺失会在模块加载期抛 ReferenceError
  define: {
    __APP_VERSION__: JSON.stringify('0.0.0-audit-check')
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `
          @use "@styles/el-light.scss" as *;
          @use "@styles/variables.scss" as *;
          @use "@styles/mixin.scss" as *;
        `,
        silenceDeprecations: ['legacy-js-api', 'import', 'global-builtin']
      }
    }
  },
  build: {
    ssr: p('scripts/audit-coverage/entry.ts'),
    outDir: p('scripts/audit-coverage/dist'),
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      output: { entryFileNames: 'check.mjs', format: 'es' }
    }
  },
  logLevel: 'warn'
})
