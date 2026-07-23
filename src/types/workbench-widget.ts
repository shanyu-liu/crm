/**
 * 工作台挂件式仪表盘相关类型定义
 * 覆盖：挂件类型、网格布局项、日程事件、公告
 */

/** 挂件类型标识（同时作为注册表 key 与布局项 i） */
export type WidgetType =
  | 'todoInbox' // 待办收件箱
  | 'calendar' // 日历
  | 'stats' // 数据概览统计卡
  | 'quickActions' // 快捷入口
  | 'announcement' // 公告
  | 'recentVisit' // 最近访问

/** 挂件分组（添加挂件面板按此归类） */
export type WidgetCategory = 'todo' | 'schedule' | 'data' | 'shortcut'

/**
 * 网格布局项：一个挂件在画布上的坐标与尺寸
 * 字段与 grid-layout-plus 的 GridItem props 对齐
 */
export interface WorkbenchLayoutItem {
  /** 挂件类型，对应注册表，网格库要求为 i */
  i: WidgetType
  /** 网格列坐标 */
  x: number
  /** 网格行坐标 */
  y: number
  /** 占用列数 */
  w: number
  /** 占用行数 */
  h: number
}

/** 日程事件类型 */
export type ScheduleEventType = 'meeting' | 'visit' | 'other'

/**
 * 日程事件：日历挂件上可手动增删改的独立事件
 */
export interface ScheduleEvent {
  /** 事件 ID */
  id: number
  /** 事件标题 */
  title: string
  /** 事件日期 YYYY-MM-DD */
  date: string
  /** 开始时间 HH:mm，可空 */
  startTime?: string
  /** 结束时间 HH:mm，可空 */
  endTime?: string
  /** 事件类型：会议 / 拜访 / 其他 */
  type: ScheduleEventType
  /** 备注 */
  remark?: string
}

/**
 * 系统公告
 */
export interface Announcement {
  /** 公告 ID */
  id: number
  /** 公告标题 */
  title: string
  /** 公告摘要 */
  summary: string
  /** 发布时间 YYYY-MM-DD HH:mm */
  publishTime: string
}

/** 快捷入口项 */
export interface QuickActionItem {
  /** 唯一标识 */
  key: string
  /** 显示名称 */
  label: string
  /** Element Plus 图标名 */
  icon: string
  /** 跳转路由路径 */
  path: string
}
