// @ts-nocheck
/**
 * 任务调度 Mock 数据（定时任务列表 + 手动启停/立即执行）
 * - 字段：id/name/schedule/lastRunTime/nextRunTime/status
 * - status：运行中 / 已停止 / 异常
 * - 所有启停、立即执行操作统一记录操作日志（entityType: scheduledTask）
 */

import { recordAudit } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册任务调度审计字段中文名
registerEntityFields('scheduledTask', {
  name: '任务名称',
  schedule: '调度规则',
  status: '状态'
})

// 定时任务列表（内存）
const mockTasks = [
  {
    id: 1,
    name: '爬虫商机抓取',
    schedule: '每日 02:00',
    lastRunTime: '2026-07-16 02:00:00',
    nextRunTime: '2026-07-17 02:00:00',
    status: '运行中'
  },
  {
    id: 2,
    name: '合同到期提醒',
    schedule: '每日 09:00',
    lastRunTime: '2026-07-16 09:00:00',
    nextRunTime: '2026-07-17 09:00:00',
    status: '运行中'
  },
  {
    id: 3,
    name: '拜访计划通知',
    schedule: '每日 08:30',
    lastRunTime: '2026-07-16 08:30:00',
    nextRunTime: '2026-07-17 08:30:00',
    status: '运行中'
  },
  {
    id: 4,
    name: '商机跟进逾期扫描',
    schedule: '每日 07:00',
    lastRunTime: '2026-07-16 07:00:00',
    nextRunTime: '2026-07-17 07:00:00',
    status: '已停止'
  },
  {
    id: 5,
    name: '数据备份',
    schedule: '每日 23:00',
    lastRunTime: '2026-07-16 23:00:00',
    nextRunTime: '2026-07-17 23:00:00',
    status: '异常'
  }
]

/** 当前时间戳（本地字符串，与既有 mock 一致） */
function now() {
  return new Date().toLocaleString('zh-CN')
}

/** 获取定时任务列表 */
export function getTaskListMock() {
  return mockTasks.map((t) => ({ ...t }))
}

/** 立即执行任务（记录操作日志，刷新上次执行时间） */
export function runTaskMock(id) {
  const task = mockTasks.find((t) => t.id === id)
  if (!task) throw new Error('任务不存在')
  task.lastRunTime = now()
  recordAudit({
    entityType: 'scheduledTask',
    entityId: task.id,
    entityName: task.name,
    action: 'action',
    summary: `手动立即执行任务「${task.name}」`
  })
  return true
}

/** 启动任务（状态变更为运行中，记录操作日志） */
export function startTaskMock(id) {
  const task = mockTasks.find((t) => t.id === id)
  if (!task) throw new Error('任务不存在')
  task.status = '运行中'
  recordAudit({
    entityType: 'scheduledTask',
    entityId: task.id,
    entityName: task.name,
    action: 'status',
    summary: `任务「${task.name}」状态变更为「运行中」`
  })
  return true
}

/** 停止任务（状态变更为已停止，记录操作日志） */
export function stopTaskMock(id) {
  const task = mockTasks.find((t) => t.id === id)
  if (!task) throw new Error('任务不存在')
  task.status = '已停止'
  recordAudit({
    entityType: 'scheduledTask',
    entityId: task.id,
    entityName: task.name,
    action: 'status',
    summary: `任务「${task.name}」状态变更为「已停止」`
  })
  return true
}
