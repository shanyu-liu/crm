import request from '@/utils/http'
import type { ScheduleEvent } from '@/types/workbench-widget'

/** 日程事件列表查询参数 */
export interface ScheduleListParams {
  /** 起始日期 YYYY-MM-DD（含） */
  start?: string
  /** 结束日期 YYYY-MM-DD（含） */
  end?: string
}

/**
 * 获取日程事件列表
 * GET /admin/crm/schedule/list
 */
export function getScheduleList(params?: ScheduleListParams) {
  return request.get<ScheduleEvent[]>({ url: '/admin/crm/schedule/list', params })
}

/**
 * 新增日程事件
 * POST /admin/crm/schedule/add
 */
export function addSchedule(data: Omit<ScheduleEvent, 'id'>) {
  return request.post<ScheduleEvent>({ url: '/admin/crm/schedule/add', data })
}

/**
 * 更新日程事件
 * PUT /admin/crm/schedule/update
 */
export function updateSchedule(data: ScheduleEvent) {
  return request.put<ScheduleEvent>({ url: '/admin/crm/schedule/update', data })
}

/**
 * 删除日程事件
 * DELETE /admin/crm/schedule/delete/:id
 */
export function deleteSchedule(id: number) {
  return request.del({ url: `/admin/crm/schedule/delete/${id}` })
}
