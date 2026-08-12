import { AppRouteRecord } from '@/types/router'

/**
 * 系统配置路由
 * 包含：爬虫配置、数据字典、分配规则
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
      path: 'dictionary',
      name: 'SystemConfigDictionary',
      component: () => import('@/views/system-config/dictionary/index.vue'),
      meta: {
        title: '数据字典',
        keepAlive: true
      }
    },
    {
      // 分配规则：商机与线索共用的全局自动分配规则配置
      path: 'assign-rule',
      name: 'AssignRule',
      component: () => import('@/views/system-config/assign-rule/index.vue'),
      meta: {
        title: '分配规则',
        keepAlive: true
      }
    },
    {
      // 合同主体：收入合同签订时选择我方签订主体，支持配置编排/导入/导出
      path: 'contract-subject',
      name: 'ContractSubject',
      component: () => import('@/views/system-config/contract-subject/index.vue'),
      meta: {
        title: '合同主体',
        keepAlive: true
      }
    },
    {
      // 合同到期线索规则：配置到期前提前天数，系统据此自动生成跟进线索
      path: 'expiry-clue-rule',
      name: 'ExpiryClueRule',
      component: () => import('@/views/system-config/expiry-clue-rule/index.vue'),
      meta: {
        title: '合同到期线索规则',
        keepAlive: true
      }
    },
    {
      // 招投标未中标线索规则：配置项目结束前天数窗口，未中标项目在窗口内自动生成跟进线索
      path: 'bidding-loss-clue-rule',
      name: 'BiddingLossClueRule',
      component: () => import('@/views/system-config/bidding-loss-clue-rule/index.vue'),
      meta: {
        title: '招投标未中标线索规则',
        keepAlive: true
      }
    },
    {
      // 路径与「数据字典」同级（不嵌套在 dictionary 下），
      // 否则 Mock 菜单构建会把数据字典当成父目录，其唯一子级又是 isHide，
      // 导致数据字典菜单被整体隐藏
      path: 'dict-field-layout',
      name: 'DictFieldLayout',
      component: () => import('@/views/system-config/dictionary/field-layout/index.vue'),
      meta: {
        title: '页面字段编排',
        keepAlive: true,
        // 作为数据字典的下级页面，从字典页按钮进入，不单独作为菜单
        isHide: true
      }
    }
  ]
}
