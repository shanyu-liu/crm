import { AppRouteRecord } from '@/types/router'

/**
 * 商机管理路由
 * 包含：商机列表、待分配商机、爬虫商机审核、无效商机池、公海池、商机分配、认领冲突处理
 */
export const opportunityRoutes: AppRouteRecord = {
  path: '/opportunity',
  name: 'Opportunity',
  component: () => import('@/views/index/index.vue'),
  meta: {
    title: '商机管理',
    icon: 'Promotion',
    isFirstLevel: false
  },
  children: [
    {
      path: 'list',
      name: 'OpportunityList',
      component: () => import('@/views/opportunity/list/index.vue'),
      meta: {
        title: '商机列表',
        keepAlive: true
      }
    },
    {
      path: 'pending-assign',
      name: 'OpportunityPendingAssign',
      component: () => import('@/views/opportunity/pending-assign/index.vue'),
      meta: {
        title: '待分配商机',
        keepAlive: true
      }
    },
    {
      path: 'crawler-audit',
      name: 'OpportunityCrawlerAudit',
      component: () => import('@/views/opportunity/crawler-audit/index.vue'),
      meta: {
        title: '爬虫商机审核',
        keepAlive: true
      }
    },
    {
      path: 'invalid-pool',
      name: 'OpportunityInvalidPool',
      component: () => import('@/views/opportunity/invalid-pool/index.vue'),
      meta: {
        title: '无效商机池',
        keepAlive: true
      }
    },
    {
      path: 'sea-pool',
      name: 'OpportunitySeaPool',
      component: () => import('@/views/opportunity/sea-pool/index.vue'),
      meta: {
        title: '公海池',
        keepAlive: true
      }
    },
    {
      path: 'assign',
      name: 'OpportunityAssign',
      component: () => import('@/views/opportunity/assign/index.vue'),
      meta: {
        title: '商机分配',
        keepAlive: true
      }
    },
    {
      path: 'conflict',
      name: 'OpportunityConflict',
      component: () => import('@/views/opportunity/conflict/index.vue'),
      meta: {
        title: '认领冲突处理',
        keepAlive: true
      }
    }
  ]
}
