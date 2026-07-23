import request from '@/utils/http'

/** 定时任务数据结构 */
export interface ScheduledTask {
  id: number
  /** 任务名称 */
  name: string
  /** 调度规则（如：每日 02:00） */
  schedule: string
  /** 上次执行时间 */
  lastRunTime: string
  /** 下次执行时间 */
  nextRunTime: string
  /** 状态：运行中 / 已停止 / 异常 */
  status: string
}

/**
 * 获取定时任务列表
 * GET /admin/sys/task-scheduler/list
 */
export function getTaskList() {
  return request.get<ScheduledTask[]>({ url: '/admin/sys/task-scheduler/list' })
}

/**
 * 立即执行任务
 * POST /admin/sys/task-scheduler/run/:id
 * @param id 任务 ID
 */
export function runTask(id: number) {
  return request.post({ url: `/admin/sys/task-scheduler/run/${id}` })
}

/**
 * 启动任务
 * POST /admin/sys/task-scheduler/start/:id
 * @param id 任务 ID
 */
export function startTask(id: number) {
  return request.post({ url: `/admin/sys/task-scheduler/start/${id}` })
}

/**
 * 停止任务
 * POST /admin/sys/task-scheduler/stop/:id
 * @param id 任务 ID
 */
export function stopTask(id: number) {
  return request.post({ url: `/admin/sys/task-scheduler/stop/${id}` })
}
