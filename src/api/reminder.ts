import request from '@/utils/http'

/** 待办提醒优先级 */
export type ReminderPriority = 'high' | 'medium' | 'normal'

/** 待办提醒状态：1待处理 2已完成 3已忽略 */
export type ReminderStatus = 1 | 2 | 3

/**
 * 待办提醒数据结构
 * 由业务事件驱动生成（投标文件送审、商机转招投标、二次负责人分配等）
 */
export interface Reminder {
  id: number
  /** 待办类型：投标文件审核 / 二次分配 / 商机跟进 / 审批任务 / 费用处理 / 到期预警 */
  type: string
  /** 待办内容 */
  content: string
  /** 关联项目/商机名称 */
  project: string
  /** 截止时间（YYYY-MM-DD HH:mm） */
  deadline: string
  /** 派发人 */
  assigner: string
  /** 处理人 ID（分配给谁） */
  assigneeId: number | null
  /** 处理人姓名 */
  assigneeName: string
  /** 优先级 */
  priority: ReminderPriority
  /** 状态：1待处理 2已完成 3已忽略 */
  status: ReminderStatus
  /** 点击跳转路径 */
  path: string
  /** 创建时间 */
  createTime: string
}

/** 待办提醒列表查询参数 */
export interface ReminderListParams {
  /** 待办类型 */
  type?: string
  /** 状态：1待处理 2已完成 3已忽略 */
  status?: ReminderStatus
  /** 优先级 */
  priority?: ReminderPriority
}

/**
 * 获取待办提醒列表
 * GET /admin/crm/reminder/list
 */
export function getReminderList(params?: ReminderListParams) {
  return request.get<Reminder[]>({ url: '/admin/crm/reminder/list', params })
}

/**
 * 标记待办为已完成
 * POST /admin/crm/reminder/complete/:id
 */
export function completeReminder(id: number) {
  return request.post({ url: `/admin/crm/reminder/complete/${id}` })
}

/**
 * 忽略待办
 * POST /admin/crm/reminder/ignore/:id
 */
export function ignoreReminder(id: number) {
  return request.post({ url: `/admin/crm/reminder/ignore/${id}` })
}
