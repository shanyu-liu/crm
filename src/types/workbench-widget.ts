/**
 * 工作台挂件式仪表盘相关类型定义
 * 覆盖：挂件类型、网格布局项、日程事件、公告
 */

/** 挂件类型标识（对应注册表 key） */
export type WidgetType =
  | 'todoInbox' // 待办收件箱
  | 'calendar' // 日历
  | 'recentVisit' // 最近访问

/** 挂件分组（添加挂件面板按此归类） */
export type WidgetCategory = 'todo' | 'schedule' | 'shortcut'

/**
 * 待办挂件配置：每个待办挂件实例可独立预设的默认过滤与标题。
 * 支持同类挂件多实例——放两个待办挂件分别锁不同关系/业务域。
 */
export interface TodoWidgetConfig {
  /** 默认关系维度：assignee 待我处理 / assigner 我派发 / cc 抄送我 / all 全部 */
  relation?: 'assignee' | 'assigner' | 'cc' | 'all'
  /** 默认业务域 key，'all' 表示全部业务域 */
  domain?: string
  /** 自定义挂件标题，为空时用注册表默认名 */
  title?: string
}

/** 挂件实例配置联合（当前仅待办挂件有配置，后续可扩展） */
export type WidgetConfig = TodoWidgetConfig

/**
 * 网格布局项：一个挂件实例在画布上的坐标、尺寸与配置
 * 字段与 grid-layout-plus 的 GridItem props 对齐。
 * i 为实例唯一标识（如 'todoInbox-1'），type 指向挂件类型——二者解耦以支持同类多实例。
 */
export interface WorkbenchLayoutItem {
  /** 实例唯一标识，网格库要求为 i，同类多实例时形如 'todoInbox-1' */
  i: string
  /** 挂件类型，对应注册表 */
  type: WidgetType
  /** 网格列坐标 */
  x: number
  /** 网格行坐标 */
  y: number
  /** 占用列数 */
  w: number
  /** 占用行数 */
  h: number
  /** 本实例配置（如待办挂件的默认过滤），可选 */
  config?: WidgetConfig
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

