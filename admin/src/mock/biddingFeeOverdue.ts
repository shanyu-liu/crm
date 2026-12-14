// @ts-nocheck
/**
 * 投标保证金 / 履约保证金超期反馈
 * - 超期：保证金类、费用申请审批通过且已出款（投标保证金转来的履约保证金「无需出款」也算）、
 *   未作废未终止、预计回款时间已过、未确认金额 > 0（还款在途仍算未还）
 * - 超期后系统给费用申请人派「保证金超期」待办；申请人填写未还原因 + 下次提醒时间，提交财务审批
 * - 审批通过：关闭当前超期待办，到下次提醒时间再派跟进待办，循环直到超期解除；驳回须填意见，待办不关
 * - 审批通过同时抄送提交时所选的交付 / 市场人员（抄送通知生成即已完成，抄送人只读查看费用与反馈记录）
 * - 超期解除（还清 / 延期通过 / 作废 / 终止支付）后自动关闭该费用全部未处理的超期待办
 * - 费用数据由 biddingFee.ts 顶层注入（bindFeeOverdueSource），本模块不 import 它，避免循环依赖
 */
import { recordAudit, getAuditOperator } from './auditLog'
import {
  addReminderMock,
  hasReminderBySourceKeyMock,
  registerReminderScanner,
  resolveRemindersMock,
  runReminderScanAsSystem,
  isCurrentUserFeeRefundCc
} from './reminder'
import { assertActiveUser, assertApprover, currentUser } from './currentUser'
import { getNodeApprover } from './approverConfig'
import { uniqueUserIdByName } from './organization'
import { assertBiddingWritable } from './biddingEditGuard'
import { currentUserCanAccessData, assertCurrentUserCanAccessData } from './currentDataScope'
import { deriveVoidState } from './data/biddingVoid.store'
import { nowDateTime } from '@/utils/dataprocess/format'
import { FEE_EXTENSION_CC_ROLES, overdueFeedbackStatusText } from '@/api/biddingFee'

/** 审批流号段 590000（600000 起已被往来付款等占用） */
export const FEE_OVERDUE_FLOW_ID_BASE = 590000
/** 审批人配置流程键：财务审批节点 */
const FLOW_KEY = 'feeOverdue'
const NODE_NAME = '财务审批'
/** 待办来源类型：工作台按此弹费用详情抽屉 */
const SOURCE_TYPE = 'biddingFeeOverdue'
const FEE_PAGE_PATH = '/bidding/fee'
const BOND_FEE_TYPES = ['投标保证金', '履约保证金']
const REASON_MAX = 500

const FLOW_STATUS = { 待审核: '审批中', 通过: '审批通过', 驳回: '已退回', 已撤回: '已撤回' }
const NODE_RESULT = { 待审核: '审批中', 通过: '通过', 驳回: '退回', 已撤回: '撤回' }

/** 注入的费用数据源（biddingFee.ts 顶层调用 bindFeeOverdueSource 后才有值） */
let src = {
  getFees: () => [],
  biddingName: () => ''
}

/**
 * 挂到所属费用的操作日志：反馈单不是登记实体、也不改费用字段，明细手工列行。
 * 实体名「项目名-费用类型」与 biddingFee.ts feeAuditName 同口径
 * @param rows [field, label, before, after]
 */
function logFeeAction(fee, summary, rows) {
  const text = (v) => (v == null ? '' : String(v))
  recordAudit({
    entityType: 'biddingFee',
    entityId: fee.id,
    entityName: `${src.biddingName(fee)}-${fee.feeType ?? ''}`,
    action: 'action',
    summary,
    changes: rows
      .map(([field, label, b, a]) => ({ field, label, before: text(b), after: text(a) }))
      .filter((r) => r.before !== r.after)
  })
}

const mockFeedbacks = []
let nextFeedbackId = 1

/** 今天 YYYY-MM-DD（本地时区） */
function todayStr() {
  return nowDateTime().slice(0, 10)
}

/** 'YYYY-MM-DD' 相差天数（b − a），格式不对返回 0 */
function daysBetween(a, b) {
  const ms = (s) => {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : NaN
  }
  const d = Math.round((ms(b) - ms(a)) / 86400000)
  return Number.isFinite(d) ? d : 0
}

/** 款项已付出：出款成功，或投标保证金转来的履约保证金（无需出款，款项随原投标保证金付出） */
function paidOut(f) {
  if (f.applyStatus !== '审批通过') return false
  if (f.payoutStatus === '出款成功') return true
  return f.feeType === '履约保证金' && f.payoutStatus === '无需出款'
}

/** 费用当前是否超期 */
export function isFeeOverdue(f, today = todayStr()) {
  if (!f || !BOND_FEE_TYPES.includes(f.feeType) || !paidOut(f)) return false
  if (deriveVoidState('fee', f.id).voidStatus !== '正常') return false
  if (!f.expectedRefundDate || f.expectedRefundDate >= today) return false
  return (Number(f.unconfirmedAmount) || 0) > 0
}

/** 某费用的反馈记录（新的在前） */
export function getOverdueFeedbackListMock(feeId, { internal = false } = {}) {
  ensureSeeded()
  const fee = src.getFees().find((f) => f.id === Number(feeId))
  // 费用回款待办、超期反馈抄送通知的抄送人只读放行，其余仍按申请人的数据范围
  if (fee && !internal && !isCurrentUserFeeRefundCc(fee.id))
    assertCurrentUserCanAccessData(feeApplicantPersonId(fee), '费用记录')
  return mockFeedbacks
    .filter((r) => r.feeId === Number(feeId))
    .sort((a, b) => (a.applyTime < b.applyTime ? 1 : a.applyTime > b.applyTime ? -1 : b.id - a.id))
    .map((r) => ({ ...r, attachments: [...r.attachments] }))
}

/**
 * 本轮超期最近一条审批通过的反馈（决定下次跟进时间）。
 * 按提交时的预计回款时间快照限定轮次：延期通过后新日期再超期是新一轮，
 * 上一轮的反馈不能拿来压住首次待办（否则旧提醒时间未到不派、旧跟进待办手动完成过则永远不派）
 */
function latestPassed(fee) {
  return getOverdueFeedbackListMock(fee.id, { internal: true }).find(
    (r) => r.status === '通过' && r.dueDateSnapshot === fee.expectedRefundDate
  )
}

/**
 * 列表 / 详情派生字段：超期天数（0 = 未超期）、反馈在审批中、下次提醒时间（取最近通过的反馈）
 * 读取时派生，不落费用记录
 */
export function deriveFeeOverdue(f) {
  const today = todayStr()
  const overdue = isFeeOverdue(f, today)
  const list = getOverdueFeedbackListMock(f?.id)
  return {
    overdueDays: overdue ? daysBetween(f.expectedRefundDate, today) : 0,
    overdueFeedbackPending: list.some((r) => r.status === '待审核'),
    // 当前查看人能否提交超期反馈：费用申请人本人或超级管理员（按查看人派生，与提交守卫同口径）
    overdueFeedbackSubmittable: !!f && canSubmitOverdueFeedback(f),
    overdueFeedbackCount: list.length,
    overdueNextRemindTime: overdue ? latestPassed(f)?.nextRemindTime || '' : ''
  }
}
const toFiles = (v) =>
  Array.isArray(v)
    ? v.filter((f) => f && f.name).map((f) => ({ name: String(f.name), size: Number(f.size) || 0 }))
    : []
const fileNames = (list) => (list || []).map((f) => f.name).join('、')

/** 提醒时间归一为 YYYY-MM-DD HH:mm，格式不对返回空串 */
function normalizeRemindTime(v) {
  const m = String(v || '')
    .trim()
    .match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2})?$/)
  return m ? `${m[1]} ${m[2]}` : ''
}

/**
 * 费用申请人的人员编号：有编号直接用；存量缺编号时只在姓名档案唯一时解析，重名或查不到返回 null。
 * 不能按姓名取首个同名人员：那样同名的另一个人会被当成申请人，拿到提交、撤回与数据范围
 * @param fee 费用记录
 */
function feeApplicantPersonId(fee) {
  if (fee?.applicantId != null && fee.applicantId !== '') return fee.applicantId
  return fee?.applicant ? uniqueUserIdByName(fee.applicant) : null
}

/**
 * 超期反馈只能由费用申请人本人或超级管理员提交：按人员编号匹配，
 * 编号缺失的存量数据只在姓名唯一时解析（见 feeApplicantPersonId）
 */
function canSubmitOverdueFeedback(fee) {
  return currentUserCanAccessData(feeApplicantPersonId(fee))
}

function findFee(id) {
  const fee = src.getFees().find((f) => f.id === Number(id))
  if (!fee) throw new Error('费用记录不存在')
  return fee
}

/**
 * 提交超期反馈：费用须超期且无在审反馈；未还原因必填（≤500 字），下次提醒时间须晚于当前时间
 */
export function addOverdueFeedbackMock(data = {}) {
  ensureSeeded()
  const fee = findFee(data.feeId)
  assertCurrentUserCanAccessData(feeApplicantPersonId(fee), '费用记录')
  assertBiddingWritable(fee.biddingId)
  if (deriveVoidState('fee', fee.id).voidStatus !== '正常')
    throw new Error('该费用已作废或作废审批中')
  if (!isFeeOverdue(fee)) throw new Error('该费用未超期，无需填写超期反馈')
  if (!canSubmitOverdueFeedback(fee))
    throw new Error(`仅费用申请人「${fee.applicant || '-'}」或超级管理员可提交超期反馈`)
  if (mockFeedbacks.some((r) => r.feeId === fee.id && r.status === '待审核'))
    throw new Error('已有超期反馈在审批中，审批完成后才能再次提交')
  const reason = String(data.reason ?? '').trim()
  if (!reason) throw new Error('请填写未还原因')
  if (reason.length > REASON_MAX) throw new Error(`未还原因不能超过 ${REASON_MAX} 字`)
  const nextRemindTime = normalizeRemindTime(data.nextRemindTime)
  if (!nextRemindTime) throw new Error('请选择下次提醒时间')
  if (nextRemindTime <= nowDateTime().slice(0, 16)) throw new Error('下次提醒时间须晚于当前时间')
  const attachments = toFiles(data.attachments)
  // 抄送人（交付 / 市场）必填，与延期申请同口径：须为在职人员，审批通过后抄送
  const ccLogRows = []
  const ccRecipients = Object.fromEntries(
    FEE_EXTENSION_CC_ROLES.map(({ key, label }) => {
      const selected = data.ccRecipients?.[key]
      if (!Array.isArray(selected) || !selected.length) throw new Error(`请选择${label}抄送人`)
      const ids = [...new Set(selected.map(Number))]
      const names = ids.map((uid) => assertActiveUser(uid, `${label}抄送人`))
      ccLogRows.push([`overdueCc_${key}`, `${label}抄送人`, '', names.join('、')])
      return [key, ids]
    })
  )
  const id = nextFeedbackId++
  const record = {
    id,
    code: `CQ-${String(id).padStart(4, '0')}`,
    feeId: fee.id,
    // 提交时的预计回款时间与超期天数快照：审批人看到的是申请人提交时的情况
    dueDateSnapshot: fee.expectedRefundDate,
    overdueDaysSnapshot: daysBetween(fee.expectedRefundDate, todayStr()),
    unconfirmedSnapshot: Number(fee.unconfirmedAmount) || 0,
    reason,
    nextRemindTime,
    attachments,
    ccRecipients,
    status: '待审核',
    reviewer: '',
    reviewTime: null,
    reviewComment: '',
    applicant: getAuditOperator() || '超级管理员',
    // 取人员档案编号（撤回按 currentUser().id 认人）：登录账号编号与档案不同源，混用会认错人
    applicantId: currentUser().id,
    applyTime: nowDateTime()
  }
  mockFeedbacks.unshift(record)
  logFeeAction(fee, `提交超期反馈 ${record.code}，待财务审批`, [
    ['overdueReason', '未还原因', '', reason],
    ['overdueNextRemindTime', '下次提醒时间', '', nextRemindTime],
    ['overdueAttachments', '超期反馈附件', '', fileNames(attachments)],
    ...ccLogRows,
    ['overdueStatus', '超期反馈状态', '', overdueFeedbackStatusText(record.status)]
  ])
  return { ...record }
}

/**
 * 审批通过后给所选交付 / 市场人员发抄送通知：处理人记申请人、生成即标为已完成，
 * 申请人不会多出要处理的待办；抄送人在工作台「抄送我」只读查看，并据此只读查看费用与反馈记录。
 * 只按当前抄送角色取人，去重并排除申请人本人；没有抄送人的存量反馈不发
 */
function notifyOverdueCc(fee, r) {
  const assigneeId = r.applicantId ?? feeApplicantPersonId(fee)
  const ccIds = [
    ...new Set(FEE_EXTENSION_CC_ROLES.flatMap(({ key }) => r.ccRecipients?.[key] ?? []))
  ].filter((id) => Number(id) !== Number(assigneeId))
  if (!ccIds.length) return
  const notice = addReminderMock({
    type: '到期预警',
    // 内容以费用类型开头：工作台据此归入投标保证金 / 履约保证金小类
    content: `${fee.feeType}「${fee.code}」超期反馈 ${r.code} 已审批通过，未还原因：${r.reason}；下次提醒时间：${r.nextRemindTime}`,
    project: src.biddingName(fee),
    deadline: r.nextRemindTime,
    assigner: '系统提醒',
    assigneeId,
    assigneeName: r.applicant,
    ccIds,
    priority: 'normal',
    path: FEE_PAGE_PATH,
    sourceType: SOURCE_TYPE,
    sourceId: fee.id,
    // 独立去重键：不与首次 / 跟进待办的键冲突
    sourceKey: `${SOURCE_TYPE}:${fee.id}:cc${r.id}`
  })
  resolveRemindersMock(
    (x) => x.id === notice.id,
    undefined,
    '超期反馈抄送通知仅供抄送人查看，自动标记为「已完成」'
  )
}

/**
 * 审批超期反馈（财务审批节点）：通过→关闭该费用当前的超期待办，到下次提醒时间再派跟进待办；
 * 驳回须填意见，待办保留由申请人修改后重新提交
 */
export function reviewOverdueFeedbackMock(data = {}) {
  ensureSeeded()
  const r = mockFeedbacks.find((x) => x.id === Number(data.id))
  if (!r) throw new Error('超期反馈不存在')
  if (r.status !== '待审核') throw new Error('该超期反馈已审批')
  const fee = findFee(r.feeId)
  assertCurrentUserCanAccessData(feeApplicantPersonId(fee), '费用记录')
  assertBiddingWritable(fee.biddingId)
  const pass = data.pass === true
  const comment = String(data.comment || '').trim()
  if (!pass && !comment) throw new Error('驳回时请填写审批意见')
  const reviewer = assertApprover(getNodeApprover(FLOW_KEY, NODE_NAME))
  const beforeStatus = r.status
  Object.assign(r, {
    status: pass ? '通过' : '驳回',
    reviewer,
    // 处理人人员档案编号：「我已审批」只按它认人（代审即代审人本人编号）
    handlerId: currentUser().id,
    reviewTime: nowDateTime(),
    reviewComment: comment
  })
  if (pass) {
    // 本轮已反馈：关掉当前超期待办；提醒时间若已到，对账会立刻派出跟进待办
    closeOverdueReminders(fee.id)
    runReminderScanAsSystem(scanFeeOverdueMock)
    notifyOverdueCc(fee, r)
  }
  logFeeAction(
    fee,
    `超期反馈 ${r.code}「${NODE_NAME}」节点${pass ? '审批通过' : '驳回'}${comment ? `，审批意见：${comment}` : ''}`,
    [
      [
        'overdueStatus',
        '超期反馈状态',
        overdueFeedbackStatusText(beforeStatus),
        overdueFeedbackStatusText(r.status)
      ],
      ['reviewComment', '审批意见', '', comment]
    ]
  )
  return { ...r }
}

/** 申请人撤回在途超期反馈。 */
export function withdrawOverdueFeedbackMock(id, _operatorId) {
  ensureSeeded()
  const record = mockFeedbacks.find((item) => item.id === Number(id))
  if (!record) throw new Error('超期反馈不存在')
  if (record.status !== '待审核') throw new Error('仅审批中的申请可撤回')
  const fee = findFee(record.feeId)
  assertCurrentUserCanAccessData(feeApplicantPersonId(fee), '费用记录')
  // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
  const me = currentUser()
  // 只按编号认人：记录缺申请人编号时一律拒绝，按姓名兜底会让同名的另一个人撤回别人的单
  if (record.applicantId == null || me.id == null || Number(record.applicantId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  const beforeStatus = record.status
  record.status = '已撤回'
  record.reviewer = getAuditOperator()
  record.handlerId = me.id
  record.reviewTime = nowDateTime()
  record.reviewComment = '申请人主动撤回审批申请'
  logFeeAction(fee, `申请人撤回超期反馈 ${record.code}`, [
    [
      'overdueStatus',
      '超期反馈状态',
      overdueFeedbackStatusText(beforeStatus),
      overdueFeedbackStatusText(record.status)
    ],
    ['reviewComment', '审核意见', '', record.reviewComment]
  ])
  return true
}
// ==================== 超期待办对账 ====================

/**
 * 关闭某费用未处理的超期待办；自动关闭时作废去重键，
 * 否则超期解除后再次超期（如还款驳回、新预计回款时间又过了），同一键会被当成「已派过」
 */
function closeOverdueReminders(feeId, keepKey = '') {
  return resolveRemindersMock(
    (x) => x.sourceType === SOURCE_TYPE && x.sourceId === feeId && x.sourceKey !== keepKey,
    (x) => {
      x.sourceKey = `${x.sourceKey}:closed`
    }
  )
}

/**
 * 对账全部保证金的超期待办：
 * - 未超期：关闭全部未处理的超期待办
 * - 超期且从未有通过的反馈：派首次「请填写超期反馈」待办（同一预计回款时间只派一次）
 * - 超期且最近通过的反馈提醒时间已到：派跟进待办（每条反馈只派一次）；未到则不派
 */
export function scanFeeOverdueMock() {
  ensureSeeded()
  const today = todayStr()
  const now = nowDateTime().slice(0, 16)
  src.getFees().forEach((fee) => {
    if (!isFeeOverdue(fee, today)) {
      closeOverdueReminders(fee.id)
      return
    }
    const last = latestPassed(fee)
    if (last && last.nextRemindTime > now) return
    const key = last
      ? `${SOURCE_TYPE}:${fee.id}:fb${last.id}`
      : `${SOURCE_TYPE}:${fee.id}:${fee.expectedRefundDate}`
    if (hasReminderBySourceKeyMock(key)) return
    // 新一轮提醒派出前关闭上一轮遗留的未处理待办，同一费用只留一条
    closeOverdueReminders(fee.id, key)
    const days = daysBetween(fee.expectedRefundDate, today)
    const amount = (Number(fee.unconfirmedAmount) || 0).toLocaleString()
    addReminderMock({
      type: '到期预警',
      content: last
        ? `${fee.feeType}「${fee.code}」已超期 ${days} 天未还（${amount} 元），请跟进并填写超期反馈`
        : `${fee.feeType}「${fee.code}」预计 ${fee.expectedRefundDate} 回款，已超期 ${days} 天未还（${amount} 元），请填写超期反馈`,
      project: src.biddingName(fee),
      // 首次超期反馈给满派发当天：截止到当天结束（与证照到期、借阅到期同口径记 23:59），当天内不算逾期
      deadline: last ? last.nextRemindTime : `${today} 23:59`,
      assigner: '系统提醒',
      // 待办派给申请人本人：重名时不按姓名猜人，避免派给同名的另一个人
      assigneeId: feeApplicantPersonId(fee),
      assigneeName: fee.applicant || '',
      priority: days > 30 ? 'high' : 'medium',
      path: FEE_PAGE_PATH,
      sourceType: SOURCE_TYPE,
      sourceId: fee.id,
      sourceKey: key
    })
  })
}

// ==================== 审批流（读取时派生，反馈记录是唯一真相） ====================

/** 某费用的超期反馈审批流（审批记录「超期反馈」类别，待审核可就地审批） */
export function overdueFlowsOf(feeId, { internal = false } = {}) {
  ensureSeeded()
  const approver = getNodeApprover(FLOW_KEY, NODE_NAME)
  return getOverdueFeedbackListMock(feeId, { internal }).map((r) => {
    const id = FEE_OVERDUE_FLOW_ID_BASE + r.id
    return {
      id,
      entityType: 'biddingFee',
      entityId: r.feeId,
      category: '超期反馈',
      serialNo: r.code,
      flowName: '保证金超期反馈审批',
      status: FLOW_STATUS[r.status] || '审批中',
      initiator: r.applicant,
      initiatorId: r.applicantId ?? null,
      initiateTime: r.applyTime,
      subject: `超期 ${r.overdueDaysSnapshot} 天，下次提醒 ${r.nextRemindTime}`,
      approverId: approver.id,
      approverName: approver.name,
      handleable: r.status === '待审核',
      nodes: [
        {
          id: id * 100,
          seq: 0,
          nodeName: '发起申请',
          approver: r.applicant,
          result: '通过',
          comment: `未还原因：${r.reason}；下次提醒时间：${r.nextRemindTime}`,
          time: r.applyTime
        },
        {
          id: id * 100 + 1,
          seq: 1,
          nodeName: NODE_NAME,
          approver: r.reviewer || '',
          handlerId: r.handlerId ?? null,
          result: NODE_RESULT[r.status] || '审批中',
          comment: r.reviewComment || '',
          time: r.reviewTime || null
        }
      ]
    }
  })
}

/** 审批流 id → 申请单（工作台审批单回显用）；不在本号段返回 null */
export function getOverdueFlowApplicationMock(flowId) {
  ensureSeeded()
  const r = mockFeedbacks.find((x) => x.id === Number(flowId) - FEE_OVERDUE_FLOW_ID_BASE)
  if (r) {
    const fee = findFee(r.feeId)
    assertCurrentUserCanAccessData(feeApplicantPersonId(fee), '费用记录')
  }
  return r ? { kind: 'overdue', record: { ...r, attachments: [...r.attachments] } } : null
}

/** 通用审批处理入口（approval-flow/handle 按号段分发） */
export function handleOverdueFlowMock(flowId, data = {}) {
  return reviewOverdueFeedbackMock({
    id: Number(flowId) - FEE_OVERDUE_FLOW_ID_BASE,
    pass: data.result === '通过',
    comment: data.comment
  })
}

/** 号段判定 */
export function isOverdueFlowId(id) {
  const n = Number(id)
  return n >= FEE_OVERDUE_FLOW_ID_BASE && n < FEE_OVERDUE_FLOW_ID_BASE + 10000
}
// ==================== 演示种子 + 数据源注入 ====================

let seeded = false

/** 'YYYY-MM-DD' 加 n 天 */
function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number)
  const t = new Date(y, m - 1, d + n)
  const p = (x) => String(x).padStart(2, '0')
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
}

/**
 * 演示种子（首次读取时按当天生成，日期相对今天，任何一天打开都能看到三种形态）：
 * 第 1 条超期费用：一条已通过的反馈，提醒时间已到 → 工作台出跟进待办
 * 第 2 条超期费用：一条待财务审批的反馈
 * 其余超期费用：无反馈 → 工作台出首次反馈待办
 * 另在当前那条之前补若干驳回 / 撤回 / 通过的历史轮次，供工作台「超期反馈」审批类型展示足够样本；
 * 历史记录都早于当前那条、晚于预计回款时间，不改变上述形态（第 3 条起只补驳回 / 撤回，仍出首次反馈待办）
 * 惰性生成：费用作废状态等依赖在模块求值期还未就绪
 */
function ensureSeeded() {
  // 数据源未注入时不置标记，注入后再生成，避免种子永久缺失
  if (seeded || !src.getFees().length) return
  seeded = true
  const today = todayStr()
  const overdue = src
    .getFees()
    .filter((f) => isFeeOverdue(f, today))
    .sort((a, b) => a.id - b.id)
  const make = (fee, patch) => {
    const id = nextFeedbackId++
    mockFeedbacks.push({
      id,
      code: `CQ-${String(id).padStart(4, '0')}`,
      feeId: fee.id,
      dueDateSnapshot: fee.expectedRefundDate,
      overdueDaysSnapshot: Math.max(1, daysBetween(fee.expectedRefundDate, patch.applyDay)),
      unconfirmedSnapshot: Number(fee.unconfirmedAmount) || 0,
      attachments: [],
      reviewer: '',
      reviewTime: null,
      reviewComment: '',
      applicant: fee.applicant || '超级管理员',
      // 种子生成即回填：与运行时同口径（空串也算缺编号），只在姓名唯一时补，重名不猜人
      applicantId: feeApplicantPersonId(fee),
      applyTime: `${patch.applyDay} 10:00:00`,
      ...patch.fields
    })
  }
  const financeReview = (status, comment) => ({
    status,
    reviewer: '孙丽丽',
    handlerId: uniqueUserIdByName('孙丽丽'),
    reviewComment: comment
  })
  const withdrawn = (fee) => ({
    status: '已撤回',
    reviewer: fee.applicant || '超级管理员',
    handlerId: feeApplicantPersonId(fee),
    reviewComment: '申请人主动撤回审批申请'
  })
  // 在 currentDay 之前逐日补历史轮次（越早的在前）
  const history = (fee, currentDay, rows) =>
    rows.forEach(([reason, fields], i) => {
      const applyDay = addDays(currentDay, i - rows.length)
      // 预计回款时间次日起才算超期：落在这之前的轮次不补，避免出现「未超期先提交超期反馈」的样本
      if (applyDay <= fee.expectedRefundDate) return
      make(fee, {
        applyDay,
        fields: {
          reason,
          nextRemindTime: `${addDays(applyDay, 3)} 09:00`,
          reviewTime: `${applyDay} 16:00:00`,
          ...fields
        }
      })
    })
  const rejectedAndWithdrawn = (fee) => [
    ['退款申请材料不全，补充中', financeReview('驳回', '请补充甲方退款确认函')],
    ['甲方财务人员休假，付款延后', withdrawn(fee)],
    ['甲方要求重新开具收据', financeReview('驳回', '未还原因描述不清，请写明预计退还时间')],
    ['招标代理机构尚未出具退款通知', withdrawn(fee)]
  ]
  if (overdue[0]) {
    const applyDay = addDays(today, -7)
    history(overdue[0], applyDay, [
      ...rejectedAndWithdrawn(overdue[0]).slice(0, 3),
      // 上一轮通过的反馈：提醒时间不晚于当前那条的提交时间，已由当前那条接续
      [
        '甲方付款计划待领导审批',
        { ...financeReview('通过', '同意'), nextRemindTime: `${applyDay} 09:00` }
      ]
    ])
    make(overdue[0], {
      applyDay,
      fields: {
        reason: '甲方财务付款流程审批中，预计两周内退还',
        nextRemindTime: `${addDays(today, -1)} 09:00`,
        status: '通过',
        reviewer: '孙丽丽',
        // 处理人编号与姓名成对：只在姓名唯一时补，重名不猜人
        handlerId: uniqueUserIdByName('孙丽丽'),
        reviewTime: `${applyDay} 15:20:00`,
        reviewComment: '同意，按时跟进'
      }
    })
  }
  if (overdue[1]) {
    // 待审核那条之前补一驳回、一撤回：均非通过，不影响「出待审核反馈」形态
    history(overdue[1], addDays(today, -1), rejectedAndWithdrawn(overdue[1]).slice(0, 2))
    make(overdue[1], {
      applyDay: addDays(today, -1),
      fields: {
        reason: '招标代理机构负责人变更，退款资料需重新提交',
        nextRemindTime: `${addDays(today, 7)} 09:00`,
        status: '待审核'
      }
    })
  }
  // 第 3 条起只补驳回 / 撤回的历史轮次：无通过、无待审核，仍出首次反馈待办
  overdue.slice(2).forEach((fee) => history(fee, today, rejectedAndWithdrawn(fee)))
}

/**
 * 注入费用数据源并注册待办扫描器（biddingFee.ts 顶层调用一次）
 * @param deps.getFees 返回费用原始记录数组
 * @param deps.biddingName 费用 → 所属项目名（实时派生）
 */
export function bindFeeOverdueSource(deps = {}) {
  src = { ...src, ...deps }
  registerReminderScanner(scanFeeOverdueMock)
}
