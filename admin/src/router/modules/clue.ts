import { AppRouteRecord } from '@/types/router'

/**
 * 线索管理路由
 * 包含：线索列表（爬虫抓取 + 手工录入统一接入）、线索分配（全量线索统一调整负责人）
 */
export const clueRoutes: AppRouteRecord = {
  path: '/clue',
  name: 'Clue',
  component: () => import('@/views/index/index.vue'),
  meta: {
    title: '线索管理',
    icon: 'Aim',
    isFirstLevel: false
  },
  children: [
    {
      path: 'list',
      name: 'ClueList',
      component: () => import('@/views/clue/list/index.vue'),
      meta: {
        title: '线索列表',
        keepAlive: true
      }
    },
    {
      path: 'crawler-audit',
      name: 'ClueCrawlerAudit',
      component: () => import('@/views/clue/crawler-audit/index.vue'),
      meta: {
        title: '爬虫线索审核',
        keepAlive: true
      }
    },
    {
      path: 'pending-assign',
      name: 'CluePendingAssign',
      component: () => import('@/views/clue/pending-assign/index.vue'),
      meta: {
        title: '线索分配',
        keepAlive: true
      }
    },
    {
      path: 'sea-pool',
      name: 'ClueSeaPool',
      component: () => import('@/views/clue/sea-pool/index.vue'),
      meta: {
        title: '公海池',
        keepAlive: true
      }
    }
  ]
}
