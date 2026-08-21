// @ts-nocheck
/**
 * 日程事件 Mock 数据
 * - 供工作台日历挂件手动新增/编辑/删除日程事件（会议、拜访、其他）
 * - 与待办提醒分离：待办由业务事件驱动，日程由用户手动维护
 */

// type：meeting 会议 / visit 拜访 / other 其他
const mockSchedules = [
  {
    id: 1,
    title: '中石化项目投标启动会',
    date: '2026-08-17',
    startTime: '09:30',
    endTime: '11:00',
    type: 'meeting',
    remark: '商务、技术、财务三方对齐投标分工',
    relatedName: '中石化华东智慧管网数字化项目',
    path: '/bidding/list'
  },
  {
    id: 2,
    title: '拜访常州中小学智慧校园客户',
    date: '2026-08-18',
    startTime: '14:00',
    endTime: '16:00',
    type: 'visit',
    remark: '首次拜访，了解预算与决策链',
    relatedName: '常州市中小学智慧校园云平台',
    path: '/opportunity/list'
  },
  {
    id: 3,
    title: '省医院项目资质附件复核',
    date: '2026-08-20',
    startTime: '10:00',
    endTime: '',
    type: 'other',
    remark: ''
  }
]
let nextScheduleId = 100

// 合法事件类型集合，非法值兜底为 other
const SCHEDULE_TYPES = ['meeting', 'visit', 'other']

/** 日程事件列表（可选按日期范围 start~end 过滤，按日期与开始时间升序） */
export function getScheduleListMock(params = {}) {
  const { start, end } = params || {}
  let list = [...mockSchedules]
  if (start) list = list.filter((s) => s.date >= start)
  if (end) list = list.filter((s) => s.date <= end)
  return list.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date)
    return (a.startTime || '').localeCompare(b.startTime || '')
  })
}

/** 新增日程事件 */
export function addScheduleMock(data = {}) {
  const newEvent = {
    id: nextScheduleId++,
    title: data.title || '',
    date: data.date || '',
    startTime: data.startTime || '',
    endTime: data.endTime || '',
    type: SCHEDULE_TYPES.includes(data.type) ? data.type : 'other',
    remark: data.remark || '',
    relatedName: data.relatedName || '',
    path: data.path || ''
  }
  mockSchedules.push(newEvent)
  return newEvent
}

/** 更新日程事件 */
export function updateScheduleMock(id, data = {}) {
  const event = mockSchedules.find((s) => s.id === id)
  if (!event) throw new Error('日程不存在')
  Object.assign(event, {
    title: data.title ?? event.title,
    date: data.date ?? event.date,
    startTime: data.startTime ?? event.startTime,
    endTime: data.endTime ?? event.endTime,
    type: SCHEDULE_TYPES.includes(data.type) ? data.type : event.type,
    remark: data.remark ?? event.remark,
    relatedName: data.relatedName ?? event.relatedName,
    path: data.path ?? event.path
  })
  return event
}

/** 删除日程事件 */
export function deleteScheduleMock(id) {
  const index = mockSchedules.findIndex((s) => s.id === id)
  if (index === -1) throw new Error('日程不存在')
  mockSchedules.splice(index, 1)
  return true
}
