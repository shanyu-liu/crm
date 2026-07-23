import request from '@/utils/http'

/** 任务监控概览指标 */
export interface MonitorOverview {
  /** 今日已执行任务数 */
  todayDone: number
  /** 今日应执行任务数 */
  todayTotal: number
  /** 近7天失败次数 */
  weekFailCount: number
  /** 连续失败任务数 */
  continuousFailTasks: number
}

/** 失败任务项 */
export interface FailedTask {
  id: number
  taskName: string
  lastFailTime: string
  /** 连续失败次数 */
  continuousFail: number
  lastError: string
}

/** 任务执行日志 */
export interface TaskLog {
  id: number
  taskName: string
  execTime: string
  /** 执行时长（秒） */
  duration: number
  /** 触发条件命中数 */
  hitCount: number
  /** 执行结果：成功/失败 */
  result: string
  /** 影响数据摘要 */
  affected: string
  /** 错误信息 */
  error: string
}

type PageData<T> = { list: T[]; pagination: { page: number; pageSize: number; total: number } }

/**
 * 获取任务监控概览指标
 * GET /admin/sys/task/monitor/overview
 */
export function getMonitorOverview() {
  return request.get<MonitorOverview>({ url: '/admin/sys/task/monitor/overview' })
}

/**
 * 获取失败任务列表
 * GET /admin/sys/task/monitor/failed
 */
export function getFailedTasks() {
  return request.get<FailedTask[]>({ url: '/admin/sys/task/monitor/failed' })
}

/**
 * 获取任务执行日志（分页）
 * GET /admin/sys/task/monitor/logs
 */
export function getTaskLogs(params?: {
  taskName?: string
  result?: string
  page?: number
  pageSize?: number
}) {
  return request.get<PageData<TaskLog>>({ url: '/admin/sys/task/monitor/logs', params })
}

/**
 * 手动重新执行任务
 * POST /admin/sys/task/monitor/rerun/:id
 */
export function rerunTask(logId: number) {
  return request.post({ url: `/admin/sys/task/monitor/rerun/${logId}` })
}
