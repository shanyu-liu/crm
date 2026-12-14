// G6 组疑似缺陷修复探针打包配置
// 与 vite.visit-scope.config.ts 完全同构，只换 input / 产物目录：共用会互相覆盖产物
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
    // 数组形式用正则精确匹配；导出配置牵进 file-saver（CommonJS，SSR 下具名导入失败），换成探针桩
    alias: [
      { find: /^file-saver$/, replacement: path.resolve(__dirname, 'stubs/file-saver.ts') },
      { find: '@', replacement: fileURLToPath(new URL('../src', import.meta.url)) },
      { find: '@views', replacement: resolvePath('src/views') },
      { find: '@imgs', replacement: resolvePath('src/assets/img') },
      { find: '@icons', replacement: resolvePath('src/assets/icons') },
      { find: '@utils', replacement: resolvePath('src/utils') },
      { find: '@stores', replacement: resolvePath('src/store') },
      { find: '@plugins', replacement: resolvePath('src/plugins') },
      { find: '@styles', replacement: resolvePath('src/assets/styles') }
    ]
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
    outDir: path.resolve(__dirname, 'dist/g6-defects'),
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'g6-defects.probe.ts'),
      output: { entryFileNames: 'probe.mjs', format: 'es' }
    }
  }
})
