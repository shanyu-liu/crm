// @ts-nocheck
/**
 * 待办提醒 Mock 数据（事件驱动生成）
 * - 工作台与「待办提醒」页面共用同一份数据源
 * - 投标文件送审、商机转招投标、二次负责人分配等事件通过 addReminderMock 追加待办
 */

// status：1待处理 2已完成 3已忽略
// priority：high 高 / medium 中 / normal 普通
const mockReminders = [
  {
    id: 1,
    type: '标书任务',
    content: '编写「技术方案」章节并提交评审',
    project: '国网江苏电力智能巡检系统采购',
    deadline: '2026-07-10 18:00',
    assigner: '项目经理',
    assignerId: 2,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'high',
    status: 1,
    path: '/bidding/list',
    createTime: '2026-07-06 09:00:00',
    updateTime: '2026-07-06 09:00:00'
  },
  {
    id: 2,
    type: '审批任务',
    content: '联合体投标协议用印申请待审批',
    project: '中石化华东智慧管网数字化项目',
    deadline: '2026-07-08 18:00',
    assigner: '商务总监',
    assignerId: 3,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'high',
    status: 1,
    path: '/bidding/list',
    createTime: '2026-07-05 14:00:00',
    updateTime: '2026-07-05 14:00:00'
  },
  {
    id: 3,
    type: '费用处理',
    content: '投标代理费 8 万元待缴纳',
    project: '中石化华东智慧管网数字化项目',
    deadline: '2026-07-11 12:00',
    assigner: '超级管理员',
    assignerId: 1,
    assigneeId: 4,
    assigneeName: '李娜',
    ccIds: [],
    priority: 'medium',
    status: 1,
    path: '/bidding/list',
    createTime: '2026-07-06 10:00:00',
    updateTime: '2026-07-06 10:00:00'
  },
  {
    id: 4,
    type: '到期预警',
    content: '履约保证金已逾期，需催办退还',
    project: '南京地铁5号线综合监控系统集成',
    deadline: '2026-07-07 17:00',
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 5,
    assigneeName: '王强',
    ccIds: [1],
    priority: 'high',
    status: 1,
    path: '/bidding/list',
    createTime: '2026-07-04 09:00:00',
    updateTime: '2026-07-04 09:00:00'
  },
  {
    id: 5,
    type: '商机跟进',
    content: '智慧校园云平台商机待首次拜访',
    project: '常州市中小学智慧校园云平台',
    deadline: '2026-07-14 10:00',
    assigner: '超级管理员',
    assignerId: 1,
    assigneeId: 6,
    assigneeName: '张伟',
    ccIds: [],
    priority: 'normal',
    status: 1,
    path: '/opportunity/list',
    createTime: '2026-07-06 11:00:00',
    updateTime: '2026-07-06 11:00:00'
  },
  {
    id: 6,
    type: '标书任务',
    content: '完善「商务响应」章节资质附件',
    project: '省人民医院智慧病房信息化建设',
    deadline: '2026-07-15 18:00',
    assigner: '项目经理',
    assignerId: 2,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'medium',
    status: 1,
    path: '/bidding/list',
    createTime: '2026-07-07 09:00:00',
    updateTime: '2026-07-07 09:00:00'
  },
  {
    id: 7,
    type: '二次分配',
    content: '「中石化华东智慧管网数字化项目」商机转化后待指定二次负责人',
    project: '中石化华东智慧管网数字化项目',
    deadline: '2026-07-12 18:00',
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'high',
    status: 1,
    path: '/bidding/assign-owner',
    createTime: '2026-07-06 09:30:00',
    updateTime: '2026-07-06 09:30:00'
  },
  {
    id: 8,
    type: '投标文件审核',
    content: '「大唐淮南电厂智慧安全管控平台」投标文件待审核',
    project: '大唐淮南电厂智慧安全管控平台',
    deadline: '2026-07-16 18:00',
    assigner: '张伟',
    assignerId: 6,
    assigneeId: 5,
    assigneeName: '王强',
    ccIds: [1],
    priority: 'medium',
    status: 1,
    path: '/bidding/list',
    createTime: '2026-07-09 15:00:00',
    updateTime: '2026-07-09 15:00:00'
  }
]
let nextReminderId = 100

// 待办类型合法集合，事件生成时兜底归类
const REMINDER_TYPES = [
  '投标文件审核',
  '二次分配',
  '商机跟进',
  '标书任务',
  '审批任务',
  '费用处理',
  '到期预警',
  '拜访待办'
]

/** 待办提醒列表（按状态/类型/优先级筛选，默认返回全部并按创建时间倒序） */
export function getReminderListMock(params = {}) {
  const { type, status, priority } = params || {}
  let list = [...mockReminders]
  if (type) list = list.filter((r) => r.type === type)
  if (status) list = list.filter((r) => r.status === Number(status))
  if (priority) list = list.filter((r) => r.priority === priority)
  return list.sort((a, b) => b.createTime.localeCompare(a.createTime))
}

/** 标记待办已完成 */
export function completeReminderMock(id) {
  const reminder = mockReminders.find((r) => r.id === id)
  if (!reminder) throw new Error('待办不存在')
  reminder.status = 2
  return true
}

/** 忽略待办 */
export function ignoreReminderMock(id) {
  const reminder = mockReminders.find((r) => r.id === id)
  if (!reminder) throw new Error('待办不存在')
  reminder.status = 3
  return true
}

/**
 * 关闭符合条件的待处理待办（供业务事件解决后调用，避免僵尸待办堆积）
 * @param matcher 命中判定函数，仅对 status===1（待处理）的待办生效
 * @returns 被关闭的待办数量
 */
export function resolveRemindersMock(matcher) {
  let count = 0
  mockReminders.forEach((r) => {
    if (r.status === 1 && matcher(r)) {
      r.status = 2
      count++
    }
  })
  return count
}

/**
 * 追加一条待办提醒（供业务事件调用，事件驱动生成）
 * @param data 待办字段（type/content/project/deadline/assigner/assigneeId/assigneeName/priority/path）
 */
export function addReminderMock(data = {}) {
  const now = new Date().toLocaleString('zh-CN')
  const newReminder = {
    id: nextReminderId++,
    type: REMINDER_TYPES.includes(data.type) ? data.type : '标书任务',
    content: data.content || '',
    project: data.project || '',
    deadline: data.deadline || now,
    assigner: data.assigner || '系统提醒',
    assignerId: data.assignerId ?? null,
    assigneeId: data.assigneeId ?? null,
    assigneeName: data.assigneeName || '',
    ccIds: Array.isArray(data.ccIds) ? data.ccIds : [],
    priority: ['high', 'medium', 'normal'].includes(data.priority) ? data.priority : 'normal',
    status: 1,
    path: data.path || '',
    // 溯源字段：标识待办来自哪条业务记录的哪个子项，供反馈回写定位
    sourceType: data.sourceType || '',
    sourceId: data.sourceId ?? null,
    sourceTodoId: data.sourceTodoId ?? null,
    createTime: now,
    updateTime: now
  }
  mockReminders.unshift(newReminder)
  return newReminder
}

/**
 * 按来源定位待处理待办（供业务子项更新/删除时同步维护对应待办）
 * @param sourceType 来源业务类型（如 'visit'）
 * @param sourceTodoId 来源子项 ID
 * @returns 命中的待处理待办，未找到返回 undefined
 */
export function findReminderBySourceMock(sourceType, sourceTodoId) {
  return mockReminders.find(
    (r) => r.status === 1 && r.sourceType === sourceType && r.sourceTodoId === sourceTodoId
  )
}

/**
 * 按来源关闭待办（业务子项已反馈/删除时调用）
 * @returns 是否命中并关闭
 */
export function completeReminderBySourceMock(sourceType, sourceTodoId) {
  const reminder = findReminderBySourceMock(sourceType, sourceTodoId)
  if (!reminder) return false
  reminder.status = 2
  return true
}

/**
 * 按来源更新待处理待办的展示字段（业务子项内容/负责人/截止变更时保持同步）
 * @param patch 允许更新的字段子集（content/project/deadline/assigneeName/priority）
 * @returns 是否命中并更新
 */
export function updateReminderBySourceMock(sourceType, sourceTodoId, patch = {}) {
  const reminder = findReminderBySourceMock(sourceType, sourceTodoId)
  if (!reminder) return false
  const ALLOWED = ['content', 'project', 'deadline', 'assigneeName', 'priority']
  ALLOWED.forEach((key) => {
    if (patch[key] !== undefined) reminder[key] = patch[key]
  })
  return true
}
