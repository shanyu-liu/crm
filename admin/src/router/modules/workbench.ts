import { AppRouteRecord } from '@/types/router'

/**
 * 工作台路由（一级菜单）
 */
export const workbenchRoutes: AppRouteRecord = {
  path: '/workbench',
  name: 'Workbench',
  component: () => import('@/views/index/index.vue'),
  meta: {
    title: '工作台',
    icon: 'Monitor',
    isFirstLevel: true
  },
  children: [
    {
      path: '',
      name: 'WorkbenchIndex',
      component: () => import('@/views/workbench/index.vue'),
      meta: {
        title: '工作台',
        keepAlive: true,
        isHide: true
      }
    }
  ]
}
