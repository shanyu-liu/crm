import { AppRouteRecord } from '@/types/router'

/**
 * 商机管理路由
 * 包含：商机列表、爬虫商机审核、公海池
 * （分配规则已迁至系统配置菜单，商机与线索共用同一份规则）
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
        title: '商机分配',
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
    }
  ]
}
