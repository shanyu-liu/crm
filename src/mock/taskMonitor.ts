// @ts-nocheck
/**
 * 任务监控 Mock 数据（概览指标 + 失败任务 + 执行日志）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

// 失败任务列表（连续失败达3次高优先级提示）
const mockFailedTasks = [
  {
    id: 1,
    taskName: '爬虫抓取任务',
    lastFailTime: '2026-07-08 02:00:12',
    continuousFail: 3,
    lastError: '目标平台登录超时，连接被拒绝'
  },
  {
    id: 2,
    taskName: '合同到期生成商机',
    lastFailTime: '2026-07-08 01:30:05',
    continuousFail: 1,
    lastError: '公海池写入失败，数据库连接异常'
  },
  {
    id: 3,
    taskName: '招标信息同步',
    lastFailTime: '2026-07-09 03:15:20',
    continuousFail: 5,
    lastError: '爬虫源返回验证码，抓取被拦截'
  },
  {
    id: 4,
    taskName: '资质证照到期扫描',
    lastFailTime: '2026-07-09 07:20:08',
    continuousFail: 2,
    lastError: '证照有效期字段解析异常，日期格式不合法'
  },
  {
    id: 5,
    taskName: '企业资信评分刷新',
    lastFailTime: '2026-07-09 06:10:33',
    continuousFail: 4,
    lastError: '财务数据缺失，评分模型计算超时'
  },
  {
    id: 6,
    taskName: '投标保证金退还提醒',
    lastFailTime: '2026-07-08 23:45:11',
    continuousFail: 1,
    lastError: '短信网关响应超时，通知发送失败'
  },
  {
    id: 7,
    taskName: '客户拜访周报汇总',
    lastFailTime: '2026-07-09 05:30:00',
    continuousFail: 3,
    lastError: '报表服务不可用，聚合查询失败'
  }
]

// 执行日志
const mockLogs = [
  {
    id: 1,
    taskName: '合同到期提醒',
    execTime: '2026-07-08 01:00:03',
    duration: 2,
    hitCount: 3,
    result: '成功',
    affected: '生成3条到期提醒待办',
    error: ''
  },
  {
    id: 2,
    taskName: '合同到期生成商机',
    execTime: '2026-07-08 01:30:05',
    duration: 1,
    hitCount: 1,
    result: '失败',
    affected: '',
    error: '公海池写入失败，数据库连接异常'
  },
  {
    id: 3,
    taskName: '拜访计划提醒',
    execTime: '2026-07-08 08:00:01',
    duration: 1,
    hitCount: 2,
    result: '成功',
    affected: '通知2名拜访申请人',
    error: ''
  },
  {
    id: 4,
    taskName: '商机逾期预警',
    execTime: '2026-07-08 09:00:02',
    duration: 3,
    hitCount: 5,
    result: '成功',
    affected: '发送5条逾期提醒',
    error: ''
  },
  {
    id: 5,
    taskName: '爬虫抓取任务',
    execTime: '2026-07-08 02:00:12',
    duration: 30,
    hitCount: 0,
    result: '失败',
    affected: '',
    error: '目标平台登录超时，连接被拒绝'
  },
  {
    id: 6,
    taskName: '招标信息同步',
    execTime: '2026-07-09 03:15:20',
    duration: 45,
    hitCount: 0,
    result: '失败',
    affected: '',
    error: '爬虫源返回验证码，抓取被拦截'
  },
  {
    id: 7,
    taskName: '招标信息同步',
    execTime: '2026-07-08 03:15:10',
    duration: 38,
    hitCount: 12,
    result: '成功',
    affected: '同步12条招标公告至待审核商机',
    error: ''
  },
  {
    id: 8,
    taskName: '资质证照到期扫描',
    execTime: '2026-07-09 07:20:08',
    duration: 5,
    hitCount: 0,
    result: '失败',
    affected: '',
    error: '证照有效期字段解析异常，日期格式不合法'
  },
  {
    id: 9,
    taskName: '资质证照到期扫描',
    execTime: '2026-07-08 07:20:05',
    duration: 4,
    hitCount: 6,
    result: '成功',
    affected: '标记6项即将到期证照并通知负责人',
    error: ''
  },
  {
    id: 10,
    taskName: '企业资信评分刷新',
    execTime: '2026-07-09 06:10:33',
    duration: 60,
    hitCount: 0,
    result: '失败',
    affected: '',
    error: '财务数据缺失，评分模型计算超时'
  },
  {
    id: 11,
    taskName: '企业资信评分刷新',
    execTime: '2026-07-08 06:10:20',
    duration: 42,
    hitCount: 30,
    result: '成功',
    affected: '刷新30家企业资信评分',
    error: ''
  },
  {
    id: 12,
    taskName: '投标保证金退还提醒',
    execTime: '2026-07-08 23:45:11',
    duration: 2,
    hitCount: 0,
    result: '失败',
    affected: '',
    error: '短信网关响应超时，通知发送失败'
  },
  {
    id: 13,
    taskName: '投标保证金退还提醒',
    execTime: '2026-07-08 18:00:00',
    duration: 3,
    hitCount: 4,
    result: '成功',
    affected: '发送4条保证金退还提醒',
    error: ''
  },
  {
    id: 14,
    taskName: '客户拜访周报汇总',
    execTime: '2026-07-09 05:30:00',
    duration: 15,
    hitCount: 0,
    result: '失败',
    affected: '',
    error: '报表服务不可用，聚合查询失败'
  },
  {
    id: 15,
    taskName: '客户拜访周报汇总',
    execTime: '2026-07-07 05:30:00',
    duration: 12,
    hitCount: 18,
    result: '成功',
    affected: '汇总18名销售拜访记录生成周报',
    error: ''
  },
  {
    id: 16,
    taskName: '合同到期提醒',
    execTime: '2026-07-07 01:00:02',
    duration: 2,
    hitCount: 2,
    result: '成功',
    affected: '生成2条到期提醒待办',
    error: ''
  },
  {
    id: 17,
    taskName: '商机逾期预警',
    execTime: '2026-07-07 09:00:05',
    duration: 4,
    hitCount: 7,
    result: '成功',
    affected: '发送7条逾期提醒',
    error: ''
  },
  {
    id: 18,
    taskName: '拜访计划提醒',
    execTime: '2026-07-07 08:00:03',
    duration: 1,
    hitCount: 3,
    result: '成功',
    affected: '通知3名拜访申请人',
    error: ''
  },
  {
    id: 19,
    taskName: '爬虫抓取任务',
    execTime: '2026-07-07 02:00:15',
    duration: 28,
    hitCount: 9,
    result: '成功',
    affected: '抓取9条招标信息入库',
    error: ''
  },
  {
    id: 20,
    taskName: '公海池客户回收',
    execTime: '2026-07-08 22:00:00',
    duration: 6,
    hitCount: 11,
    result: '成功',
    affected: '回收11个超期未跟进客户至公海池',
    error: ''
  },
  {
    id: 21,
    taskName: '公海池客户回收',
    execTime: '2026-07-09 22:00:00',
    duration: 8,
    hitCount: 0,
    result: '失败',
    affected: '',
    error: '客户跟进状态锁冲突，事务回滚'
  }
]

mockFailedTasks.push(
  ...Array.from({ length: 3 }, (_, index) => ({
    ...mockFailedTasks[index],
    id: index + 8,
    taskName: ['合同风险扫描', '投标材料完整性检查', '客户数据同步'][index],
    lastFailTime: `2026-07-10 0${index + 1}:30:00`,
    continuousFail: index + 2,
    lastError: ['规则服务响应超时', '附件存储服务不可用', '外部数据源连接失败'][index]
  }))
)

mockLogs.push(
  ...Array.from({ length: 9 }, (_, index) => ({
    ...mockLogs[index % 12],
    id: index + 22,
    taskName: `${['商机提醒', '合同扫描', '资信同步'][index % 3]}任务场景${index + 1}`,
    execTime: `2026-07-10 ${String(index + 1).padStart(2, '0')}:00:00`,
    duration: index + 2,
    hitCount: index * 2,
    result: index % 3 === 2 ? '失败' : '成功',
    affected: index % 3 === 2 ? '' : `处理${index * 2}条业务数据`,
    error: index % 3 === 2 ? '演示任务依赖服务暂不可用' : ''
  }))
)

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 监控概览指标 */
export function getMonitorOverviewMock() {
  const todayTotal = 6
  const todayDone = mockLogs.filter((l) => l.execTime.startsWith('2026-07-08')).length
  const weekFailCount = mockLogs.filter((l) => l.result === '失败').length
  const continuousFailTasks = mockFailedTasks.filter((t) => t.continuousFail >= 3).length
  return { todayDone, todayTotal, weekFailCount, continuousFailTasks }
}

/** 失败任务列表（连续失败次数倒序） */
export function getFailedTasksMock() {
  return [...mockFailedTasks].sort((a, b) => b.continuousFail - a.continuousFail)
}

/** 执行日志列表 */
export function getTaskLogsMock(params = {}) {
  const { taskName, result, page = 1, pageSize = 20 } = params || {}
  let list = [...mockLogs].sort((a, b) => (a.execTime < b.execTime ? 1 : -1))
  if (taskName) list = list.filter((l) => l.taskName.includes(taskName))
  if (result) list = list.filter((l) => l.result === result)
  return paginate(list, page, pageSize)
}

/** 手动重跑任务：将对应日志标记为成功，恢复失败任务 */
export function rerunTaskMock(logId) {
  const log = mockLogs.find((l) => l.id === logId)
  if (!log) throw new Error('执行日志不存在')
  log.result = '成功'
  log.error = ''
  log.affected = log.affected || '手动重跑成功'
  // 恢复对应失败任务
  const failIndex = mockFailedTasks.findIndex((t) => t.taskName === log.taskName)
  if (failIndex !== -1) mockFailedTasks.splice(failIndex, 1)
  return true
}
