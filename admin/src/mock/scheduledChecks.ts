// @ts-nocheck
/**
 * 系统定时检查统一入口（原型无定时任务，以「读取即检查」模拟）
 *
 * 需求正文写的「系统定时检查」——线索/商机超时释放、合同到期线索、证照到期提醒、开标提醒——
 * 由各业务模块在顶层注册到这里，mock 层在读取待办、读取线索/商机/合同/证照/招投标等相关列表时
 * 统一调用 runScheduledChecksMock()：任一相关读取都会跑全部检查，检查时机不再依赖打开某个特定页面。
 *
 * 触发点：
 *   1) 读取待办列表前（注册为 reminder 扫描器）；
 *   2) 读取 SCHEDULED_CHECK_READ_PATHS 中的列表接口前（mock 注册表的读取前钩子）。
 *
 * 依赖只有 reminder 与 mock 注册表（都不 import 业务模块），业务模块顶层注册不会引入循环依赖。
 * 各检查自身的判定与幂等去重不在这里处理，本模块只决定调用时机。
 */
import { registerReminderScanner, runReminderScanAsSystem } from './reminder'
import { registerMockBeforeRead } from '@/utils/http/mockRegistry'

/** 读取前触发一轮定时检查的列表接口：线索/商机（含公海池、分配页）、收入合同、证照、招投标 */
export const SCHEDULED_CHECK_READ_PATHS = [
  '/admin/crm/clue/list',
  '/admin/crm/clue/pending',
  '/admin/crm/clue-sea/list',
  '/admin/crm/opportunity/list',
  '/admin/crm/opportunity-sea/list',
  '/admin/crm/opportunity-assign/pending',
  '/admin/crm/contract/list',
  '/admin/crm/credit/license/list',
  '/admin/crm/bidding/list'
]

/** 已注册的定时检查（按注册顺序执行） */
const scheduledChecks = []
/** 防重入：某项检查内部读取列表时不再递归触发整轮检查 */
let running = false
/** 最近一轮检查中各项抛出的错误（不静默吞掉：供探针与排查读取，每轮开始时清空） */
let lastErrors = []

/**
 * 最近一轮定时检查中失败的检查项
 * @returns {Array<{ check: string, message: string }>} check 为检查函数名（匿名函数为注册序号）
 */
export function getScheduledCheckErrorsMock() {
  return lastErrors.map((e) => ({ ...e }))
}

/**
 * 注册一项系统定时检查（业务模块顶层调用一次，重复注册同一函数只算一次）
 * @param check 无参函数，内部自行判定规则是否启用、哪些记录需要处理
 */
export function registerScheduledCheck(check) {
  if (typeof check === 'function' && !scheduledChecks.includes(check)) scheduledChecks.push(check)
}

/**
 * 执行一轮系统定时检查：逐项执行，单项失败不阻断其余检查与本次读取。
 * 以系统身份执行：期间派发的待办日志操作人记「系统」，不记恰好打开页面的人
 * @returns 本轮实际执行成功的检查项数；重入时返回 0
 */
export function runScheduledChecksMock() {
  if (running) return 0
  running = true
  lastErrors = []
  try {
    return runReminderScanAsSystem(() => {
      let count = 0
      scheduledChecks.forEach((check, index) => {
        try {
          check()
          count++
        } catch (error) {
          // 单项失败不阻断其余检查与本次读取，但记录下来（getScheduledCheckErrorsMock 可读），不静默吞掉
          lastErrors.push({
            check: check.name || `#${index + 1}`,
            message: String(error?.stack || error?.message || error)
          })
        }
      })
      return count
    })
  } finally {
    running = false
  }
}

// 读取待办列表前跑一轮（reminder 的扫描阶段本就以系统身份执行）
registerReminderScanner(runScheduledChecksMock)
// 读取相关列表前跑一轮
registerMockBeforeRead(SCHEDULED_CHECK_READ_PATHS, runScheduledChecksMock)
