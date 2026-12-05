import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'url'
import viteCompression from 'vite-plugin-compression'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import ElementPlus from 'unplugin-element-plus/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
// import { visualizer } from 'rollup-plugin-visualizer'

export default ({ mode }: { mode: string }) => {
  const root = process.cwd()
  const elementPlusComponentsPath = path.resolve(root, 'node_modules/element-plus/es/components')
  const elementPlusStyleDeps = readdirSync(elementPlusComponentsPath, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(path.join(elementPlusComponentsPath, entry.name, 'style/css.mjs'))
    )
    .map((entry) => 'element-plus/es/components/' + entry.name + '/style/css')
  const env = loadEnv(mode, root)
  const { VITE_VERSION, VITE_PORT, VITE_API_URL, VITE_API_PROXY_URL } = env

  // 构建期提示走 process.stdout.write（项目禁用 console 调试输出，与 scripts/ 下脚本一致）
  process.stdout.write(`🚀 API_URL = ${VITE_API_URL}\n`)
  process.stdout.write(`🚀 VERSION = ${VITE_VERSION}\n`)

  return defineConfig({
    define: {
      __APP_VERSION__: JSON.stringify(VITE_VERSION)
    },
    base: '/',
    server: {
      port: Number(VITE_PORT),
      proxy: {
        // 管理后台接口
        '/admin': {
          target: VITE_API_PROXY_URL,
          changeOrigin: true
        },
        // Web前台接口
        '/app': {
          target: VITE_API_PROXY_URL,
          changeOrigin: true
        },
        // 公共接口
        '/api': {
          target: VITE_API_PROXY_URL,
          changeOrigin: true
        },
        // 地图数据代理
        '/map-api': {
          target: 'https://geo.datav.aliyun.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/map-api/, '')
        }
      },
      host: true
    },
    // 路径别名
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@views': resolvePath('src/views'),
        '@imgs': resolvePath('src/assets/img'),
        '@icons': resolvePath('src/assets/icons'),
        '@utils': resolvePath('src/utils'),
        '@stores': resolvePath('src/store'),
        '@plugins': resolvePath('src/plugins'),
        '@styles': resolvePath('src/assets/styles')
      }
    },
    build: {
      target: 'es2015',
      outDir: 'dist',
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (id.includes('/element-plus/')) return 'element-plus'
            if (id.includes('/echarts/') || id.includes('/zrender/')) return 'charts'
            if (id.includes('/xlsx/') || id.includes('/exceljs/')) return 'spreadsheets'
            if (id.includes('/three/') || id.includes('/d3-')) return 'visualizations'
          }
        }
      },
      minify: 'terser',
      terserOptions: {
        compress: {
          // 生产环境去除 console
          drop_console: true,
          // 生产环境去除 debugger
          drop_debugger: true
        }
      },
      dynamicImportVarsOptions: {
        warnOnError: true,
        exclude: [],
        include: ['src/views/**/*.vue']
      }
    },
    plugins: [
      vue(),
      // 自动按需导入 API
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
        dts: 'src/types/auto-imports.d.ts',
        resolvers: [ElementPlusResolver()],
        eslintrc: {
          enabled: true,
          filepath: './.auto-import.json',
          globalsPropValue: true
        }
      }),
      // 自动按需导入组件
      Components({
        dts: 'src/types/components.d.ts',
        resolvers: [ElementPlusResolver()]
      }),
      // 按需定制主题配置
      ElementPlus({
        useSource: true
      }),
      // 压缩
      viteCompression({
        verbose: false, // 是否在控制台输出压缩结果
        disable: false, // 是否禁用
        algorithm: 'gzip', // 压缩算法
        ext: '.gz', // 压缩后的文件名后缀
        threshold: 10240, // 只有大小大于该值的资源会被处理 10240B = 10KB
        deleteOriginFile: false // 压缩后是否删除原文件
      })
      // vue-devtools 浮窗会在页面底部显示 V 标 + 定位图标，干扰页面浏览
      // 如需调试用浏览器 Vue.js Devtools 扩展即可，此处关闭页面浮窗
      // vueDevTools()
      // 打包分析
      // visualizer({
      //   open: true,
      //   gzipSize: true,
      //   brotliSize: true,
      //   filename: 'dist/stats.html' // 分析图生成的文件名及路径
      // }),
    ],
    // 依赖预构建：避免运行时重复请求与转换，提升首次加载速度
    optimizeDeps: {
      entries: ['index.html', 'src/**/*.{js,ts,jsx,tsx,vue}'],
      // Disable runtime dependency discovery so lazy-loaded pages cannot trigger a second
      // optimization pass and invalidate browser requests with 504 Outdated Optimize Dep.
      noDiscovery: true,
      include: [
        // 核心运行时依赖：多数只经懒加载路由才被发现，不预声明会导致 dev 运行中
        // 触发二次预构建、browserHash 跳号，已加载页面按旧哈希请求模块即 504 白屏
        'vue',
        'vue-router',
        'pinia',
        'pinia-plugin-persistedstate',
        // Element Plus imports dayjs.min.js directly. Keep it pre-bundled so Vite
        // serves an ESM wrapper instead of exposing Day.js's UMD entry to browsers.
        'dayjs',
        // Element Plus time/date components also import these plugins directly.
        // Pre-bundle them with Day.js to avoid resolving the package's UMD files as ESM.
        'dayjs/plugin/advancedFormat',
        'dayjs/plugin/customParseFormat',
        'dayjs/plugin/dayOfYear',
        'dayjs/plugin/isSameOrAfter',
        'dayjs/plugin/isSameOrBefore',
        'dayjs/plugin/localeData',
        'dayjs/plugin/weekOfYear',
        'dayjs/plugin/weekYear',
        'vue-i18n',
        'axios',
        '@vueuse/core',
        '@element-plus/icons-vue',
        'pinyin-pro',
        'mitt',
        'nprogress',
        'dompurify',
        'marked',
        'highlight.js',
        'echarts/core',
        'echarts/charts',
        'echarts/components',
        'echarts/renderers',
        'xlsx',
        'crypto-js',
        'file-saver',
        'exceljs',
        'd3',
        'three',
        'qrcode.vue',
        'vue-draggable-plus',
        'grid-layout-plus',
        '@tiptap/vue-3',
        '@tiptap/starter-kit',
        '@tiptap/extension-highlight',
        '@tiptap/extension-image',
        '@tiptap/extension-table',
        '@tiptap/extension-text-style',
        'vue-img-cutter',
        // noDiscovery 下只预构建显式声明的 id：业务代码手写 from 'element-plus'，
        // 漏掉它会让 Element 源码原样下发，内部引用的 dayjs 插件(UMD)无 default 导出致白屏
        'element-plus',
        'element-plus/es',
        ...elementPlusStyleDeps,
        'element-plus/es/components/message-box/style/index',
        'element-plus/es/components/notification/style/index',
        'element-plus/es/components/message/style/index',
        'element-plus/es/components/upload/style/index',
        'element-plus/es/components/button/style/index',
        // 脚本里手写 import { ElTree }（字段编排/客户全景/合同全景）会被 useSource 注入此样式入口
        'element-plus/es/components/tree/style/index',
        'element-plus/es/components/icon/style/index'
      ]
    },
    css: {
      preprocessorOptions: {
        // sass variable and mixin
        scss: {
          additionalData: `
            @use "@styles/el-light.scss" as *; 
            @use "@styles/variables.scss" as *; 
            @use "@styles/mixin.scss" as *;
          `
        }
      },
      postcss: {
        plugins: [
          {
            postcssPlugin: 'internal:charset-removal',
            AtRule: {
              charset: (atRule) => {
                if (atRule.name === 'charset') {
                  atRule.remove()
                }
              }
            }
          }
        ]
      }
    }
  })
}

function resolvePath(paths: string) {
  return path.resolve(__dirname, paths)
}
