// mock 层 SSR 探针打包配置
// mock 全 @ts-nocheck，tsc/eslint/build 一律零报错也不代表数据对，
// 唯一可靠手段是把 mock 打成 SSR 包用 node 实跑。alias / scss / define 必须与 vite.config.ts 同步，
// 少一条就会在解析阶段炸掉而不是在断言处失败。
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import path from 'path'
import { fileURLToPath } from 'url'

function resolvePath(p: string) {
  return path.resolve(__dirname, '..', p)
}

export default defineConfig({
  // define 必须补：src 下有模块读 __APP_VERSION__，SSR 包里缺了会抛 is not defined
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
  // CJS 依赖在 node ESM 里不支持具名导入（浏览器有 Vite 预构建无此问题），打进包里消除探针噪声
  ssr: { noExternal: ['file-saver'] },
  plugins: [
    vue(),
    // SSR 里不能引 css：关掉解析器的样式副作用导入，只保留组件/API 解析
    AutoImport({
      imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
      dts: false,
      resolvers: [ElementPlusResolver({ importStyle: false })]
    }),
    Components({ dts: false, resolvers: [ElementPlusResolver({ importStyle: false })] })
  ],
  build: {
    ssr: true,
    // 产物落项目内：放到系统临时目录会因 alias 解析基准变化取不到 src
    outDir: path.resolve(__dirname, 'dist-route-load'),
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: path.resolve(__dirname, 'route-load.probe.ts'),
      output: { entryFileNames: 'probe.mjs', format: 'es' }
    }
  }
})
