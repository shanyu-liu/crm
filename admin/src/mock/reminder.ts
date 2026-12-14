// @ts-nocheck
/**
 * 待办提醒 Mock 数据（事件驱动生成）
 * - 工作台与「待办提醒」页面共用同一份数据源
 * - 商机转招投标、费用承诺开票/回款到期、证照到期、拜访布置等事件通过 addReminderMock 追加待办
 */

import { recordAudit, recordUpdate, registerAuditReadGuard, SYSTEM_OPERATOR } from './auditLog'
// 人员 ID 对齐与工号反查：organization 不 import 任何业务模块，无循环依赖
import { alignPersonIdsByName, getUserCodeByIdMock, uniqueUserIdByName } from './organization'
import { currentUser, isSuperAdmin } from './currentUser'
import { currentUserCanAccessData } from './currentDataScope'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
import { isFeedbackCompletedSource } from '@/utils/reminderFeedbackSource'

/** 相对今天偏移 offset 天的日期时间（YYYY-MM-DD HH:mm），演示种子据此在任何日期打开都分布在逾期/今天/之后 */
export function relativeDateTime(offset: number, time = '18:00') {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return `${ymd} ${time}`
}

// status：1待处理 2已完成 4已作废（待办不提供忽略，3 已停用）
// priority：high 高 / medium 中 / normal 普通
// id=1/5/6/8 种子已移除：类型为「标书任务」「商机跟进」「投标文件审核」，没有业务事件会生成这几类待办。
// id=2「审批任务」种子已移除：审批统一进工作台审批页签，读取各业务审批来源，不再以待办形式出现
const mockReminders = [
  {
    id: 3,
    type: '费用处理',
    // 项目 2 下的招标代理费（费用 id=12，FY-202607-0012-7）：按 remindPromisedInvoice 的生成规则——
    // 系统派发给费用申请人，截止为承诺开票日 18:00；sourceTodoId 是该规则的去重/关闭标记
    sourceType: 'biddingFeeInvoice',
    sourceId: 12,
    sourceTodoId: 12,
    content: '招标代理费「FY-202607-0012-7」承诺 2026-07-20 提供发票，请按时跟进',
    project: '中石化华东智慧管网数字化项目',
    deadline: '2026-07-20 18:00',
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'medium',
    status: 1,
    // 与承诺开票规则生成的待办同一跳转（biddingFee remindPromisedInvoice）
    path: '/bidding/fee',
    createTime: '2026-08-06 10:00:00'
  },
  {
    id: 4,
    type: '到期预警',
    // 项目 4 下的履约保证金（费用 id=13）
    sourceType: 'biddingFeeRefund',
    sourceId: 13,
    // 来源单据标记：延期审批通过时按 (biddingFeeRefund, 13) 关闭本条再派新日期的待办
    sourceTodoId: 13,
    content: '履约保证金「FY-202607-0013-6」已逾期，需催办退还',
    project: '南京地铁5号线综合监控系统集成',
    deadline: '2026-08-08 17:00',
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 5,
    assigneeName: '王强',
    ccIds: [1],
    priority: 'high',
    status: 1,
    // 与回款延期规则生成的待办同一跳转
    path: '/bidding/fee',
    createTime: '2026-08-04 09:00:00'
  },
  {
    id: 7,
    type: '二次分配',
    // 按 convertToBiddingMock 的生成规则：来源为已转招投标、立项「待分配」的商机 #40，派给商机负责人；
    // 指定投标负责人时按 (opportunity, 40) + 文案「待指定投标负责人」自动关闭
    sourceType: 'opportunity',
    sourceId: 40,
    content: '「西南区域数字化建设项目04」商机已转招投标，待指定投标负责人',
    project: '西南区域数字化建设项目04',
    deadline: '2026-08-22 18:00',
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 209,
    assigneeName: '王强',
    ccIds: [],
    priority: 'high',
    status: 1,
    path: '/bidding/assign-owner',
    createTime: '2026-08-06 09:30:00'
  },
  // ——— 以下为超管名下的演示待办：按各类生成规则构造，来源指向真实记录，截止时间相对今天推算 ———
  // 二次分配：来源为「招投标立项分配」中待分配、负责人为超管的商机（同 convertToBiddingMock 文案与跳转）
  // 来源商机须在种子终态仍是「已转招投标·待分配」：商机侧兜底对账会关闭已分配/已立项/已作废的同类待办。
  // #54/#908/#317 都是 stage=4 且不会被 index%3 轮换成「已分配」，招投标种子也没有项目指向它们
  ...[
    [54, '西南区域数字化建设项目18', 0, '17:00'],
    [908, '线索判重-政务数据项目', -1, '18:00'],
    [215, '华能集团山东发电公司-紧密型项目-发电机组远程诊断平台', 1, '18:00'],
    [317, '港口设备智能化项目', 3, '12:00']
  ].map(([oppId, name, offset, time], i) => ({
    id: 20 + i,
    type: '二次分配',
    sourceType: 'opportunity',
    sourceId: oppId,
    content: `「${name}」商机已转招投标，待指定投标负责人`,
    project: name,
    deadline: relativeDateTime(offset, time),
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'high',
    status: 1,
    path: '/bidding/assign-owner',
    createTime: `${relativeDateTime(offset - 2, '09:00')}:00`
  })),
  {
    id: 24,
    type: '费用处理',
    // 费用 #7 招标代理费：承诺开票日固定 2026-07-31，按 remindPromisedInvoice 规则截止为承诺日 18:00
    sourceType: 'biddingFeeInvoice',
    sourceId: 7,
    sourceTodoId: 7,
    content: '招标代理费「FY-202606-0007-5」承诺 2026-07-31 提供发票，请按时跟进',
    project: '省人民医院智慧病房信息化建设',
    deadline: '2026-07-31 18:00',
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'medium',
    status: 1,
    path: '/bidding/fee',
    createTime: '2026-07-10 10:00:00'
  },
  {
    id: 25,
    type: '到期预警',
    // 费用 #11 履约保证金（审批通过）：同回款延期规则的待办文案与来源标记
    sourceType: 'biddingFeeRefund',
    sourceId: 11,
    sourceTodoId: 11,
    content: `履约保证金「FY-202606-0011-9」预计 ${relativeDateTime(2).slice(0, 10)} 回款，请按时跟进`,
    project: '扬州港智慧港口调度系统',
    deadline: relativeDateTime(2),
    assigner: '系统提醒',
    assignerId: null,
    assigneeId: 1,
    assigneeName: '超级管理员',
    ccIds: [],
    priority: 'medium',
    status: 1,
    path: '/bidding/fee',
    createTime: `${relativeDateTime(-5, '09:00')}:00`
  }
  // 无合同报备的补签待办不写静态种子：由 blankDraftApproval 的计划对账按报备记录派发，写死会与对账结果重复
]

// 历史状态样本一律克隆生成，不改写原种子：原种子是超管名下各小类的待处理演示数据，
// 直接改状态会让「二次分配」「费用回款」等小类在工作台整类消失
const historicalReminderSamples = mockReminders.filter((reminder) => reminder.status === 1)
for (let index = 0; index < 10; index += 1) {
  const source = historicalReminderSamples[index % historicalReminderSamples.length]
  mockReminders.push({
    ...structuredClone(source),
    id: 1200 + index,
    content: `${source.content}（历史完成记录${index + 1}）`,
    sourceTodoId: 12000 + index,
    status: 2,
    deadline: relativeDateTime(-index - 1),
    createTime: `${relativeDateTime(-index - 2, '08:30')}:00`
  })
}
for (let index = 0; index < 10; index += 1) {
  const source = historicalReminderSamples[index % historicalReminderSamples.length]
  mockReminders.push({
    ...structuredClone(source),
    id: 1000 + index,
    content: `${source.content}（历史处理记录${index + 1}）`,
    sourceTodoId: 10000 + index,
    // 待办不提供忽略：历史处理样本统一为已完成
    status: 2,
    deadline: relativeDateTime(-index - 1),
    createTime: `${relativeDateTime(-index - 2, '09:00')}:00`
  })
}
const voidedReminderCount = mockReminders.filter((reminder) => reminder.status === 4).length
for (let index = voidedReminderCount; index < 10; index += 1) {
  const source = historicalReminderSamples[(index + 10) % historicalReminderSamples.length]
  mockReminders.push({
    ...structuredClone(source),
    id: 1100 + index,
    content: `${source.content}（业务已关闭历史记录${index + 1}）`,
    sourceTodoId: 11000 + index,
    status: 4,
    deadline: relativeDateTime(-index - 2),
    createTime: `${relativeDateTime(-index - 3, '09:30')}:00`
  })
}

const reminderCustomerResolvers = new Map()
const reminderAccessGuards = new Map()

/** 为待办及其操作日志登记关联业务的访问权限。 */
export function registerReminderAccessGuard(sourceType, resolveAccess) {
  reminderAccessGuards.set(sourceType, resolveAccess)
}

function getReminderSourceAccess(reminder) {
  // 第二个参数传整条提醒：来源可按子项（如拜访待办的 sourceTodoId）细分权限，只用 sourceId 的守卫不受影响
  return reminderAccessGuards.get(reminder?.sourceType)?.(reminder.sourceId, reminder) ?? 'editable'
}

function canAccessReminderAssignee(reminder) {
  if (reminder.assigneeAccountOnly) {
    const user = currentUser()
    // 认人只按编号：账号编号一致即本人，不再比对姓名
    return (
      Number(user.accountId) === 1 ||
      (reminder.assigneeId != null && Number(user.accountId) === Number(reminder.assigneeId))
    )
  }
  return currentUserCanAccessData(reminder.assigneeId ?? uniqueUserIdByName(reminder.assigneeName))
}

/**
 * 完成/忽略只认处理人本人（上级只能查看）；超级管理员可代为处理。
 * 处理人编号无法确认（重名或档案查无此人）时，由派发人本人处理，避免待办无人能关
 */
function isReminderHandler(reminder) {
  if (reminder.assigneeAccountOnly) return canAccessReminderAssignee(reminder)
  if (isSuperAdmin()) return true
  const me = currentUser()
  if (me.id == null) return false
  const handlerId = reminder.assigneeId ?? uniqueUserIdByName(reminder.assigneeName)
  if (handlerId != null) return Number(handlerId) === Number(me.id)
  // 处理人编号无法确认：改由派发人本人处理（派发人同样只认编号）
  return reminder.assignerId != null && Number(reminder.assignerId) === Number(me.id)
}

registerAuditReadGuard('reminder', (id) => {
  const reminder = mockReminders.find((item) => item.id === Number(id))
  return (
    getReminderSourceAccess(reminder) !== 'hidden' &&
    (!reminder?.assigneeAccountOnly || canAccessReminderAssignee(reminder))
  )
})

/** 注册待办来源对应的真实客户单位查找器；项目/主体名称不会被用作客户单位兜底 */
export function registerReminderCustomerResolver(sourceTypes, resolver) {
  if (typeof resolver !== 'function') return
  for (const sourceType of sourceTypes) reminderCustomerResolvers.set(sourceType, resolver)
}

// 处理人与派发人 ID 都按姓名对齐真实用户档案：种子里编号与姓名是两条独立写法
// （如 assigneeId:4 配「李娜」，而档案 id=4 是王五），不对齐会让「我负责」「我指派」按编号过滤时认错人。
// 派发人只存真人姓名或「系统提醒」：「系统提醒」反查不到档案，assignerId 保持 null
alignPersonIdsByName(mockReminders, [
  ['assigneeId', 'assigneeName'],
  ['assignerId', 'assigner']
])

let nextReminderId = 100

// 待办类型合法集合：只列有业务事件生成的类型。
// 「商机跟进」「线索分配」「标书任务」「投标文件审核」没有任何事件生成，已删除；未登记类型归为「其他」
const REMINDER_TYPES = [
  '二次分配',
  '费用处理',
  '到期预警',
  '拜访待办',
  '跟进提醒',
  '质疑回复',
  '改进措施'
]
const OTHER_REMINDER_TYPE = '其他'

/** 待办状态中文名 */
const REMINDER_STATUS_MAP = { 1: '待处理', 2: '已完成', 4: '已作废' }

/** 待办优先级中文名 */
const REMINDER_PRIORITY_MAP = { high: '高', medium: '中', normal: '普通' }

// 注册审计字段中文名：未注册的字段 diffFields 会静默跳过，等于改了不记
registerEntityFields(
  'reminder',
  {
    type: '待办类型',
    content: '待办内容',
    project: '关联项目',
    deadline: '截止时间',
    assigner: '派发人',
    assigneeName: '负责人',
    priority: '优先级',
    status: '待办状态'
  },
  { enumMaps: { status: REMINDER_STATUS_MAP, priority: REMINDER_PRIORITY_MAP } }
)

/**
 * 给待办补处理人工号
 *
 * 读取时派生而非落种子快照：工号由 (前缀,id,创建时间) 纯函数派生且生成后不可改，反查恒等于现值；
 * 而待办可改派处理人，落快照会在改派后静默过期。返回浅拷贝，不写回 mockReminders 种子。
 * 处理人为空（系统提醒类待办）时反查得空串，与 assigneeName 的空值口径一致。
 */
function withReminderAssigneeCode(r) {
  if (!r) return r
  return { ...r, assigneeCode: r.assigneeAccountOnly ? '' : getUserCodeByIdMock(r.assigneeId) }
}

/**
 * 待办扫描器：按时间窗口派发的待办（如证照到期）没有触发事件，读列表前统一扫描一次。
 * 业务模块在自身顶层注册，本模块不 import 业务模块，避免循环依赖
 */
const reminderScanners = []
/** 是否处于列表读取前的扫描阶段（此时派发的待办操作人记系统） */
let scanningReminders = false

/**
 * 注册待办扫描器（读取待办列表前调用）
 * @param scanner 无参函数，内部自行判定窗口并调用 addReminderMock 派发
 */
export function registerReminderScanner(scanner) {
  if (typeof scanner === 'function') reminderScanners.push(scanner)
}

/** 带抄送人的费用待办来源：延期通过后的回款提醒、超期反馈通过后的抄送通知 */
const FEE_CC_SOURCES = ['biddingFeeRefund', 'biddingFeeOverdue']

/** 待办提醒列表（按状态/类型/优先级筛选，默认返回全部并按创建时间倒序） */
export function getReminderListMock(params = {}) {
  const { type, status, priority } = params || {}
  // 扫描期间派发的待办是系统定时生成，日志操作人记「系统」而不是恰好打开工作台的人
  scanningReminders = true
  try {
    reminderScanners.forEach((scan) => scan())
  } finally {
    scanningReminders = false
  }
  const userId = currentUser().id
  let list = mockReminders.filter(
    (r) =>
      r.type !== '合同归档' &&
      getReminderSourceAccess(r) !== 'hidden' &&
      (isFeeRefundCc(r, userId) || canAccessReminderAssignee(r))
  )
  if (type) list = list.filter((r) => r.type === type)
  if (params.includeVoided === true || String(params.includeVoided) === 'true') {
    list = list.filter(
      (r) =>
        r.status === 1 ||
        r.status === 4 ||
        (isFeeRefundCc(r, userId) && !r.replacedFeeRefundReminder)
    )
  } else if (status) list = list.filter((r) => r.status === Number(status))
  if (priority) list = list.filter((r) => r.priority === priority)
  list.sort((a, b) => b.createTime.localeCompare(a.createTime))
  return list.map((r) => {
    const resolveCustomerName = reminderCustomerResolvers.get(r.sourceType)
    const customerName = r.customerName || (resolveCustomerName ? resolveCustomerName(r) : '') || ''
    return {
      ...withReminderAssigneeCode(r),
      customerName,
      ...(FEE_CC_SOURCES.includes(r.sourceType) ? { copiedToMe: isFeeRefundCc(r, userId) } : {}),
      ...(isFeeRefundCc(r, userId) || getReminderSourceAccess(r) === 'read-only'
        ? { readOnly: true }
        : {}),
      displayStatus: REMINDER_STATUS_MAP[r.status] || '待处理'
    }
  })
}

function isFeeRefundCc(reminder, userId) {
  return (
    userId != null &&
    FEE_CC_SOURCES.includes(reminder.sourceType) &&
    reminder.assigneeId !== userId &&
    reminder.ccIds?.includes(userId)
  )
}

/**
 * 当前用户是否是某条费用回款待办或超期反馈抄送通知的抄送人（只读判断，不放开任何写操作）
 * 费用详情及其子记录的读取接口据此对抄送人放行，数据范围之外也能查看。
 * @param {number|string} feeId 费用记录 id
 */
export function isCurrentUserFeeRefundCc(feeId) {
  const userId = currentUser().id
  return mockReminders.some((r) => Number(r.sourceId) === Number(feeId) && isFeeRefundCc(r, userId))
}

/** 系统自动派发的待办派发人统一为「系统提醒」，不对应人员档案 */
const SYSTEM_ASSIGNER = '系统提醒'

/**
 * 手动完成/忽略前的守卫：只有待处理的待办可操作，且只有处理人本人能操作
 * （指派人、抄送人只能查看）。处理人编号缺失的存量数据按姓名比对
 * @param action 动作名，用于报错文案
 */
function assertReminderOperable(reminder, action) {
  if (
    isFeeRefundCc(reminder, currentUser().id) ||
    getReminderSourceAccess(reminder) !== 'editable'
  ) {
    throw new Error('无权处理该待办')
  }
  if (reminder.status !== 1) {
    throw new Error(`该待办${REMINDER_STATUS_MAP[reminder.status] || '已处理'}，不能重复${action}`)
  }
  if (!isReminderHandler(reminder)) {
    throw new Error(`仅待办处理人可${action}该待办`)
  }
  // 靠业务反馈关闭的待办不能手动关：手动关掉不会走业务联动（如保证金超期不会作废去重键，本轮超期就再也不派提醒）
  if (isFeedbackCompletedSource(reminder.sourceType)) {
    throw new Error(`该待办需提交对应业务反馈后自动关闭，不能手动${action}`)
  }
}

/**
 * 以系统身份执行扫描：期间派发的待办日志操作人记「系统」
 * 供业务动作内顺带补派待办时使用（如超期反馈审批通过后立即补派跟进待办）
 */
export function runReminderScanAsSystem(fn) {
  const prev = scanningReminders
  scanningReminders = true
  try {
    return fn()
  } finally {
    scanningReminders = prev
  }
}

/** 标记待办已完成（仅处理人可操作，已完成/已作废的不能重复操作） */
export function completeReminderMock(id) {
  const reminder = mockReminders.find((r) => r.id === id)
  if (!reminder) throw new Error('待办不存在')
  assertReminderOperable(reminder, '完成')
  const beforeStatus = reminder.status
  reminder.status = 2
  // 记录状态变更操作日志（用户在工作台手动勾选完成）
  recordAudit({
    entityType: 'reminder',
    entityId: id,
    entityName: reminder.content,
    action: 'status',
    summary: `待办状态由「${REMINDER_STATUS_MAP[beforeStatus] || beforeStatus}」变更为「已完成」`,
    before: { status: beforeStatus },
    after: { status: reminder.status }
  })
  return true
}

/**
 * 关闭符合条件的待处理待办（供业务事件解决后调用，避免僵尸待办堆积）
 * @param matcher 命中判定函数，仅对 status===1（待处理）的待办生效
 * @param onResolve 可选，关闭时对待办做的附加改写（如作废去重键，让同一事件以后能重新派）
 * @param summary 可选，审计日志摘要（字符串，或按待办返回字符串的函数）；缺省为通用的「关联业务事件已处理」
 * @returns 被关闭的待办数量
 */
export function resolveRemindersMock(matcher, onResolve, summary) {
  let count = 0
  mockReminders.forEach((r) => {
    if (r.status === 1 && matcher(r)) {
      const beforeStatus = r.status
      r.status = 2
      if (typeof onResolve === 'function') onResolve(r)
      count++
      // 逐条记录：业务事件自动关闭待办也是状态变更，不记会让待办凭空消失。
      // 联动自动关闭不是登录人的操作，操作人记系统
      recordAudit({
        entityType: 'reminder',
        entityId: r.id,
        entityName: r.content,
        action: 'status',
        summary:
          (typeof summary === 'function' ? summary(r) : summary) ||
          '关联业务事件已处理，待办自动关闭为「已完成」',
        before: { status: beforeStatus },
        after: { status: r.status },
        operator: SYSTEM_OPERATOR
      })
    }
  })
  return count
}

/**
 * 是否存在符合条件的待处理待办（供业务事件补派待办前判重，避免重复派发）
 * @param matcher 命中判定函数，仅对 status===1（待处理）的待办生效
 */
export function hasPendingReminderMock(matcher) {
  return mockReminders.some((r) => r.status === 1 && matcher(r))
}

/**
 * 追加一条待办提醒（供业务事件调用，事件驱动生成）
 * @param data 待办字段（type/content/project/deadline/assigner/assigneeId/assigneeName/priority/path）
 */
export function addReminderMock(data = {}) {
  // 按「来源类型 + 来源单据」去重：同一来源单据只保留一条待处理待办（与关闭时的标记同口径）
  if (data.sourceType && data.sourceTodoId != null) {
    const existing = findReminderBySourceMock(data.sourceType, data.sourceTodoId)
    if (existing) return existing
  }
  const now = nowDateTime()
  const assigner = data.assigner || SYSTEM_ASSIGNER
  const assigneeName = data.assigneeName || ''
  const newReminder = {
    id: nextReminderId++,
    type: REMINDER_TYPES.includes(data.type) ? data.type : OTHER_REMINDER_TYPE,
    content: data.content || '',
    project: data.project || '',
    deadline: data.deadline || now,
    assigner,
    // 编号与姓名成对：调用方只给姓名时按档案姓名补编号，「我负责」「我指派」按编号过滤才认得到人
    assignerId:
      data.assignerId ?? (assigner === SYSTEM_ASSIGNER ? null : uniqueUserIdByName(assigner)),
    assigneeId: data.assigneeId ?? uniqueUserIdByName(assigneeName),
    assigneeName,
    ...(data.assigneeAccountOnly ? { assigneeAccountOnly: true } : {}),
    ccIds: Array.isArray(data.ccIds) ? data.ccIds : [],
    priority: ['high', 'medium', 'normal'].includes(data.priority) ? data.priority : 'normal',
    status: 1,
    path: data.path || '',
    // 溯源字段：标识待办来自哪条业务记录的哪个子项，供反馈回写定位
    sourceType: data.sourceType || '',
    sourceId: data.sourceId ?? null,
    sourceTodoId: data.sourceTodoId ?? null,
    // 去重键：同一业务事件只派一次（如证照 id + 截止日），处理过的待办也算派过
    sourceKey: data.sourceKey || '',
    createTime: now
  }
  mockReminders.unshift(newReminder)
  // 记录新增操作日志（data 摊平成字段级明细，日志里可见派发了什么待办）
  recordAudit({
    entityType: 'reminder',
    entityId: newReminder.id,
    entityName: newReminder.content,
    action: 'create',
    summary: `派发${newReminder.type}待办${newReminder.assigneeName ? `给「${newReminder.assigneeName}」` : ''}`,
    data: newReminder,
    // 待办只由业务事件派发，没有手工新增入口；扫描阶段（定时窗口）派发的操作人记系统，
    // 其余由用户动作顺带触发的（审批通过、转招投标等）记当前登录人
    createMethod: '系统自动生成',
    operator: scanningReminders ? SYSTEM_OPERATOR : undefined
  })
  return newReminder
}

/**
 * 判断某个去重键是否已派过待办（不限状态：已完成/已作废的也算，避免处理后又重新派）
 * @param sourceKey 去重键
 */
export function hasReminderBySourceKeyMock(sourceKey) {
  return !!sourceKey && mockReminders.some((r) => r.sourceKey === sourceKey)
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
  const beforeStatus = reminder.status
  reminder.status = 2
  // 记录状态变更操作日志（来源业务子项已反馈/废弃/删除时联动关闭，操作人记系统）
  recordAudit({
    entityType: 'reminder',
    entityId: reminder.id,
    entityName: reminder.content,
    action: 'status',
    summary: '来源业务子项已处理，待办联动关闭为「已完成」',
    before: { status: beforeStatus },
    after: { status: reminder.status },
    operator: SYSTEM_OPERATOR
  })
  return true
}

/**
 * 延期审批通过、按新日期重派前，把该费用已有的回款待办标记为「已被新日期替换」。
 * 抄送人的历史视图不再显示被替换的旧日期待办；未确认金额归 0 关闭的待办不打此标记，抄送人仍可查看。
 * @param {number} feeId 费用记录 id（即回款待办的 sourceTodoId）
 */
export function markFeeRefundRemindersReplacedMock(feeId) {
  mockReminders.forEach((row) => {
    if (row.sourceType === 'biddingFeeRefund' && row.sourceTodoId === feeId) {
      row.replacedFeeRefundReminder = true
    }
  })
}

/** 作废审批通过后将相关处理人待办改为已作废，并保留在工作台可查看的历史状态。 */
export function voidRemindersBySourceMock(sourceType, sourceId) {
  const id = Number(sourceId)
  let count = 0
  mockReminders.forEach((r) => {
    if (r.sourceType !== sourceType || Number(r.sourceId) !== id || r.status !== 1) return
    const before = r.status
    r.status = 4
    count++
    recordAudit({
      entityType: 'reminder',
      entityId: r.id,
      entityName: r.content,
      action: 'status',
      summary: '关联业务已作废，待办状态变更为「已作废」',
      before: { status: before },
      after: { status: 4 }
    })
  })
  return count
}

/**
 * 按来源子项 ID 作废单条待办（复盘改进措施、开标质疑的 sourceId 是项目 ID，需用 sourceTodoId 精确匹配）。
 * @param sourceType 待办来源类型
 * @param sourceTodoId 来源子项 ID
 * @param summary 待办日志摘要，默认按改进措施作废记
 */
export function voidReminderBySourceTodoMock(
  sourceType: string,
  sourceTodoId: number | string,
  summary: string = '关联改进措施已作废，待办状态变更为「已作废」'
): boolean {
  const reminder = mockReminders.find(
    (row) =>
      row.status === 1 &&
      row.sourceType === sourceType &&
      Number(row.sourceTodoId) === Number(sourceTodoId)
  )
  if (!reminder) return false
  const before = reminder.status
  reminder.status = 4
  recordAudit({
    entityType: 'reminder',
    entityId: reminder.id,
    entityName: reminder.content,
    action: 'status',
    summary,
    before: { status: before },
    after: { status: 4 },
    operator: SYSTEM_OPERATOR
  })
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
  // assigneeId 不进白名单：在下方随改派成对处理
  const ALLOWED = ['content', 'project', 'deadline', 'assigneeName', 'priority']
  // 改动前快照必须在赋值之前取：reminder 是同一对象引用，赋值后旧值就没了
  const before = { ...reminder }
  ALLOWED.forEach((key) => {
    if (patch[key] !== undefined) reminder[key] = patch[key]
  })
  // 改派时编号随姓名一起改，否则新处理人在「我负责」里看不到
  if (patch.assigneeName !== undefined) {
    reminder.assigneeId = patch.assigneeId ?? uniqueUserIdByName(reminder.assigneeName)
  }
  // 业务子项变更顺带同步，非用户直接保存待办：无变化不记（引擎默认 keepEmpty 会刷出空日志）
  recordUpdate(
    'reminder',
    reminder.id,
    reminder.content,
    before,
    { ...reminder },
    { keepEmpty: false }
  )
  return true
}

// 登记基线：待办由业务事件派发，派发后的状态流转都有真实日志，无需反推动作链
registerAuditBaseline('reminder', {
  records: () => mockReminders,
  id: (r) => r.id,
  name: (r) => r.content,
  operator: (r) => r.assigner,
  time: (r) => r.createTime,
  // 与全项目其它实体口径一致取 '系统'；种子 assigner 全部非空，此兜底实际不触发
  fallbackOperator: '系统',
  summary: (r) => `派发${r.type}待办${r.assigneeName ? `给「${r.assigneeName}」` : ''}`
})
