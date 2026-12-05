// 客户详情关联招投标 Tab 探针打包配置
// 与 vite.probe.config.ts 完全同构，只换 input / 产物名：
// 共用一份配置会互相覆盖 dist/probe.mjs，两个探针没法各自留一份产物对照。
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { fileURLToPath } from 'url'

function resolvePath(p: string) {
  return path.resolve(__dirname, '..', p)
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify('probe')
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../src', import.meta.url)),
      '@views': resolvePath('src/views'),
      '@imgs': resolvePath('src/assets/img'),
      '@icons': resolvePath('src/assets/icons'),
      '@utils': resolvePath('src/utils'),
      '@stores': resolvePath('src/store'),
      '@plugins': resolvePath('src/plugins'),
      '@styles': resolvePath('src/assets/styles')
    }
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `
          @use "@styles/el-light.scss" as *;
          @use "@styles/variables.scss" as *;
          @use "@styles/mixin.scss" as *;
        `
      }
    }
  },
  plugins: [vue()],
  build: {
    ssr: true,
    // 产物落在 probe/dist 之下（.gitignore 忽略 dist 目录）
    outDir: path.resolve(__dirname, 'dist/customer-bidding-tab'),
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'customer-bidding-tab.probe.ts'),
      output: { entryFileNames: 'probe.mjs', format: 'es' }
    }
  }
})
