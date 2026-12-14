/**
 * 路由配置
 * 底部四个页签（工作台 / 线索 / 商机 / 客户）挂在 MainLayout 下；
 * 业务二级页（详情、表单、搜索、我的）自带返回栏，挂在登录守卫下、不显示页签
 */
import { createBrowserRouter, Navigate } from 'react-router-dom'
import RequireAuth from '@/components/layout/RequireAuth'
import MainLayout from '@/components/layout/MainLayout'
import Login from '@/pages/login/Login'
import Workbench from '@/pages/workbench/Workbench'
import LeadsTab from '@/pages/leads/LeadsTab'
import CustomersTab from '@/pages/customers/CustomersTab'
import Profile from '@/pages/profile/Profile'
import NotFound from '@/pages/not-found/NotFound'
import { moduleRoutes } from './modules'

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    path: '/',
    element: <RequireAuth><MainLayout /></RequireAuth>,
    children: [
      { index: true, element: <Workbench /> },
      { path: 'clues', element: <LeadsTab key="clue" kind="clue" /> },
      { path: 'opportunities', element: <LeadsTab key="opportunity" kind="opportunity" /> },
      { path: 'customers', element: <CustomersTab /> }
    ]
  },
  // 我的：从工作台顶部用户名进入的二级页，不显示页签
  { path: '/profile', element: <RequireAuth><Profile /></RequireAuth> },
  // 旧入口地址统一指向页签
  { path: '/leads', element: <Navigate to="/clues" replace /> },
  { path: '/clue', element: <Navigate to="/clues" replace /> },
  { path: '/clue/assign', element: <Navigate to="/clues?scope=assign" replace /> },
  { path: '/clue/sea', element: <Navigate to="/clues?scope=sea" replace /> },
  { path: '/opportunity', element: <Navigate to="/opportunities" replace /> },
  { path: '/opportunity/assign', element: <Navigate to="/opportunities?scope=assign" replace /> },
  { path: '/opportunity/sea', element: <Navigate to="/opportunities?scope=sea" replace /> },
  { path: '/customer', element: <Navigate to="/customers" replace /> },
  { path: '/visit', element: <Navigate to="/customers?tab=visit" replace /> },
  ...moduleRoutes.map((route) => ({ ...route, element: <RequireAuth>{route.element}</RequireAuth> })),
  { path: '*', element: <RequireAuth><NotFound /></RequireAuth> }
])

export default router
