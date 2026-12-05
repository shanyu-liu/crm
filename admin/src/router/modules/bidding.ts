import { AppRouteRecord } from '@/types/router'

/**
 * 招投标管理路由
 * 包含：招投标列表、招投标立项分配、招投标待立项、企业资信库、标书材料库
 * 说明：招标文件、投标文件、投标结果、开标复盘（开标质疑+投标复盘）不单独作为菜单，统一在项目详情内录入与查看
 * 立项审批与标书审核不设菜单：审批人在工作台审批中心处理；标书锁定/撤回在项目详情「标书」页签操作
 */
export const biddingRoutes: AppRouteRecord = {
  path: '/bidding',
  name: 'Bidding',
  component: () => import('@/views/index/index.vue'),
  meta: {
    title: '招投标管理',
    icon: 'Files',
    isFirstLevel: false
  },
  children: [
    {
      path: 'list',
      name: 'BiddingList',
      component: () => import('@/views/bidding/list/index.vue'),
      meta: {
        title: '招投标列表',
        keepAlive: true
      }
    },
    {
      path: 'assign-owner',
      name: 'BiddingAssignOwner',
      component: () => import('@/views/bidding/assign-owner/index.vue'),
      meta: {
        title: '招投标立项分配',
        keepAlive: true
      }
    },
    {
      path: 'pending-init',
      name: 'BiddingPendingInit',
      component: () => import('@/views/bidding/pending-init/index.vue'),
      meta: {
        title: '招投标待立项',
        keepAlive: true
      }
    },
    {
      path: 'credit',
      name: 'BiddingCredit',
      component: () => import('@/views/bidding/credit/index.vue'),
      meta: {
        title: '企业资信库',
        keepAlive: true
      }
    },
    {
      path: 'material',
      name: 'BiddingMaterial',
      component: () => import('@/views/bidding/material/index.vue'),
      meta: {
        title: '标书材料库',
        keepAlive: true
      }
    },
    {
      path: 'fee',
      name: 'BiddingFee',
      component: () => import('@/views/bidding/fee/index.vue'),
      meta: {
        title: '投标费用管理',
        keepAlive: true
      }
    },
  ]
}
