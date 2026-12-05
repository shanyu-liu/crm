// 表单与详情编排位置对比探针打包配置
// 与 vite.delivery-tight.config.ts 完全同构，只换 input / 产物目录，两个探针各留一份产物互不覆盖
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
    // 产物落在 probe/dist 之下（.gitignore 忽略名为 dist 的目录）
    outDir: path.resolve(__dirname, 'dist/form-detail-pairs'),
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'form-detail-pairs.probe.ts'),
      output: { entryFileNames: 'probe.mjs', format: 'es' }
    }
  }
})
