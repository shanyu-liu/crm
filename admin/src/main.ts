import App from './App.vue'
import { createApp } from 'vue'
import { initStore } from './store'                 // Store
import { initRouter } from './router'               // Router
import language from './locales'                    // 国际化
import '@styles/reset.scss'                         // 重置HTML样式
import '@styles/app.scss'                           // 全局样式
import '@styles/el-ui.scss'                         // 优化 Element 样式
import '@styles/mobile.scss'                        // 移动端样式优化
import '@styles/change.scss'                        // 主题切换过渡优化
import '@styles/theme-animation.scss'               // 主题切换动画
import '@styles/el-dark.scss'                       // Element 暗黑主题
import '@styles/dark.scss'                          // 系统主题
import '@icons/system/iconfont.css'                 // 系统图标
import { setupGlobDirectives } from './directives'
import { setupErrorHandle } from './utils/sys/error-handle'
import { bootstrapApplication } from './bootstrap'

document.addEventListener(
  'touchstart',
  function () {},
  { passive: false }
)

void bootstrapApplication(
  import.meta.env.VITE_USE_MOCK === 'true',
  () => import('./mock'),
  () => {
    try {
      const app = createApp(App)
      initStore(app)
      initRouter(app)
      setupGlobDirectives(app)
      setupErrorHandle(app)

      app.use(language)
      app.mount('#app')

      // 挂载成功，撤销 index.html 的启动兜底哨兵
      window.__markAppMounted__?.()
    } catch (err) {
      // 挂载阶段同步抛错时，交给 index.html 的兜底提示（避免纯白屏）
      console.error('[BootError]', err)
      window.__showBootError__?.(String((err as Error)?.message ?? err))
    }
  },
  (err) => {
    console.error('[BootError] Mock 初始化失败', err)
    window.__showBootError__?.(String((err as Error)?.message ?? err))
  }
)
