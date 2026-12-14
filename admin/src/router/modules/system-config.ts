import { AppRouteRecord } from '@/types/router'

/**
 * 系统配置路由
 * 包含：爬虫配置、数据字典、线索分配规则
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
      path: 'region-market-manager',
      name: 'RegionMarketManager',
      component: () => import('@/views/system-config/region-market-manager/index.vue'),
      meta: { title: '区域与市场人员映射关系', keepAlive: true }
    },
    {
      // 招投标立项分配接收人：按商机业务区域派发「待指定投标负责人」待办的接收人
      path: 'bidding-assign-receiver',
      name: 'BiddingAssignReceiver',
      component: () => import('@/views/system-config/bidding-assign-receiver/index.vue'),
      meta: { title: '招投标立项分配接收人', keepAlive: true }
    },
    {
      // 线索分配查看范围：按线索所属区域配置线索分配页的查看人，未匹配由默认查看人查看
      path: 'clue-view-scope',
      name: 'ClueViewScope',
      component: () => import('@/views/system-config/clue-view-scope/index.vue'),
      meta: { title: '线索分配查看范围', keepAlive: true }
    },
    {
      // 商机分配查看范围：按商机业务区域配置商机分配页的查看人，未匹配由默认查看人查看
      path: 'opportunity-view-scope',
      name: 'OpportunityViewScope',
      component: () => import('@/views/system-config/opportunity-view-scope/index.vue'),
      meta: { title: '商机分配查看范围', keepAlive: true }
    },
    {
      // 线索分配规则：手工录入、系统衍生及审核有效的爬虫线索统一按此规则自动分配
      path: 'assign-rule',
      name: 'AssignRule',
      component: () => import('@/views/system-config/assign-rule/index.vue'),
      meta: {
        title: '线索分配规则',
        keepAlive: true
      }
    },
    {
      // 系统操作日志：全系统操作日志汇总（业务记录增删改与流转、登录登出、导入导出）
      path: 'audit-log',
      name: 'SystemAuditLog',
      component: () => import('@/views/system-config/audit-log/index.vue'),
      meta: {
        title: '系统操作日志',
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
      path: 'bidding-unit-subject',
      name: 'BiddingUnitSubject',
      component: () => import('@/views/system-config/bidding-unit-subject/index.vue'),
      meta: { title: '投标单位主体', keepAlive: true }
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
      // 线索与商机超时未跟进后释放至公海的规则
      path: 'stale-lead-release-rule',
      name: 'StaleLeadReleaseRule',
      component: () => import('@/views/system-config/stale-lead-release-rule/index.vue'),
      meta: {
        title: '超时释放规则',
        keepAlive: true
      }
    },
    {
      // 证照到期提醒规则：按证照类型配置提前提醒天数，到期待办派给证照创建人与负责人
      path: 'license-expiry-rule',
      name: 'LicenseExpiryRule',
      component: () => import('@/views/system-config/license-expiry-rule/index.vue'),
      meta: {
        title: '证照到期提醒规则',
        keepAlive: true
      }
    },
    {
      // 开标提醒规则：配置开标前提前天数，系统据此给投标负责人派开标待办
      path: 'bidding-open-remind-rule',
      name: 'BiddingOpenRemindRule',
      component: () => import('@/views/system-config/bidding-open-remind-rule/index.vue'),
      meta: {
        title: '开标提醒规则',
        keepAlive: true
      }
    },
    {
      // 续标认定规则：配置续标认定窗口，招投标立项时对超窗的续标给出软提示
      path: 'renewal-window-rule',
      name: 'RenewalWindowRule',
      component: () => import('@/views/system-config/renewal-window-rule/index.vue'),
      meta: {
        title: '续标认定规则',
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
