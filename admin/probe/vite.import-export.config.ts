// 导入导出字段全量核对探针打包配置
// 与 vite.assign-rule-split.config.ts 同构，只换 input / 产物目录
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { fileURLToPath } from 'url'

function resolvePath(p: string) {
  return path.resolve(__dirname, '..', p)
}

/** 与主配置一致的路径别名 */
function aliasMap(): Record<string, string> {
  return {
    '@': fileURLToPath(new URL('../src', import.meta.url)),
    '@views': resolvePath('src/views'),
    '@imgs': resolvePath('src/assets/img'),
    '@icons': resolvePath('src/assets/icons'),
    '@utils': resolvePath('src/utils'),
    '@stores': resolvePath('src/store'),
    '@plugins': resolvePath('src/plugins'),
    '@styles': resolvePath('src/assets/styles')
  }
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify('probe')
  },
  resolve: {
    // 数组形式用正则精确匹配，避免字符串前缀误改写子路径
    // 截获下载：探针按真实生成的 xlsx 回读核对（见 probe/stubs/file-saver.ts）
    alias: [
      { find: /^file-saver$/, replacement: path.resolve(__dirname, 'stubs/file-saver.ts') },
      {
        find: /^@\/utils\/auditReport$/,
        replacement: path.resolve(__dirname, 'stubs/auditReport.ts')
      },
      ...Object.entries(aliasMap()).map(([find, replacement]) => ({ find, replacement }))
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
    outDir: path.resolve(__dirname, 'dist/import-export'),
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'import-export.probe.ts'),
      output: { entryFileNames: 'probe.mjs', format: 'es' }
    }
  }
})
