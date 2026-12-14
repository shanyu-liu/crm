/**
 * 工作台待办提醒（复用 admin 接口定义）
 * - getReminderList：GET /admin/crm/reminder/list 当前登录人可见的待办提醒
 *   跟进提醒：sourceType 为 clueFollow（线索）/ opportunityFollow（商机），sourceId 为记录编号
 *   拜访待办：sourceType 为 visit，sourceId 为拜访编号，sourceTodoId 为待办编号
 * 状态：1 待处理 / 2 已完成 / 4 已作废（待办不提供忽略，与 Web 端枚举一致）
 */
export { getReminderList } from '@admin/api/reminder'

/** 跟进提醒来源 → 业务类型与详情路由 */
export const FOLLOW_SOURCES = {
  clueFollow: { kind: 'clue', label: '线索' },
  opportunityFollow: { kind: 'opportunity', label: '商机' }
}
