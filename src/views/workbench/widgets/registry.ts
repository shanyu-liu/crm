/**
 * 挂件注册表：工作台模块化的核心扩展点
 * 新增挂件类型只需：编写 XxxWidget.vue → 在此追加一条定义 → 在 WIDGET_SIZE_META 登记尺寸
 * 画布只认注册表，不与具体挂件耦合
 */
import type { Component } from 'vue'
import { defineAsyncComponent } from 'vue'
import type { WidgetType, WidgetCategory } from '@/types/workbench-widget'
import { WIDGET_SIZE_META, type WidgetSizeMeta } from '../composables/useWorkbenchLayout'

/** 挂件注册项 */
export interface WidgetDef {
  /** 挂件类型标识 */
  key: WidgetType
  /** 显示名称（添加挂件面板与外壳标题） */
  name: string
  /** Element Plus 图标名 */
  icon: string
  /** 分组（添加挂件面板按此归类） */
  category: WidgetCategory
  /** 挂件组件（异步加载） */
  component: Component
  /** 尺寸元数据 */
  size: WidgetSizeMeta
}

/** 分组显示名 */
export const WIDGET_CATEGORY_LABELS: Record<WidgetCategory, string> = {
  todo: '待办',
  schedule: '日程',
  data: '数据',
  shortcut: '快捷'
}

/** 挂件注册表 */
export const WIDGET_REGISTRY: Record<WidgetType, WidgetDef> = {
  todoInbox: {
    key: 'todoInbox',
    name: '待办收件箱',
    icon: 'Bell',
    category: 'todo',
    component: defineAsyncComponent(() => import('./TodoInboxWidget.vue')),
    size: WIDGET_SIZE_META.todoInbox
  },
  calendar: {
    key: 'calendar',
    name: '日历',
    icon: 'Calendar',
    category: 'schedule',
    component: defineAsyncComponent(() => import('./CalendarWidget.vue')),
    size: WIDGET_SIZE_META.calendar
  },
  stats: {
    key: 'stats',
    name: '数据概览',
    icon: 'DataLine',
    category: 'data',
    component: defineAsyncComponent(() => import('./StatsWidget.vue')),
    size: WIDGET_SIZE_META.stats
  },
  quickActions: {
    key: 'quickActions',
    name: '快捷入口',
    icon: 'Grid',
    category: 'shortcut',
    component: defineAsyncComponent(() => import('./QuickActionsWidget.vue')),
    size: WIDGET_SIZE_META.quickActions
  },
  announcement: {
    key: 'announcement',
    name: '系统公告',
    icon: 'ChatDotRound',
    category: 'shortcut',
    component: defineAsyncComponent(() => import('./AnnouncementWidget.vue')),
    size: WIDGET_SIZE_META.announcement
  },
  recentVisit: {
    key: 'recentVisit',
    name: '最近访问',
    icon: 'Clock',
    category: 'shortcut',
    component: defineAsyncComponent(() => import('./RecentVisitWidget.vue')),
    size: WIDGET_SIZE_META.recentVisit
  }
}

/** 取挂件定义（类型安全） */
export function getWidgetDef(type: WidgetType): WidgetDef {
  return WIDGET_REGISTRY[type]
}
