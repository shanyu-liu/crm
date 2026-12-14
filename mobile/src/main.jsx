/**
 * 应用入口：先注册 admin mock 路由，再渲染应用（避免首屏请求早于 mock 注册）
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { UserProvider } from '@/store/userStore'
import { USE_MOCK } from '@/bridge/http'
import router from '@/router'

// rem 适配（最先执行）
import './utils/flexible'

// Ant Design Mobile 样式
import 'antd-mobile/es/global'

// 全局样式
import './assets/styles/main.css'

/** 渲染应用 */
function render() {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <UserProvider>
        <RouterProvider router={router} />
      </UserProvider>
    </StrictMode>
  )
}

/** 启动失败时给出可见提示，避免白屏 */
function renderBootError(error) {
  const el = document.getElementById('root')
  el.textContent = `应用启动失败：${error?.message || '未知错误'}，请刷新重试`
}

;(USE_MOCK ? import('@admin/mock/index.ts') : Promise.resolve()).then(render).catch(renderBootError)
