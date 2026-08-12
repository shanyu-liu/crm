import { AppRouteRecord } from '@/types/router'

/**
 * 合同管理路由
 * 菜单：收入合同管理（含收款计划、发票记录、续签/顺延）、合同审批、档案归档
 * 隐藏：合同起拟（编辑合同的下级页面，不单独作为菜单）
 */
export const contractRoutes: AppRouteRecord = {
  path: '/contract',
  name: 'Contract',
  component: () => import('@/views/index/index.vue'),
  meta: {
    title: '合同管理',
    icon: 'Document',
    isFirstLevel: false
  },
  children: [
    {
      path: 'list',
      name: 'ContractList',
      component: () => import('@/views/contract/list/index.vue'),
      meta: {
        title: '收入合同管理',
        keepAlive: true
      }
    },
    {
      path: 'draft',
      name: 'ContractDraft',
      component: () => import('@/views/contract/draft/index.vue'),
      meta: {
        title: '合同起拟',
        keepAlive: true,
        // 起拟作为「新增合同」的下级页面，不单独作为菜单存在
        isHide: true
      }
    },
    {
      path: 'blank-draft-approval',
      name: 'ContractBlankDraftApproval',
      component: () => import('@/views/contract/blank-draft-approval/index.vue'),
      meta: {
        title: '无合同报备审批',
        keepAlive: true
      }
    },
    {
      path: 'approval',
      name: 'ContractApproval',
      component: () => import('@/views/contract/approval/index.vue'),
      meta: {
        title: '合同审批',
        keepAlive: true
      }
    },
    {
      path: 'archive',
      name: 'ContractArchive',
      component: () => import('@/views/contract/archive/index.vue'),
      meta: {
        title: '档案归档',
        keepAlive: true
      }
    },
    {
      path: 'panorama',
      name: 'ContractPanorama',
      component: () => import('@/views/contract-panorama/index.vue'),
      meta: {
        title: '合同全景',
        keepAlive: true
      }
    }
  ]
}
