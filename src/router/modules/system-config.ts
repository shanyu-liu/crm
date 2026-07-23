import { AppRouteRecord } from '@/types/router'

/**
 * 系统配置路由
 * 包含：爬虫配置、任务调度、数据字典
 */
export const systemConfigRoutes: AppRouteRecord = {
  path: '/system-config',
  name: 'SystemConfig',
  component: () => import('@/views/index/index.vue'),
  meta: {
    title: '系统配置',
    icon: 'Setting',
    isFirstLevel: false
  },
  children: [
    {
      path: 'crawler',
      name: 'CrawlerConfig',
      component: () => import('@/views/crawler-config/index.vue'),
      meta: {
        title: '爬虫配置',
        keepAlive: true
      }
    },
    {
      path: 'scheduler',
      name: 'TaskScheduler',
      component: () => import('@/views/task-scheduler/index.vue'),
      meta: {
        title: '任务调度',
        keepAlive: true
      }
    },
    {
      path: 'task-monitor',
      name: 'TaskMonitor',
      component: () => import('@/views/task-scheduler/monitor/index.vue'),
      meta: {
        title: '任务监控',
        keepAlive: true
      }
    },
    {
      path: 'dictionary',
      name: 'SystemConfigDictionary',
      component: () => import('@/views/system-config/dictionary/index.vue'),
      meta: {
        title: '数据字典',
        keepAlive: true
      }
    }
  ]
}
