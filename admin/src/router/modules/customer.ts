import { AppRouteRecord } from '@/types/router'

/**
 * 客户管理路由
 * 包含：客户档案、拜访记录、客户全景
 */
export const customerRoutes: AppRouteRecord = {
  path: '/customer',
  name: 'Customer',
  component: () => import('@/views/index/index.vue'),
  meta: {
    title: '客户管理',
    icon: 'User',
    isFirstLevel: false
  },
  children: [
    {
      path: 'archive',
      name: 'CustomerArchive',
      component: () => import('@/views/customer/archive/index.vue'),
      meta: {
        title: '客户档案',
        keepAlive: true
      }
    },
    {
      path: 'visit',
      name: 'VisitRecord',
      component: () => import('@/views/visit/index.vue'),
      meta: {
        title: '拜访记录',
        keepAlive: true
      }
    },
    {
      path: 'panorama',
      name: 'CustomerPanorama',
      component: () => import('@/views/customer-panorama/index.vue'),
      meta: {
        title: '客户全景',
        keepAlive: true
      }
    }
  ]
}
