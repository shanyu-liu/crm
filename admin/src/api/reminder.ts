import request from '@/utils/http'

/** 待办提醒优先级 */
export type ReminderPriority = 'high' | 'medium' | 'normal'

/** 待办提醒状态：1待处理 2已完成 3已忽略 */
export type ReminderStatus = 1 | 2 | 3 | 4

/**
 * 待办提醒数据结构
 * 由业务事件驱动生成（商机转招投标、费用到期、证照到期、拜访布置、合同归档等）
 */
export interface Reminder {
  id: number
  /** 待办类型：二次分配 / 费用处理 / 到期预警 / 拜访待办 / 合同归档 / 其他（未登记类型） */
  type: string
  /** 待办内容 */
  content: string
  /** 关联项目/商机名称 */
  project: string
  /** 关联客户档案名称；无客户关联时为空 */
  customerName?: string
  /** 截止时间（YYYY-MM-DD HH:mm） */
  deadline: string
  /** 派发人 */
  assigner: string
  /** 派发人 ID（谁派发的），用于按「我派发的」筛选 */
  assignerId: number | null
  /** 处理人 ID（分配给谁） */
  assigneeId: number | null
  /** 处理人姓名 */
  assigneeName: string
  /**
   * 处理人工号（GH-年月-流水-校验位），与 assigneeName 成对
   *
   * 读取时按 assigneeId 从用户档案实时反查：待办可改派处理人，落快照会在改派后静默过期。
   * 系统提醒类待办无处理人，反查得空串。
   */
  assigneeCode?: string
  /** 抄送人 ID 列表，用于按「抄送我的」筛选 */
  ccIds: number[]
  /** 本人是否为这条提醒的抄送人，由服务按组织人员身份判定 */
  copiedToMe?: boolean
  /** 优先级 */
  priority: ReminderPriority
  /** 状态：1待处理 2已完成 3已忽略 */
  status: ReminderStatus
  displayStatus?: string
  /** 当前登录人只有查看权限 */
  readOnly?: boolean
  /** 点击跳转路径 */
  path: string
  /** 创建时间 */
  createTime: string
  /** 来源业务类型（如 'visit' 表示拜访待办，用于反馈回写溯源） */
  sourceType?: string
  /** 来源业务主记录 ID（如拜访记录 ID） */
  sourceId?: number
  /** 来源业务子项 ID（如拜访 TODO 项 ID） */
  sourceTodoId?: number
}

/** 待办提醒列表查询参数 */
export interface ReminderListParams {
  /** 待办类型 */
  type?: string
  /** 状态：1待处理 2已完成 3已忽略 */
  status?: ReminderStatus
  /** 在待处理列表中附带已作废历史提醒 */
  includeVoided?: boolean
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
