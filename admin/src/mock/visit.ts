// @ts-nocheck
/**
 * 客户拜访 Mock 数据
 * 字段与页面消费保持一致：
 * - id/visitDate/applicant/applicantDept/customerId/customerName/parentCustomer
 *   /subCustomers/customerGrade/keyContact/contactDept/jobLevel/visitMethod
 *   /communication/attachments/todoList/createTime/updateTime
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate, registerAuditReadGuard } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'
import {
  registerReminderCustomerResolver,
  registerReminderAccessGuard,
  addReminderMock,
  completeReminderBySourceMock,
  updateReminderBySourceMock
} from './reminder'
// customer.ts 反向 import 本模块（getVisitsByCustomerMock）构成循环，但此函数只在
// withVisitCustomerCode 内按需调用（非模块顶层），届时 mockCustomers 已初始化完毕
import { getCustomerCodeByIdMock, getCustomerNameByIdMock } from './customer'
import { EXTRA_VISITS } from './visit.seed'
// 只在函数体内调用，不在模块顶层求值
import {
  getUserNameByIdMock,
  getPersonDepartmentNameMock,
  uniqueUserIdByName
} from './organization'
import { currentUser, isSuperAdmin, assertActiveUser } from './currentUser'
import { currentUserCanAccessData } from './currentDataScope'
import { parsePersonIdParam, samePersonId } from './personFilter'
import { getVisitTodoDeadline, hasOverdueVisitTodos, isTaskOverdue } from '@/utils/taskDeadline'
import { getVisitVisibilityLabel } from '@/utils/visitVisibility'
import { isVisitDateTooEarly, VISIT_DATE_TOO_EARLY_MESSAGE } from '@/utils/visitDate'
// 只在函数体内调用：按位置取编排字段的长度上限
import { getFieldsByPlacementMock } from './dictionaryPlacement'

/**
 * 拜访申请人取当前登录人，部门按其身份反查；不采用前端传值（不允许代他人填报）
 * 只在函数体内调用 currentUser / organization，不在模块顶层求值
 */
export function getVisitApplicantMock() {
  const me = currentUser()
  return {
    applicant: me.name,
    applicantDept: getPersonDepartmentNameMock(me.id ?? me.accountId, me.name)
  }
}

/**
 * 待办负责人按人员编号认人（不按姓名）：新指定的须存在且已启用，姓名取档案
 * 未改负责人的待办沿用原编号（人员后来停用不影响历史待办编辑保存）
 * @param id 提交的负责人编号
 * @param prevId 该待办原负责人编号；新增传 undefined
 * @returns {{ assigneeId: number|null, assignee: string }}
 */
function resolveTodoAssignee(id, prevId) {
  if (id == null || id === '') throw new Error('请选择待办负责人')
  const assigneeId = Number(id)
  if (prevId != null && Number(prevId) === assigneeId) {
    return { assigneeId, assignee: getUserNameByIdMock(assigneeId) }
  }
  return { assigneeId, assignee: assertActiveUser(assigneeId, '待办负责人') }
}

/**
 * 整份 TO DO 清单的负责人规整：待反馈的待办按编号认人并取档案姓名；
 * 已完成/已废弃的待办不再改负责人，沿用原记录（避免停用人员挡住历史清单保存）
 * @param todos 提交的清单
 * @param prevTodos 原清单；新增拜访传 []
 */
function resolveTodoListAssignees(todos, prevTodos) {
  const prevById = new Map((prevTodos || []).map((t) => [t.id, t]))
  return (Array.isArray(todos) ? todos : []).map((t) => {
    const prev = t.id != null ? prevById.get(t.id) : undefined
    if ((t.status || 'pending') !== 'pending') {
      return prev ? { ...t, assigneeId: prev.assigneeId, assignee: prev.assignee } : t
    }
    if (!t.content) return t
    // 存量待办编号无法确认（重名或档案查无此人）且本次未改负责人：沿用原记录放行，
    // 不让一条历史待办挡住整条拜访的保存；要改负责人时再按编号认人
    if (prev && prev.assigneeId == null && t.assigneeId == null) {
      return { ...t, assigneeId: null, assignee: prev.assignee }
    }
    return { ...t, ...resolveTodoAssignee(t.assigneeId, prev?.assigneeId) }
  })
}

/**
 * 待反馈的待办截止时间必填：工作台待办按精确到分钟的时间计算逾期，
 * 缺省时曾被补成当前时间而马上逾期，编辑清空又变成不逾期，两条路径口径不一致
 */
function assertTodoDueDates(todos) {
  ;(Array.isArray(todos) ? todos : []).forEach((t) => {
    if ((t.status || 'pending') === 'pending' && t.content && !t.dueDate) {
      throw new Error(`待办「${t.content}」请选择截止时间`)
    }
  })
}

// 注册拜访实体的审计字段中文名。附件按 name 拼接显示；TO DO 清单是对象数组，
// 记日志前经 toAuditVisit 转成可读文本（只取内容/负责人/截止，状态与反馈由待办子动作单独记）
registerEntityFields('visit', {
  attachments: '附件',
  todoList: 'TO DO清单',
  visitDate: '拜访日期',
  // 日志字段名与列表列/表单同名（用户 2026-12-09 裁决：以页面为准）
  applicant: '申请人',
  applicantDept: '申请部门',
  customerName: '所属客户',
  parentCustomer: '上级客户',
  subCustomers: '下级客户',
  customerGrade: '客户等级',
  keyContact: '客户关键人',
  contactDept: '所在部门',
  jobLevel: '职务层级',
  visitMethod: '拜访方式',
  communication: '沟通内容',
  code: '拜访编号'
})

/** 待办状态中文（与 api/visit.ts 的 VisitTodoStatus 注释一致） */
const TODO_STATUS_LABELS = { pending: '待反馈', done: '已反馈', discarded: '已废弃' }

/** TO DO 清单转可读文本：对象数组直接序列化会把反馈/时间戳等噪声带进日志 */
function describeTodos(todos) {
  if (!Array.isArray(todos)) return todos
  return todos
    .filter((t) => t && t.content)
    .map((t) => {
      const extra = [t.assignee && `负责人：${t.assignee}`, t.dueDate && `截止：${t.dueDate}`]
      const tail = extra.filter(Boolean).join('，')
      return tail ? `${t.content}（${tail}）` : t.content
    })
    .join('；')
}

/** 记日志用的拜访记录视图：todoList 换成可读文本，其余原样 */
function toAuditVisit(v) {
  return 'todoList' in (v || {}) ? { ...v, todoList: describeTodos(v.todoList) } : v
}

/** 待办子动作的明细行：待办不是独立实体，前后值挂在父级拜访记录下 */
function todoRows(rows) {
  return rows.map(([field, label, before, after]) => ({
    field,
    label,
    before: before || '空',
    after: after || '空'
  }))
}

const mockVisits = [
  {
    id: 1,
    visitDate: '2026-07-10',
    applicant: '张伟',
    applicantDept: '市场部',
    customerId: 2,
    customerName: '中石化华东分公司',
    parentCustomer: '中石化集团有限公司',
    subCustomers: '',
    customerGrade: 'A',
    keyContact: '李强',
    contactDept: '信息化中心',
    jobLevel: '管理层',
    visitMethod: '上门拜访',
    communication: '商讨智慧管网项目二期需求，客户确认二期建设范围，计划8月正式启动招标。',
    attachments: [{ name: '二期需求纪要.pdf', format: 'pdf', size: 245760 }],
    todoList: [
      { content: '整理二期需求方案', assignee: '张伟', dueDate: '2026-07-18' },
      { content: '协调技术团队评估工期', assignee: '王五', dueDate: '2026-07-20' }
    ],
    createTime: '2026-07-10 16:00:00',
    updateTime: '2026-07-10 16:00:00'
  },
  {
    id: 2,
    visitDate: '2026-07-08',
    applicant: '李娜',
    applicantDept: '市场部',
    customerId: 9,
    customerName: '国家电网浙江电力公司',
    parentCustomer: '',
    subCustomers: '',
    customerGrade: 'A',
    keyContact: '郑海涛',
    contactDept: '运检部',
    jobLevel: '决策层',
    visitMethod: '视频会议',
    communication: '配电自动化项目验收前沟通，验收范围达成一致，客户满意度较高。',
    attachments: [],
    todoList: [{ content: '推进验收报告签署', assignee: '李娜', dueDate: '2026-07-15' }],
    createTime: '2026-07-08 12:00:00',
    updateTime: '2026-07-08 12:00:00'
  },
  {
    id: 3,
    visitDate: '2026-07-05',
    applicant: '王强',
    applicantDept: '销售部',
    customerId: 7,
    customerName: '陕西延长石油集团',
    parentCustomer: '',
    subCustomers: '',
    customerGrade: 'A',
    keyContact: '刘志远',
    contactDept: '数字化部',
    jobLevel: '管理层',
    visitMethod: '电话拜访',
    communication: '智能巡检系统方案初步汇报，客户对方案整体认可，等待内部立项审批。',
    attachments: [{ name: '智能巡检方案.pptx', format: 'pptx', size: 1048576 }],
    todoList: [],
    createTime: '2026-07-05 15:00:00',
    updateTime: '2026-07-05 15:00:00'
  },
  {
    id: 4,
    visitDate: '2026-07-01',
    applicant: '陈晨',
    applicantDept: '市场部',
    customerId: 19,
    customerName: '工商银行江苏省分行',
    parentCustomer: '',
    subCustomers: '',
    customerGrade: 'A',
    keyContact: '沈国庆',
    contactDept: '科技部',
    jobLevel: '决策层',
    visitMethod: '上门拜访',
    communication: '数据中台建设可行性沟通，明确一期建设范围，等待立项审批。',
    attachments: [],
    todoList: [{ content: '提交立项材料并跟进', assignee: '陈晨', dueDate: '2026-07-12' }],
    createTime: '2026-07-01 17:30:00',
    updateTime: '2026-07-01 17:30:00'
  },
  {
    id: 5,
    visitDate: '2026-06-28',
    applicant: '张伟',
    applicantDept: '销售部',
    customerId: 22,
    customerName: '三一重工股份有限公司',
    parentCustomer: '',
    subCustomers: '',
    customerGrade: 'A',
    keyContact: '贺永强',
    contactDept: '智能制造部',
    jobLevel: '管理层',
    visitMethod: '上门拜访',
    communication: 'MES系统季度运维回访，系统运行稳定，客户续签意向明确。',
    attachments: [{ name: '运维月报.xlsx', format: 'xlsx', size: 327680 }],
    todoList: [{ content: '推进运维合同续签', assignee: '张伟', dueDate: '2026-07-10' }],
    createTime: '2026-06-28 11:30:00',
    updateTime: '2026-06-28 11:30:00'
  },
  {
    id: 6,
    visitDate: '2026-06-24',
    applicant: '李娜',
    applicantDept: '市场部',
    customerId: 20,
    customerName: '平安科技深圳研发中心',
    parentCustomer: '',
    subCustomers: '',
    customerGrade: 'B',
    keyContact: '罗清',
    contactDept: '风控科技部',
    jobLevel: '执行层',
    visitMethod: '视频会议',
    communication: '风控平台季度运营复盘，各项指标达标，客户认可服务质量。',
    attachments: [],
    todoList: [{ content: '规划下季度优化重点', assignee: '李娜', dueDate: '2026-07-05' }],
    createTime: '2026-06-24 16:30:00',
    updateTime: '2026-06-24 16:30:00'
  },
  {
    id: 7,
    visitDate: '2026-07-12',
    applicant: '张伟',
    applicantDept: '市场部',
    customerId: 1,
    customerName: '中石化集团有限公司',
    parentCustomer: '',
    subCustomers: '中石化华东分公司、中石化胜利油田分公司',
    customerGrade: 'A',
    keyContact: '张伟',
    contactDept: '集团信息化管理部',
    jobLevel: '决策层',
    visitMethod: '上门拜访',
    communication:
      '集团层面沟通数字化转型总体规划，明确将以华东分公司为试点推广智慧管网平台，后续向各分子公司复制。',
    attachments: [{ name: '集团数字化规划纪要.pdf', format: 'pdf', size: 327680 }],
    todoList: [{ content: '编制集团级推广方案', assignee: '张伟', dueDate: '2026-07-25' }],
    createTime: '2026-07-12 15:00:00',
    updateTime: '2026-07-12 15:00:00'
  }
]

// 演示数据补全：扩充种子见 visit.seed.ts（客户名为字面量、TODO 留空的原因写在那边）
EXTRA_VISITS.forEach((seed, i) => {
  const visitDate = new Date(Date.UTC(2026, 6, 14 + i)).toISOString().slice(0, 10)
  mockVisits.push({
    ...seed,
    id: 8 + i,
    visitDate,
    parentCustomer: '',
    subCustomers: '',
    // 每 2 条带 1 份纪要附件
    attachments:
      i % 2 ? [] : [{ name: `${seed.customerName}-拜访纪要.pdf`, format: 'pdf', size: 204800 }],
    todoList: [],
    createTime: `${visitDate} 17:00:00`,
    updateTime: `${visitDate} 17:00:00`
  })
})

let nextVisitId = Math.max(0, ...mockVisits.map((v) => v.id)) + 1
const deletedVisitScopes = new Map()
// TODO 项全局自增 ID，与拜访记录 ID 独立，用于关联工作台待办
let nextTodoId = 1000

/** 待办优先级：临近截止提升优先级，缺省普通 */
function todoPriority(dueDate) {
  if (!dueDate) return 'normal'
  const diff = new Date(getVisitTodoDeadline(dueDate).replace(' ', 'T')).getTime() - Date.now()
  const oneDay = 24 * 60 * 60 * 1000
  if (diff <= oneDay) return 'high'
  if (diff <= 3 * oneDay) return 'medium'
  return 'normal'
}

/** 为待处理待办生成对应的工作台待办提醒（沿用精确截止时间） */
registerReminderCustomerResolver(['visit'], (reminder) => {
  const visit = mockVisits.find((item) => item.id === Number(reminder.sourceId))
  return visit?.customerId != null ? getCustomerNameByIdMock(visit.customerId) : ''
})

function createTodoReminder(visit, todo) {
  addReminderMock({
    type: '拜访待办',
    content: todo.content,
    project: visit.customerName,
    deadline: getVisitTodoDeadline(todo.dueDate),
    // 认人只按编号：派发人取拜访申请人编号，处理人取待办负责人编号
    assigner: visit.applicant,
    assignerId: visitApplicantId(visit),
    assigneeId: todo.assigneeId ?? null,
    assigneeName: todo.assignee,
    priority: todoPriority(todo.dueDate),
    path: '/customer/visit',
    sourceType: 'visit',
    sourceId: visit.id,
    sourceTodoId: todo.id
  })
}

/** 规整单条待办：补齐 id/默认状态/时间戳，反馈字段缺省置空 */
function normalizeTodo(todo) {
  const now = nowDateTime()
  const status =
    todo.status === 'done' ? 'done' : todo.status === 'discarded' ? 'discarded' : 'pending'
  // 负责人以编号为准：有编号时姓名取档案（档案查不到才保留原姓名快照）；
  // 只记了姓名的存量种子按唯一姓名回填一次编号，重名留空不猜人
  const assigneeId =
    todo.assigneeId != null ? Number(todo.assigneeId) : uniqueUserIdByName(todo.assignee)
  return {
    id: todo.id ?? nextTodoId++,
    content: todo.content || '',
    assigneeId: assigneeId ?? null,
    assignee: (assigneeId != null && getUserNameByIdMock(assigneeId)) || todo.assignee || '',
    dueDate: getVisitTodoDeadline(todo.dueDate),
    status,
    feedback: todo.feedback || '',
    feedbackAttachments: Array.isArray(todo.feedbackAttachments) ? todo.feedbackAttachments : [],
    feedbackTime: todo.feedbackTime || '',
    createTime: todo.createTime || now,
    updateTime: todo.updateTime || now
  }
}

// 业务编号补齐（BF-年月-流水-校验位）
stampBizCode(mockVisits, 'visit')

// 演示待办：给几条原本无 TODO 的拜访布置超管负责的待反馈任务，截止日相对今天推算，
// 保证工作台「今天」「逾期」两个快捷视图在任何日期打开都有拜访待办
function relativeDay(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function relativeDateTime(offsetMinutes) {
  const d = new Date()
  d.setMinutes(d.getMinutes() + offsetMinutes)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
;[
  [3, '补充智能巡检方案的投资测算并回复客户', -120, 'pending'],
  [3, '确认客户内部立项审批进度', 0, 'pending'],
  [8, '整理拜访纪要并同步给交付团队', 240, 'pending'],
  [9, '准备下次技术交流的演示环境', -60, 'done'],
  [10, '跟进客户采购计划的预算口径', -30, 'discarded'],
  [11, '确认合同验收材料和签字安排', 1440, 'pending'],
  [12, '整理客户提出的问题并回传项目组', 90, 'pending'],
  [13, '跟进客户内部预算审批进度', -45, 'pending']
].forEach(([visitId, content, offsetMinutes, status]) => {
  const visit = mockVisits.find((v) => v.id === visitId)
  if (visit) {
    visit.todoList = [
      ...(visit.todoList || []),
      { content, assignee: '超级管理员', dueDate: relativeDateTime(offsetMinutes), status }
    ]
  }
})

// 初始化存量拜访的 TODO：补齐 id/status/时间戳（继承拜访创建时间），并为待处理项生成工作台待办
mockVisits.forEach((visit) => {
  if (!Array.isArray(visit.attachments) || !visit.attachments.length) {
    visit.attachments = [
      { name: `${visit.customerName || '客户'}-拜访纪要.pdf`, format: 'pdf', size: 204800 }
    ]
  }
  // 种子里没有 TODO 的拜访补一条已完成事项：待处理项会派工作台待办，已完成的不会
  if (!Array.isArray(visit.todoList) || !visit.todoList.length) {
    visit.todoList = [
      {
        content: '整理本次拜访纪要并同步客户经理',
        assignee: visit.applicant || '',
        dueDate: visit.visitDate || '',
        status: 'done',
        feedback: '纪要已同步',
        feedbackTime: visit.updateTime || visit.createTime || ''
      }
    ]
  }
  visit.todoList = (visit.todoList || []).map((todo) =>
    normalizeTodo({ createTime: visit.createTime, updateTime: visit.updateTime, ...todo })
  )
  visit.todoList.forEach((todo) => {
    if (todo.status === 'pending' && todo.content) createTodoReminder(visit, todo)
  })
})

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/**
 * 给拜访记录补客户业务编号
 *
 * 读取时派生而非落种子快照：编号由 (前缀,id,createTime) 纯函数派生且生成后不可改，
 * 反查恒等于现值。返回浅拷贝，不把派生字段写回 mockVisits 种子。
 */
function withVisitCustomerCode(v) {
  const { applicantId, applicantAccountId, ...record } = v
  return {
    ...withVisitPermissions(record, v),
    customerCode: getCustomerCodeByIdMock(v.customerId)
  }
}

/**
 * 给返回的拜访附上当前登录人的操作权限：可见范围（canChangeVisibility）、
 * 编辑/删除/布置/废弃（canEdit）、每条待办能否填写反馈（todoList[].canFeedback）
 * @param record 要返回的记录（可能已改写过 todoList 的展示字段）
 * @param visit 原始记录，权限按它判定
 */
function withVisitPermissions(record, visit) {
  // 超时标记与列表同口径派生：详情、编辑保存后的回传值也带上，就地刷新时不丢「已超时」
  const now = new Date()
  return {
    ...record,
    visibility: visit.visibility ?? 'superiors',
    canChangeVisibility: isVisitApplicant(visit),
    canEdit: canManageVisit(visit),
    overdue: hasOverdueVisitTodos(record.todoList || [], now),
    todoList: (record.todoList || []).map((t) => ({
      ...t,
      dueDate: getVisitTodoDeadline(t.dueDate),
      overdue: isTaskOverdue(getVisitTodoDeadline(t.dueDate), t.status, now),
      canFeedback: canFeedbackTodo(visit, t)
    }))
  }
}

// 拜访基本信息表单位置：服务端长度校验与页面表单读同一份编排配置
const VISIT_BASIC_LOCATION = { menu: 'customer', subPage: 'visit_record', subModule: 'visit_basic' }

/**
 * 服务端校验拜访主字段：拜访日期不早于今天往前 14 天、文本字段长度不超过编排配置的上限
 * @param data 请求体
 * @param prev 编辑前的记录；新增传 undefined。编辑时未改动的日期和字段不再校验，存量记录可继续编辑其他信息
 */
function assertVisitFields(data, prev) {
  if (data.visitDate && (!prev || data.visitDate !== prev.visitDate)) {
    if (isVisitDateTooEarly(data.visitDate)) throw new Error(VISIT_DATE_TOO_EARLY_MESSAGE)
  }
  const fields = getFieldsByPlacementMock(VISIT_BASIC_LOCATION).list || []
  for (const f of fields) {
    const max = f.validation?.maxLength
    const key = f.dataKey || f.dictCode
    if (max == null || data[key] == null || (prev && data[key] === prev[key])) continue
    const len = String(data[key]).length
    if (len > max) throw new Error(`「${f.dictName}」至多${max}个字符（当前${len}个）`)
  }
}

/** 新记录按创建时保存的申请人编号；只记了姓名的历史拜访按唯一姓名回填，重名不猜人 */
function visitApplicantId(visit) {
  return 'applicantId' in visit ? visit.applicantId : uniqueUserIdByName(visit.applicant)
}

function isVisitApplicant(visit) {
  const me = currentUser()
  const applicantId = visitApplicantId(visit)
  if (applicantId != null) return me.id === applicantId
  return visit.applicantAccountId != null && me.accountId === visit.applicantAccountId
}

/** 当前登录人是否这条待办的负责人：只按人员档案编号认定，不按姓名 */
function isTodoAssignee(todo) {
  const me = currentUser()
  return me.id != null && todo?.assigneeId != null && Number(todo.assigneeId) === Number(me.id)
}

/** 当前登录人是否这条拜访里任一待办的负责人（含已反馈/已废弃的待办，便于回看） */
function isAnyTodoAssignee(visit) {
  return (visit.todoList || []).some(isTodoAssignee)
}

/**
 * 数据范围：申请人本人；待办负责人（不受可见范围与申请人数据范围限制，仅可查看并反馈本人待办）；
 * 「仅自己可见」另只给超级管理员查看；其余按申请人的上下级数据范围
 */
function canReadVisit(visit) {
  if (isVisitApplicant(visit)) return true
  if (isAnyTodoAssignee(visit)) return true
  if (visit.visibility === 'private') return isSuperAdmin()
  return currentUserCanAccessData(visitApplicantId(visit))
}

/**
 * 编辑/删除拜访、布置/编辑/废弃待办：只有申请人本人；
 * 超级管理员沿用原口径（他人「仅自己可见」的拜访只读，其余可操作）。上级与待办负责人只能查看
 */
function canManageVisit(visit) {
  if (isVisitApplicant(visit)) return true
  return isSuperAdmin() && visit.visibility !== 'private'
}

/**
 * 填写待办反馈：只有该待办的负责人；负责人编号无法确认（重名或档案查无此人）的存量待办
 * 由派发人即申请人本人填写，与工作台待办同口径。超级管理员仅可代填「本人及上级可见」拜访中的待办
 */
function canFeedbackTodo(visit, todo) {
  if (todo?.assigneeId != null ? isTodoAssignee(todo) : isVisitApplicant(visit)) return true
  return isSuperAdmin() && visit.visibility !== 'private'
}

function findAccessibleVisit(id) {
  const visit = mockVisits.find((item) => item.id === Number(id))
  if (!visit) throw new Error('拜访记录不存在')
  if (!canReadVisit(visit)) throw new Error('无权访问该拜访记录')
  return visit
}

/**
 * 取可管理的拜访：能查看但不可管理时按动作给出提示
 * @param id 拜访记录 ID
 * @param deniedMessage 不可管理时的提示（如「仅申请人本人可编辑该拜访记录」）
 */
function findEditableVisit(id, deniedMessage) {
  const visit = findAccessibleVisit(id)
  if (canManageVisit(visit)) return visit
  // 超级管理员查看他人私密拜访：沿用原提示
  if (visit.visibility === 'private' && isSuperAdmin()) {
    throw new Error('无权修改该私密拜访记录')
  }
  throw new Error(deniedMessage)
}

function findVisitScope(id) {
  return deletedVisitScopes.get(Number(id)) ?? mockVisits.find((v) => v.id === Number(id))
}

registerAuditReadGuard('visit', (id) => {
  const visit = findVisitScope(id)
  return !!visit && canReadVisit(visit)
})

// 普通拜访待办沿用指派权限；私密拜访的待办只对申请人与「这条待办」的负责人可见，超管只读，其余隐藏。
// 按提醒对应的那条待办（sourceTodoId）判定负责人，不按整条拜访：同一私密拜访里别人负责的待办不对我放开
registerReminderAccessGuard('visit', (id, reminder) => {
  const visit = findVisitScope(id)
  if (visit?.visibility !== 'private' || isVisitApplicant(visit)) return 'editable'
  const todo = (visit.todoList || []).find((t) => t.id === reminder?.sourceTodoId)
  if (todo && isTodoAssignee(todo)) return 'editable'
  return isSuperAdmin() ? 'read-only' : 'hidden'
})

/**
 * 把时间文本归一成 YYYY-MM-DD 供日期范围比较
 * 存量数据里混有 toLocaleString 产出的「2026/1/5 09:03:05」，与「2026-07-10 16:00:00」按字符串比会错位
 */
function toDateKey(v) {
  const m = String(v || '').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return ''
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/** 获取客户拜访列表（分页 + 过滤） */
export function getVisitListMock(params = {}) {
  const {
    code,
    customerName,
    customerId,
    applicantId,
    applicantDept,
    visitMethod,
    customerGrade,
    jobLevel,
    startDate,
    endDate,
    createStartTime,
    createEndTime,
    visibility,
    page = 1,
    pageSize = 20
  } = params || {}
  let list = mockVisits.filter(canReadVisit)
  if (visibility) list = list.filter((v) => (v.visibility ?? 'superiors') === visibility)
  if (code) list = list.filter((v) => matchBizCode(v.code, code))
  if (customerName) list = list.filter((v) => v.customerName.includes(customerName))
  // 查询参数经路由传入时可能是字符串，统一按字符串比较
  if (customerId != null && customerId !== '')
    list = list.filter((v) => v.customerId != null && String(v.customerId) === String(customerId))
  // 申请人按所选人员的人员档案编号精确匹配（与申请人认人同口径），不按姓名包含匹配；非法编号按未选处理
  const wantedApplicant = parsePersonIdParam(applicantId)
  if (wantedApplicant != null) {
    list = list.filter((v) => samePersonId(visitApplicantId(v), wantedApplicant))
  }
  if (applicantDept) list = list.filter((v) => v.applicantDept.includes(applicantDept))
  if (visitMethod) list = list.filter((v) => v.visitMethod === visitMethod)
  if (customerGrade) list = list.filter((v) => v.customerGrade === customerGrade)
  if (jobLevel) list = list.filter((v) => v.jobLevel === jobLevel)
  if (startDate) list = list.filter((v) => toDateKey(v.visitDate) >= toDateKey(startDate))
  if (endDate) list = list.filter((v) => toDateKey(v.visitDate) <= toDateKey(endDate))
  // 创建时间带时分秒，归一到日期比较，止日期含当天（存量值可能是「2026/1/5 09:03:05」，slice 取不对）
  if (createStartTime)
    list = list.filter((v) => toDateKey(v.createTime) >= toDateKey(createStartTime))
  if (createEndTime) list = list.filter((v) => toDateKey(v.createTime) <= toDateKey(createEndTime))
  const now = new Date()
  const overdueOf = (v) => hasOverdueVisitTodos(v.todoList || [], now)
  if (params.overdue === 'true' || params.overdue === true) list = list.filter(overdueOf)
  if (params.overdue === 'false' || params.overdue === false)
    list = list.filter((v) => !overdueOf(v))
  list = list.map((v) => ({
    ...v,
    overdue: overdueOf(v),
    todoList: (v.todoList || []).map((t) => ({
      ...t,
      dueDate: getVisitTodoDeadline(t.dueDate),
      overdue: isTaskOverdue(getVisitTodoDeadline(t.dueDate), t.status, now)
    }))
  }))
  // 客户编号只对当页记录派生，避免整表反查
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(withVisitCustomerCode)
  return paged
}

function assertVisitVisibility(visibility) {
  if (visibility !== 'private' && visibility !== 'superiors') throw new Error('无效的可见范围')
}

/** 新增客户拜访 */
export function addVisitMock(data) {
  const { visibility = 'superiors' } = data
  assertVisitVisibility(visibility)
  assertVisitFields(data)
  const todoInput = resolveTodoListAssignees(data.todoList, [])
  assertTodoDueDates(todoInput)
  // 申请人/申请部门一律取当前登录人，忽略请求体里的值（导入同走此口）
  const { applicant, applicantDept } = getVisitApplicantMock()
  const me = currentUser()
  const visitId = nextVisitId++
  const createdAt = nowDateTime()
  const newVisit = {
    id: visitId,
    code: nextBizCode('visit', visitId, createdAt),
    visitDate: data.visitDate || '',
    applicant,
    applicantDept,
    applicantId: me.id,
    applicantAccountId: me.accountId,
    visibility,
    customerId: data.customerId ?? null,
    customerName: data.customerName || '',
    parentCustomer: data.parentCustomer || '',
    subCustomers: data.subCustomers || '',
    customerGrade: data.customerGrade || '',
    keyContact: data.keyContact || '',
    contactDept: data.contactDept || '',
    jobLevel: data.jobLevel || '',
    visitMethod: data.visitMethod || '',
    communication: data.communication || '',
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    // 规整待办：补齐 id/status，反馈字段初始化
    todoList: todoInput.map(normalizeTodo),
    createTime: createdAt,
    updateTime: createdAt
  }
  mockVisits.unshift(newVisit)
  // 为待处理待办生成工作台待办提醒
  newVisit.todoList.forEach((todo) => {
    if (todo.status === 'pending' && todo.content) createTodoReminder(newVisit, todo)
  })
  // 记录新增操作日志
  recordAudit({
    entityType: 'visit',
    entityId: newVisit.id,
    entityName: newVisit.customerName,
    action: 'create',
    summary: `新增拜访记录「${newVisit.customerName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: toAuditVisit(newVisit)
  })
  return withVisitCustomerCode(newVisit)
}

/** 切换拜访可见范围，仅申请人本人可操作。 */
export function updateVisitVisibilityMock(id, visibility) {
  assertVisitVisibility(visibility)
  const visit = findAccessibleVisit(id)
  if (!isVisitApplicant(visit)) throw new Error('仅申请人本人可修改可见范围')
  const previous = visit.visibility ?? 'superiors'
  if (previous !== visibility) {
    visit.applicantId = visitApplicantId(visit)
    visit.visibility = visibility
    visit.updateTime = nowDateTime()
    recordAudit({
      entityType: 'visit',
      entityId: visit.id,
      entityName: visit.customerName,
      action: 'update',
      summary: '修改拜访记录可见范围',
      changes: todoRows([
        [
          'visibility',
          '可见范围',
          getVisitVisibilityLabel(previous),
          getVisitVisibilityLabel(visibility)
        ]
      ])
    })
  }
  return { visibility, updateTime: visit.updateTime }
}

/** 更新客户拜访 */
export function updateVisitMock(id, rawData) {
  const existing = findEditableVisit(id, '仅申请人本人可编辑该拜访记录')
  const index = mockVisits.indexOf(existing)
  // 申请人/申请部门创建时定格为录入人，编辑不可改：直接剔除，也不进审计比对
  const {
    id: _id,
    applicant: _applicant,
    applicantDept: _applicantDept,
    applicantId: _applicantId,
    applicantAccountId: _applicantAccountId,
    visibility: _visibility,
    canChangeVisibility: _canChangeVisibility,
    // 权限标记由服务端按登录人派生，回传的值不落库
    canEdit: _canEdit,
    ...data
  } = rawData || {}
  assertVisitFields(data, existing)
  if (Array.isArray(data.todoList)) {
    data.todoList = resolveTodoListAssignees(data.todoList, mockVisits[index].todoList || [])
    assertTodoDueDates(data.todoList)
  }
  // 变更前快照，用于计算字段级差异
  const before = { ...mockVisits[index] }
  const oldTodos = mockVisits[index].todoList || []
  // 传入 todoList 时规整并同步工作台待办；未传入则保留原值
  const nextTodos = Array.isArray(data.todoList) ? data.todoList.map(normalizeTodo) : oldTodos
  mockVisits[index] = {
    ...mockVisits[index],
    ...data,
    attachments: Array.isArray(data.attachments) ? data.attachments : mockVisits[index].attachments,
    todoList: nextTodos,
    updateTime: nowDateTime()
  }
  // 仅当显式传入 todoList 时才做待办增删改同步
  if (Array.isArray(data.todoList)) {
    const newIds = new Set(nextTodos.map((t) => t.id))
    // 已删除的待办：关闭其对应的工作台待办
    oldTodos.forEach((t) => {
      if (!newIds.has(t.id)) completeReminderBySourceMock('visit', t.id)
    })
    const oldById = new Map(oldTodos.map((t) => [t.id, t]))
    // 拜访客户变更时，其下所有待办对应提醒的 project 都需刷新
    const customerChanged = before.customerName !== mockVisits[index].customerName
    nextTodos.forEach((t) => {
      const prev = oldById.get(t.id)
      if (!prev) {
        // 新增的待处理待办：生成工作台待办
        if (t.status === 'pending' && t.content) createTodoReminder(mockVisits[index], t)
      } else if (
        t.status === 'pending' &&
        (prev.content !== t.content ||
          prev.assigneeId !== t.assigneeId ||
          prev.dueDate !== t.dueDate ||
          customerChanged)
      ) {
        // 已有待办内容/负责人/截止/关联客户变更：同步更新对应待办的展示字段
        updateReminderBySourceMock('visit', t.id, {
          content: t.content,
          project: mockVisits[index].customerName,
          deadline: getVisitTodoDeadline(t.dueDate),
          assigneeId: t.assigneeId ?? null,
          assigneeName: t.assignee,
          priority: todoPriority(t.dueDate)
        })
      }
    })
  }
  // 记录编辑操作日志：仍只比对请求体出现的键，但取值用落库后的记录（todoList 经过 normalizeTodo 规整），
  // TO DO 清单两侧都转成可读文本再比
  const saved = mockVisits[index]
  const afterAudit = Object.fromEntries(Object.keys(data || {}).map((k) => [k, saved[k]]))
  recordUpdate('visit', id, saved.customerName, toAuditVisit(before), toAuditVisit(afterAudit))
  // 回传落库后的记录（含当前登录人的操作权限），详情就地刷新后按钮口径与重新打开一致
  return withVisitCustomerCode(saved)
}

/**
 * 提交拜访待办的反馈结果：写入反馈文本/附件，标记待办为已完成，并关闭对应工作台待办
 * @param visitId 拜访记录 ID
 * @param todoId 待办任务 ID
 * @param feedback 反馈文本
 * @param feedbackAttachments 反馈附件
 */
export function submitVisitTodoFeedbackMock(visitId, todoId, feedback, feedbackAttachments) {
  const visit = findAccessibleVisit(visitId)
  const todo = (visit.todoList || []).find((t) => t.id === todoId)
  if (!todo) throw new Error('待办任务不存在')
  // 只有待反馈的待办可提交：已反馈的不可重复提交，已废弃的不可再反馈
  if (todo.status === 'done') throw new Error('该待办已反馈，不可重复提交')
  if (todo.status === 'discarded') throw new Error('该待办已废弃，不可填写反馈')
  if (!canFeedbackTodo(visit, todo)) {
    // 超级管理员查看他人私密拜访：沿用原提示
    if (visit.visibility === 'private' && isSuperAdmin()) {
      throw new Error('无权修改该私密拜访记录')
    }
    throw new Error('仅待办负责人可填写反馈')
  }
  const now = nowDateTime()
  // 改写前取旧状态，供日志出「待办状态」前后值
  const prevStatus = todo.status
  todo.feedback = feedback || ''
  todo.feedbackAttachments = Array.isArray(feedbackAttachments) ? feedbackAttachments : []
  todo.status = 'done'
  todo.feedbackTime = now
  todo.updateTime = now
  visit.updateTime = now
  // 关闭对应的工作台待办
  completeReminderBySourceMock('visit', todoId)
  // 记录待办反馈操作日志（挂在父级拜访记录下，待办本身不是独立实体）
  recordAudit({
    entityType: 'visit',
    entityId: visitId,
    entityName: visit.customerName,
    action: 'action',
    summary: `提交待办「${todo.content}」的反馈，待办状态调整为「已反馈」`,
    changes: todoRows([
      ['todo.status', '待办状态', TODO_STATUS_LABELS[prevStatus], TODO_STATUS_LABELS.done],
      ['todo.feedback', '反馈结果', '', todo.feedback],
      [
        'todo.feedbackAttachments',
        '反馈附件',
        '',
        todo.feedbackAttachments.map((f) => f?.name).join('、')
      ]
    ]).filter((r) => r.before !== r.after)
  })
  // 已反馈后不可再提交：随结果回传 canFeedback=false，详情就地合并后按钮口径与重新打开一致
  return { ...todo, overdue: false, canFeedback: false }
}

/**
 * 新增单条拜访待办：追加到清单尾部，生成工作台待办提醒
 * @param visitId 拜访记录 ID
 * @param data 待办内容/负责人/截止时间
 */
export function addVisitTodoMock(visitId, data) {
  const visit = findEditableVisit(visitId, '仅申请人本人可布置待办')
  if (!data.content || !String(data.content).trim()) throw new Error('待办任务内容不能为空')
  if (!data.dueDate) throw new Error('请选择截止时间')
  const owner = resolveTodoAssignee(data.assigneeId)
  const todo = normalizeTodo({
    content: data.content,
    ...owner,
    dueDate: data.dueDate,
    status: 'pending'
  })
  visit.todoList = [...(visit.todoList || []), todo]
  visit.updateTime = nowDateTime()
  // 新增的待处理待办生成工作台待办提醒
  createTodoReminder(visit, todo)
  // 记录待办新增操作日志（挂在父级拜访记录下）
  recordAudit({
    entityType: 'visit',
    entityId: visitId,
    entityName: visit.customerName,
    action: 'action',
    summary: `新增待办「${todo.content}」${todo.assignee ? `，负责人：${todo.assignee}` : ''}${todo.dueDate ? `，截止：${todo.dueDate}` : ''}`,
    changes: todoRows([
      ['todo.content', '待办内容', '', todo.content],
      ['todo.assignee', '待办负责人', '', todo.assignee],
      ['todo.dueDate', '截止时间', '', todo.dueDate],
      ['todo.status', '待办状态', '', TODO_STATUS_LABELS[todo.status]]
    ]).filter((r) => r.after !== '空')
  })
  // 回传当前登录人对这条待办的反馈权限，详情就地合并后按钮口径与重新打开一致
  return { ...todo, overdue: false, canFeedback: canFeedbackTodo(visit, todo) }
}

/**
 * 编辑单条拜访待办：仅待反馈状态可编辑，同步刷新工作台待办提醒
 * @param visitId 拜访记录 ID
 * @param todoId 待办任务 ID
 * @param data 待办内容/负责人/截止时间
 */
export function updateVisitTodoMock(visitId, todoId, data) {
  const visit = findEditableVisit(visitId, '仅申请人本人可编辑待办')
  const todo = (visit.todoList || []).find((t) => t.id === todoId)
  if (!todo) throw new Error('待办任务不存在')
  if (todo.status !== 'pending') throw new Error('仅待反馈的待办可编辑')
  if (!data.content || !String(data.content).trim()) throw new Error('待办任务内容不能为空')
  if (!data.dueDate) throw new Error('请选择截止时间')
  const owner = resolveTodoAssignee(data.assigneeId, todo.assigneeId)
  // 改动前快照：用于日志里出具字段级前后对比
  const beforeTodo = { content: todo.content, assignee: todo.assignee, dueDate: todo.dueDate }
  todo.content = data.content
  todo.assigneeId = owner.assigneeId
  todo.assignee = owner.assignee
  todo.dueDate = data.dueDate || ''
  todo.updateTime = nowDateTime()
  visit.updateTime = todo.updateTime
  // 同步更新对应工作台待办的展示字段
  updateReminderBySourceMock('visit', todoId, {
    content: todo.content,
    project: visit.customerName,
    deadline: getVisitTodoDeadline(todo.dueDate),
    assigneeId: todo.assigneeId ?? null,
    assigneeName: todo.assignee,
    priority: todoPriority(todo.dueDate)
  })
  // 记录待办编辑操作日志：逐字段列出实际发生变化的项
  const todoFieldNames = { content: '待办内容', assignee: '待办负责人', dueDate: '截止时间' }
  const todoDiff = Object.keys(todoFieldNames)
    .filter((k) => (beforeTodo[k] || '') !== (todo[k] || ''))
    .map((k) => `${todoFieldNames[k]}「${beforeTodo[k] || '空'}」→「${todo[k] || '空'}」`)
  // 用户点了保存就留痕：无变化记「编辑待办（内容无变化）」
  recordAudit({
    entityType: 'visit',
    entityId: visitId,
    entityName: visit.customerName,
    action: 'action',
    summary: todoDiff.length ? `编辑待办：${todoDiff.join('；')}` : '编辑待办（内容无变化）',
    changes: todoRows(
      Object.keys(todoFieldNames)
        .filter((k) => (beforeTodo[k] || '') !== (todo[k] || ''))
        .map((k) => [`todo.${k}`, todoFieldNames[k], beforeTodo[k], todo[k]])
    )
  })
  // 改负责人后反馈权限可能变化，随结果回传
  return { ...todo, canFeedback: canFeedbackTodo(visit, todo) }
}

/**
 * 废弃单条拜访待办（软删除）：标记为已废弃，关闭对应工作台待办提醒
 * @param visitId 拜访记录 ID
 * @param todoId 待办任务 ID
 */
export function discardVisitTodoMock(visitId, todoId) {
  const visit = findEditableVisit(visitId, '仅申请人本人可废弃待办')
  const todo = (visit.todoList || []).find((t) => t.id === todoId)
  if (!todo) throw new Error('待办任务不存在')
  if (todo.status !== 'pending') throw new Error('仅待反馈的待办可废弃')
  todo.status = 'discarded'
  todo.updateTime = nowDateTime()
  visit.updateTime = todo.updateTime
  // 关闭对应的工作台待办提醒
  completeReminderBySourceMock('visit', todoId)
  // 记录待办废弃操作日志（与新增/编辑/反馈成对，避免废弃成为唯一静默动作）
  recordAudit({
    entityType: 'visit',
    entityId: visitId,
    entityName: visit.customerName,
    action: 'action',
    summary: `废弃待办「${todo.content}」`,
    changes: todoRows([
      ['todo.status', '待办状态', TODO_STATUS_LABELS.pending, TODO_STATUS_LABELS.discarded]
    ])
  })
  return { ...todo }
}

/** 删除客户拜访 */
export function deleteVisitMock(id) {
  const removed = findEditableVisit(id, '仅申请人本人可删除该拜访记录')
  deletedVisitScopes.set(removed.id, {
    visibility: removed.visibility,
    applicantId: visitApplicantId(removed),
    applicantAccountId: removed.applicantAccountId
  })
  mockVisits.splice(mockVisits.indexOf(removed), 1)
  // 关闭该拜访下所有待办对应的工作台待办，避免残留指向已删除记录的僵尸提醒
  ;(removed.todoList || []).forEach((t) => completeReminderBySourceMock('visit', t.id))
  // 记录删除操作日志
  recordAudit({
    entityType: 'visit',
    entityId: id,
    entityName: removed.customerName,
    action: 'delete',
    summary: `删除拜访记录「${removed.customerName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: toAuditVisit(removed)
  })
  return true
}

/** 按客户 ID 获取拜访记录（供客户详情聚合使用） */
export function getVisitsByCustomerMock(customerId) {
  return mockVisits
    .filter((v) => v.customerId === customerId && canReadVisit(v))
    .map((v) => withVisitPermissions(v, v))
}

/** 客户删除依赖检查需包含所有关联拜访。 */
export function hasVisitsByCustomerMock(customerId) {
  return mockVisits.some((v) => v.customerId === customerId)
}

/** 按 ID 获取单条拜访记录详情（供携带 id 跳转后打开详情），不存在则抛错 */
export function getVisitDetailMock(id) {
  return withVisitCustomerCode(findAccessibleVisit(id))
}

// ==================== 操作日志基线登记 ====================
// entityName 取 customerName（与本文件各埋点一致），applicant 是拜访申请人即创建人
registerAuditBaseline('visit', {
  records: () => mockVisits,
  id: (v) => v.id,
  name: (v) => v.customerName,
  operator: (v) => v.applicant,
  time: (v) => v.createTime,
  summary: (v, name) => `新增拜访记录：${name}`,
  // 拜访记录可反推的只有「布置了跟进事项」：todoList 非空即成立。
  // 种子 todoList 项无 status 字段（均为待办），故不派生完成/反馈动作
  derive: (v) => {
    const todos = Array.isArray(v.todoList) ? v.todoList.filter((t) => t && t.content) : []
    if (!todos.length) return []
    return [
      {
        action: 'action',
        summary: `布置跟进事项 ${todos.length} 项：${todos
          .map((t) => t.content)
          .join('、')
          .slice(0, 40)}`
      }
    ]
  },
  // 跟进事项由上面的派生动作单独成条，不再重复进创建快照
  snapshotExclude: ['todoList', 'visibility', 'applicantId', 'applicantAccountId']
})
