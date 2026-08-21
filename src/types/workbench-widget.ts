/**
 * 工作台日程相关类型定义
 * 日历视图上可手动增删改的独立日程事件（与 schedule API 对应）
 */

/** 日程事件类型 */
export type ScheduleEventType = 'meeting' | 'visit' | 'other'

/**
 * 日程事件：日历视图上可手动增删改的独立事件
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
  /** 关联业务名称（如商机/招投标项目名），可空 */
  relatedName?: string
  /** 关联业务详情路由，存在时详情面板展示「查看详情」跳转 */
  path?: string
}
