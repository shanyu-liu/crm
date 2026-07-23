import request from '@/utils/http'
import type { Announcement } from '@/types/workbench-widget'

/**
 * 获取系统公告列表
 * GET /admin/crm/announcement/list
 */
export function getAnnouncementList() {
  return request.get<Announcement[]>({ url: '/admin/crm/announcement/list' })
}
