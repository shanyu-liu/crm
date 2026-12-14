// @ts-nocheck
/**
 * 无合同报备审批 Mock 数据（收入合同管理 - 无合同报备前置准入审批）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 * - 审批流转节点由外部流程平台配置，此处仅维护状态：审批中/审批通过/已驳回/已撤回
 */

import { recordAudit } from './auditLog'
import { registerAuditReadGuard } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'
import { relativeDateTime } from './reminder'
import { bindPlanReminder } from './planReminder'
import { backfillPersonIdsByUniqueName, backfillHandlerIdsByUniqueName } from './organization'
// 当前登录人 / 审批人校验 / 默认审批人：只在函数体内调用，模块顶层不求值
import { currentUser, assertApprover, assertActiveUser, isSuperAdmin } from './currentUser'
import { getNodeApprover } from './approverConfig'
// 零依赖模块：日期归一（纯函数）与当前时间格式化，不改求值顺序
import { toDateKey } from './contractFilter'
import { parsePersonIdParam, samePersonId } from './personFilter'
import { nowDateTime } from '@/utils/dataprocess/format'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'

/** 申请人人员编号：只读记录上的编号，存量种子已在加载期按唯一姓名回填；仍缺的返回 null（重名按姓名反查会认错人） */
function applicantPersonId(record) {
  return record.applicantPersonId ?? null
}

/** 审批人编号：只读记录上的编号，存量种子已在加载期按唯一姓名回填；仍缺的返回 null */
function approverPersonId(record) {
  return record.approverId ?? null
}

/** 报备可见：能访问申请人数据，或当前用户是该单审批人（审批人不受申请人数据范围限制） */
function canViewApproval(record) {
  return (
    currentUserCanAccessData(applicantPersonId(record)) ||
    currentUserIsApproverOf([approverPersonId(record)])
  )
}

// 注册无合同报备审批的审计字段中文名（供新增快照与编辑差异展示）
registerEntityFields('blankDraftApproval', {
  code: '申请编号',
  applyContent: '申请内容',
  applyItem: '申请事项',
  detail: '详细说明',
  expectedSignDate: '合同预计签订时间',
  unsignedReason: '未签合同原因',
  businessContent: '业务内容',
  ourSignSubject: '我方签约主体',
  partnerSignSubject: '贵司签约主体',
  invoiceContent: '开票内容',
  invoiceTaxRate: '开票税率',
  taxMgmtFeeStandard: '税金及管理费标准',
  settleMode: '结算模式',
  needAdvance: '是否垫资',
  advanceRemark: '垫资备注',
  approver: '审批人',
  applicant: '申请人',
  applyTime: '申请时间',
  status: '审批状态',
  // 申请表单的图片/附件（中文名取 dict/fields/contractFlow.ts 的 images/attachments）
  images: '图片',
  attachments: '附件',
  // 审批处理时落库，供审批日志出前后值
  approveComment: '审批意见',
  handlerName: '处理人'
})

// 无合同报备审批记录（模块顶层持久化）
const mockApprovals = [
  {
    id: 1,
    // code 不在种子里写死：统一由文件末尾 stampBizCode 按 id + applyTime 派生
    applyContent: '国网江苏电力应急抢修支撑服务无合同报备',
    applyItem: '无合同报备',
    detail: '客户紧急抢修需求，暂无标准合同文本，需先行起拟保障服务',
    expectedSignDate: '2026-09-15',
    images: [{ name: '抢修现场照片.jpg', size: 1280 }],
    attachments: [{ name: '应急服务需求函.pdf', size: 356 }],
    approver: '超级管理员',
    applicant: '李慧敏',
    applyTime: '2026-07-20 10:00:00',
    status: '审批通过'
  },
  {
    id: 2,
    applyContent: '中石化华东临时运维补充服务无合同报备',
    applyItem: '无合同报备',
    detail: '框架合同外新增临时运维范围，无现成合同文件',
    expectedSignDate: '2026-08-31',
    images: [],
    attachments: [{ name: '运维范围说明.docx', size: 88 }],
    approver: '超级管理员',
    applicant: '王建国',
    applyTime: '2026-07-22 14:30:00',
    status: '审批通过'
  },
  {
    id: 3,
    applyContent: '南方电网广东配网数据治理服务无合同报备',
    applyItem: '无合同报备',
    detail: '新业务方向探索，尚无标准合同模板',
    expectedSignDate: '2026-10-10',
    images: [],
    attachments: [{ name: '配网数据治理服务范围说明.docx', size: 64 }],
    approver: '李慧敏',
    applicant: '超级管理员',
    applyTime: '2026-07-25 09:15:00',
    status: '审批中'
  },
  {
    id: 4,
    applyContent: '华能山东风电场零星技术服务无合同报备',
    applyItem: '无合同报备',
    detail: '零星技术服务，金额较小，客户要求快速起拟',
    expectedSignDate: '2026-08-20',
    images: [],
    attachments: [{ name: '技术服务清单.xlsx', size: 42 }],
    approver: '超级管理员',
    applicant: '李慧敏',
    applyTime: '2026-07-28 16:00:00',
    status: '已驳回'
  },
  {
    id: 5,
    applyContent: '大唐国际发电厂智能巡检试点服务无合同报备',
    applyItem: '无合同报备',
    detail: '试点项目先行起拟，正式合同待商务谈判后补充',
    expectedSignDate: '2026-09-30',
    images: [{ name: '巡检方案示意.png', size: 960 }],
    attachments: [{ name: '试点合作意向书.pdf', size: 512 }],
    // 申请人为超管：审批通过后的「合同签订」到期预警待办派给超管，供工作台演示
    approver: '李慧敏',
    applicant: '超级管理员',
    applyTime: '2026-07-30 11:20:00',
    status: '审批通过'
  }
]

// 为存量种子补齐报备单新增字段的演示值（新字段随本次报备单重构引入，历史种子未含）
const seedSupplements = [
  {
    unsignedReason: '甲方订单审定后方可签订下游合同，时间滞后，现紧急需向下游付款',
    businessContent: '应急抢修支撑服务，涉及现场运维与备件供应',
    ourSignSubject: '中城工联上海',
    partnerSignSubject: '国网江苏省电力有限公司',
    invoiceContent: '*技术服务*技术服务费',
    invoiceTaxRate: '6%',
    taxMgmtFeeStandard: '开票金额1%',
    settleMode: '按月结算',
    needAdvance: '是',
    advanceRemark: '垫资不超过30万元'
  },
  {
    unsignedReason: '框架合同外新增临时范围，暂无标准合同文本',
    businessContent: '临时运维补充服务，含设备巡检与故障处理',
    ourSignSubject: '中城工联佛山',
    partnerSignSubject: '中石化华东分公司',
    invoiceContent: '*信息技术服务*运维服务费',
    invoiceTaxRate: '6%',
    taxMgmtFeeStandard: '开票金额1.5%',
    settleMode: '按季度结算',
    needAdvance: '否',
    advanceRemark: ''
  },
  {
    unsignedReason: '新业务方向探索，尚无标准合同模板',
    businessContent: '配网数据治理服务，含数据采集与建模',
    ourSignSubject: '中城工联成都',
    partnerSignSubject: '南方电网广东电网有限责任公司',
    invoiceContent: '*软件开发*软件开发费',
    invoiceTaxRate: '13%',
    taxMgmtFeeStandard: '开票金额1%',
    settleMode: '一次性结算',
    needAdvance: '否',
    advanceRemark: ''
  },
  {
    unsignedReason: '零星技术服务金额较小，客户要求快速起拟',
    businessContent: '风电场零星技术服务，含设备调试',
    ourSignSubject: '中城工联重庆第二分公司',
    partnerSignSubject: '华能山东发电有限公司',
    invoiceContent: '*技术服务*技术服务费',
    invoiceTaxRate: '6%',
    taxMgmtFeeStandard: '开票金额2%',
    settleMode: '按次结算',
    needAdvance: '是',
    advanceRemark: '垫资约10万元'
  },
  {
    unsignedReason: '试点项目先行起拟，正式合同待商务谈判后补充',
    businessContent: '智能巡检试点服务，含无人机巡检与报告',
    ourSignSubject: '中城工联上海',
    partnerSignSubject: '大唐国际发电股份有限公司',
    invoiceContent: '*计算机网络设备*计算机',
    invoiceTaxRate: '13%',
    taxMgmtFeeStandard: '开票金额1%',
    settleMode: '分期结算',
    needAdvance: '否',
    advanceRemark: ''
  }
]
mockApprovals.forEach((record, index) => {
  Object.assign(record, seedSupplements[index] || {})
})

for (let index = 0; index < 6; index += 1) {
  const template = mockApprovals[index % 5]
  const id = index + 6
  const day = String(index + 1).padStart(2, '0')
  const status = ['审批中', '审批通过', '已驳回'][index % 3]
  mockApprovals.push({
    ...structuredClone(template),
    id,
    applyContent: `业务服务无合同报备申请-${String(id).padStart(3, '0')}`,
    detail: `演示报备：${template.businessContent}；合同文本正在与客户确认，申请先行审批并按计划补签。`,
    expectedSignDate: `2026-12-${String(10 + index).padStart(2, '0')}`,
    attachments: [{ name: `无合同报备支撑材料-${id}.pdf`, size: 240 + index * 17 }],
    images: index % 2 ? [] : [{ name: `现场服务照片-${id}.jpg`, size: 320 + index * 12 }],
    // 申请人须是档案里唯一的姓名（撤回、我发起的只按编号认人，编号在下方加载期按唯一姓名回填）；
    // 后两条报备不对应客户或业务负责人，沿用所复制模板报备的申请人
    applicant: ['李慧敏', '张伟', '陈杰', '王强'][index] ?? template.applicant,
    approver: '超级管理员',
    applyTime: `2026-10-${day} 10:20:00`,
    status,
    approveComment:
      status === '审批通过'
        ? '业务内容、结算方式及签约计划完整，同意'
        : status === '已驳回'
          ? '请补充客户书面确认及预计签约节点'
          : '',
    handleTime: status === '审批中' ? undefined : `2026-10-${day} 16:10:00`,
    handlerName: status === '审批中' ? undefined : '超级管理员',
    unsignedReason: `客户采购流程尚未完成，${template.unsignedReason}`,
    businessContent: `${template.businessContent}（报备批次${id}）`,
    ourSignSubject: template.ourSignSubject,
    partnerSignSubject: template.partnerSignSubject,
    invoiceContent: template.invoiceContent,
    invoiceTaxRate: template.invoiceTaxRate,
    taxMgmtFeeStandard: template.taxMgmtFeeStandard,
    settleMode: template.settleMode,
    needAdvance: template.needAdvance,
    advanceRemark: template.needAdvance === '是' ? `按合同约定控制垫资额度，申请批次${id}` : ''
  })
}

// 已结束种子的审批意见与处理时间（原写在审批流静态种子里，改为落在报备记录上，审批流由此派生）
const SEED_HANDLED = {
  1: { approveComment: '情况属实，同意先行起拟', handleTime: '2026-07-20 15:20:00' },
  2: { approveComment: '情况属实，同意起拟', handleTime: '2026-07-22 15:00:00' },
  4: { approveComment: '金额较小可走标准模板，无需无合同报备', handleTime: '2026-07-29 09:40:00' },
  5: { approveComment: '同意', handleTime: '2026-07-30 16:00:00' }
}
mockApprovals.forEach((record) => Object.assign(record, SEED_HANDLED[record.id] || {}))

// 这批已通过的报备仍待补签合同，截止时间覆盖今天、逾期和即将到期。
const signingReminderSubjects = [
  '江苏配网应急巡检服务',
  '华东管网监测设备保养',
  '广东配网台账数据清洗',
  '山东风机叶片检测服务',
  '大唐电厂无人机巡检服务',
  '江苏变电站备件盘点',
  '华东管网数据采集补充服务',
  '广东配网现场数据核验',
  '山东风电场应急调试服务',
  '大唐电厂巡检系统点位标定'
]
const signingReminderBaseId = Math.max(...mockApprovals.map((record) => record.id)) + 1
const signingReminderApprovals = signingReminderSubjects.map((subject, index) => {
  const template = mockApprovals[index % seedSupplements.length]
  return {
    ...structuredClone(template),
    id: signingReminderBaseId + index,
    applyContent: `${subject}无合同报备`,
    businessContent: subject,
    detail: `${subject}已完成业务确认，待双方走完合同用印流程。`,
    expectedSignDate: relativeDateTime((index % 5) - 2).slice(0, 10),
    applicant: '超级管理员',
    approver: '李慧敏',
    handlerName: '李慧敏',
    applyTime: `${relativeDateTime(-7 - index, '09:30')}:00`,
    handleTime: `${relativeDateTime(-6 - index, '16:00')}:00`,
    approveComment: '同意按预计签约日期补签正式合同。',
    status: '审批通过',
    images: [],
    attachments: [{ name: `${subject}书面确认.pdf`, size: 240 + index * 17 }]
  }
})
mockApprovals.push(...signingReminderApprovals)

// 申请人主动撤回的报备：工作台「已撤回」状态的演示数据（原由已下线的往来款领款撤回种子提供）
const withdrawnBaseId = Math.max(...mockApprovals.map((record) => record.id)) + 1
for (let index = 0; index < 10; index += 1) {
  const template = mockApprovals[index % seedSupplements.length]
  const day = String(index + 11).padStart(2, '0')
  const id = withdrawnBaseId + index
  mockApprovals.push({
    ...structuredClone(template),
    id,
    applyContent: `业务服务无合同报备申请-${String(id).padStart(3, '0')}`,
    detail: `演示报备：${template.businessContent}；客户调整采购计划，申请人撤回后待重新发起。`,
    businessContent: `${template.businessContent}（报备批次${id}）`,
    applicant: '超级管理员',
    approver: '李慧敏',
    applyTime: `2026-10-${day} 09:10:00`,
    status: '已撤回',
    approveComment: '申请人主动撤回审批申请',
    handlerName: '超级管理员',
    handleTime: `2026-10-${day} 11:30:00`,
    images: [],
    attachments: [{ name: `无合同报备撤回说明-${id}.pdf`, size: 180 + index * 9 }]
  })
}

// 补签待办唯一来源：读取待办前对账全部报备，审批通过且有预计签订时间的派一条（去重键保证只派一次），
// 审批处理时不再另行派发，避免同一报备出现两条补签待办
bindPlanReminder({
  sourceType: 'blankDraftApproval',
  records: () => mockApprovals,
  spec: signingReminderSpec
})

// 存量种子只记了申请人、审批人姓名：加载期按唯一姓名回填人员编号，撤回与认领只按编号认人
// （重名或档案里没有此人的保持 null，宁可谁都处理不了也不认错人）
backfillPersonIdsByUniqueName(mockApprovals, [
  ['applicantPersonId', 'applicant'],
  ['approverId', 'approver']
])
// 处理人同样只记了姓名（代审形态取括号前本人）：补处理人编号，「我已审批」只按编号认人
backfillHandlerIdsByUniqueName(mockApprovals, 'handlerId', 'handlerName')
// 申请编号统一按全系统业务编号规则派生（WQ-年月-流水-校验位），时间取申请时间而非创建时间
stampBizCode(mockApprovals, 'blankDraft', { timeField: 'applyTime' })

let nextId = Math.max(...mockApprovals.map((record) => record.id)) + 1

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 无合同报备审批列表（按申请时间倒序） */
export function getBlankDraftApprovalListMock(params = {}) {
  const {
    code,
    applyItem,
    applicantId,
    status,
    startTime,
    endTime,
    page = 1,
    pageSize = 20
  } = params || {}
  let list = mockApprovals.filter(canViewApproval)
  if (code) list = list.filter((a) => matchBizCode(a.code, code))
  if (applyItem) list = list.filter((a) => a.applyItem.includes(applyItem))
  // 申请人按所选人员的人员档案编号精确匹配（与撤回认人同口径），不按姓名包含匹配；缺编号的历史单不命中
  const wantedApplicant = parsePersonIdParam(applicantId)
  if (wantedApplicant != null) {
    list = list.filter((a) => samePersonId(applicantPersonId(a), wantedApplicant))
  }
  if (status) list = list.filter((a) => a.status === status)
  // 申请时间范围过滤：含起止当日；存量值可能是斜杠格式，先归一为 YYYY-MM-DD 再比
  if (startTime) list = list.filter((a) => toDateKey(a.applyTime) >= toDateKey(startTime))
  if (endTime) list = list.filter((a) => toDateKey(a.applyTime) <= toDateKey(endTime))
  list.sort((a, b) => b.applyTime.localeCompare(a.applyTime))
  return paginate(list, page, pageSize)
}

/** 无合同报备审批详情：与列表同口径做数据权限过滤，找不到按不存在处理 */
export function getBlankDraftApprovalDetailMock(id) {
  const record = mockApprovals.find((a) => a.id === Number(id) && canViewApproval(a))
  if (!record) throw new Error('无合同报备记录不存在')
  return { ...record }
}

/** 发起无合同报备审批申请 */
export function applyBlankDraftApprovalMock(data) {
  // 服务端侧必填校验，防止绕过前端表单创建空记录（垫资备注为选填，不校验）
  if (!data.applyContent?.trim()) throw new Error('申请内容不能为空')
  if (!data.applyItem?.trim()) throw new Error('申请事项不能为空')
  if (!data.expectedSignDate?.trim()) throw new Error('合同预计签订时间不能为空')
  if (!data.unsignedReason?.trim()) throw new Error('未签合同原因不能为空')
  if (!data.businessContent?.trim()) throw new Error('业务内容不能为空')
  if (!data.ourSignSubject?.trim()) throw new Error('我方签约主体不能为空')
  if (!data.partnerSignSubject?.trim()) throw new Error('贵司签约主体不能为空')
  if (!data.invoiceContent?.trim()) throw new Error('开票内容不能为空')
  if (!data.invoiceTaxRate?.trim()) throw new Error('开票税率不能为空')
  if (!data.taxMgmtFeeStandard?.trim()) throw new Error('税金及管理费标准不能为空')
  if (!data.settleMode?.trim()) throw new Error('结算模式不能为空')
  if (!data.needAdvance?.trim()) throw new Error('是否垫资不能为空')
  // 审批人取固定默认值（后续接入公司 BPM），不认请求体里的审批人；仍校验为启用人员，姓名以档案为准
  const approverId = getNodeApprover('blankDraft', '审批').id
  const approverName = assertActiveUser(approverId, '审批人')
  // 申请人取当前登录人（通用方案 A），ID 与姓名成对，同申请单既有口径（申请部门按账号 ID 取）
  const me = currentUser()
  // 编号依赖 id 与申请时间，先取出再派生，保证与种子走同一套规则
  const id = nextId++
  const applyTime = nowDateTime()
  const newRecord = {
    id,
    code: nextBizCode('blankDraft', id, applyTime),
    applyContent: data.applyContent || '',
    applyItem: data.applyItem || '',
    detail: data.detail || '',
    expectedSignDate: data.expectedSignDate || '',
    unsignedReason: data.unsignedReason || '',
    businessContent: data.businessContent || '',
    ourSignSubject: data.ourSignSubject || '',
    partnerSignSubject: data.partnerSignSubject || '',
    invoiceContent: data.invoiceContent || '',
    invoiceTaxRate: data.invoiceTaxRate || '',
    taxMgmtFeeStandard: data.taxMgmtFeeStandard || '',
    settleMode: data.settleMode || '',
    needAdvance: data.needAdvance || '',
    advanceRemark: data.advanceRemark || '',
    images: Array.isArray(data.images) ? data.images : [],
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    approver: approverName,
    approverId: Number(approverId),
    applicant: me.name,
    applicantPersonId: me.id,
    // applicantId 与 applicantPersonId 同为人员档案编号：演示账号均已绑定档案，不再写登录账号编号
    applicantId: me.id,
    applyTime,
    status: '审批中'
  }
  mockApprovals.unshift(newRecord)
  // 记录发起无合同报备审批操作日志
  recordAudit({
    entityType: 'blankDraftApproval',
    entityId: newRecord.id,
    entityName: newRecord.applyContent,
    action: 'create',
    summary: `发起无合同报备审批申请（${newRecord.code}）`,
    data: newRecord
  })
  return newRecord
}

/** 审批通过后给申请人派发合同补签提醒。 */
function signingReminderSpec(record) {
  if (record.status !== '审批通过' || !record.expectedSignDate) return null
  return {
    content: `无合同报备「${record.applyContent}」预计签订时间 ${record.expectedSignDate}，请及时补齐正式合同`,
    project: record.applyContent,
    // 待办截止统一为当日 23:59
    deadline: `${record.expectedSignDate} 23:59`,
    // 认人只按编号：处理人取申请人档案编号
    assigneeId: applicantPersonId(record),
    assigneeName: record.applicant,
    path: '/contract/blank-draft-approval',
    priority: 'normal'
  }
}

/**
 * 审批操作：通过 / 驳回
 * 指定审批人（或超管）处理时不受申请人数据范围限制，其余人仍走数据范围校验
 */
export function handleBlankDraftApprovalMock(id, data) {
  const pending = mockApprovals.find((a) => a.id === id && a.status === '审批中')
  return runAsApproverOf(pending ? [approverPersonId(pending)] : [], () =>
    handleBlankDraftApproval(id, data)
  )
}

/** 报备审批处理本体：审批人校验、结论落库、日志与补合同待办 */
function handleBlankDraftApproval(id, data) {
  const record = mockApprovals.find((a) => a.id === id)
  if (!record) throw new Error('审批记录不存在')
  // 先判状态再判数据范围：已办结的单外壳不放行，先判状态才能给审批人准确提示「已审批完成」
  if (record.status !== '审批中') throw new Error('该申请已审批完成，不能重复操作')
  assertCurrentUserCanAccessData(applicantPersonId(record), '报备审批')
  // 校验当前人是指定审批人（通用方案 F）：报备页与工作台共用本函数；超管可代审，处理人记「代 XX」
  let handlerName
  try {
    // 审批人编号为空时只有超管可代审：assertApprover 无编号会按姓名比对，重名时同名的另一个人能审
    if (record.approverId == null && !isSuperAdmin()) throw new Error('审批人编号缺失')
    handlerName = assertApprover({ id: record.approverId, name: record.approver })
  } catch {
    throw new Error('仅指定审批人可处理该审批')
  }
  // 审批结果白名单 + 驳回必填意见：与合同审批 handleApprovalNodeMock 同口径
  const result = data?.result
  if (result !== '通过' && result !== '驳回') throw new Error('请选择审批结果')
  if (result === '驳回' && !String(data.comment || '').trim()) {
    throw new Error('驳回时请填写审批意见')
  }
  // 改写前拷贝，供日志出审批状态/意见/处理人的前后值
  const before = { ...record }
  record.status = result === '通过' ? '审批通过' : '已驳回'
  // 审批意见/驳回原因、实际处理人（超管代审为「XX（代 YY）」）与处理时间落库，供报备记录与工作台审批记录回显
  record.approveComment = String(data.comment || '').trim()
  // 处理人由服务端按当前登录人认定，不采用请求传来的姓名
  record.handlerName = handlerName
  // 处理人人员档案编号：「我已审批」只按它认人（超管代审即超管本人编号）
  record.handlerId = currentUser().id
  record.handleTime = nowDateTime()
  // 记录审批结果操作日志
  recordAudit({
    entityType: 'blankDraftApproval',
    entityId: record.id,
    entityName: record.applyContent,
    action: 'action',
    // 节点名与 getBlankDraftApprovalFlows 的审批节点一致
    summary: `无合同报备「审批」节点${result}${record.approveComment ? `，审批意见：${record.approveComment}` : ''}`,
    before,
    after: record
  })
  // 审批通过后的「补齐正式合同」待办由 bindPlanReminder 对账派发（下次读取待办时生成），这里不重复派
  return { status: record.status }
}

/** 申请人撤回在途无合同报备，释放重复提交限制。 */
export function withdrawBlankDraftApprovalMock(id, _operatorId) {
  const record = mockApprovals.find((a) => a.id === Number(id))
  if (!record) throw new Error('审批记录不存在')
  if (record.status !== '审批中') throw new Error('仅审批中的申请可撤回')
  const applicantId = applicantPersonId(record)
  // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
  const me = currentUser()
  if (applicantId == null || me.id == null || Number(applicantId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  assertCurrentUserCanAccessData(applicantId, '报备审批')
  const before = { ...record }
  record.status = '已撤回'
  record.approveComment = '申请人主动撤回审批申请'
  record.handlerName = record.applicant
  record.handlerId = applicantId
  record.handleTime = nowDateTime()
  recordAudit({
    entityType: 'blankDraftApproval',
    entityId: record.id,
    entityName: record.applyContent,
    action: 'action',
    operator: record.applicant,
    summary: `申请人撤回无合同报备审批（${record.code}）`,
    before,
    after: record
  })
  return { status: record.status }
}

// ==================== 操作日志基线登记 ====================
// 本模块记录无 createTime，申请时间 applyTime 即创建时刻
// 操作日志读取守卫（3.5.1 通用规则）：与报备列表、详情同口径（申请人数据范围，或本单审批人）
registerAuditReadGuard('blankDraftApproval', (id) => {
  const record = mockApprovals.find((a) => a.id === Number(id))
  return !!record && canViewApproval(record)
})

registerAuditBaseline('blankDraftApproval', {
  records: () => mockApprovals,
  id: (a) => a.id,
  name: (a) => a.applyContent,
  operator: (a) => a.applicant,
  time: (a) => a.applyTime,
  summary: (a, name) => `发起无合同报备审批「${name}」`,
  // status：审批中 / 审批通过 / 已驳回 / 已撤回。通过、驳回隐含审批人做过裁决，
  // 处理人优先、审批人兜底当操作人（不落申请人）；撤回由申请人本人操作，与运行时撤回日志同文案
  derive: (a) =>
    a.status === '审批通过'
      ? [
          {
            action: 'action',
            operator: a.handlerName || a.approver,
            summary: '无合同报备审批通过'
          }
        ]
      : a.status === '已驳回'
        ? [
            {
              action: 'action',
              operator: a.handlerName || a.approver,
              summary: '无合同报备审批驳回'
            }
          ]
        : a.status === '已撤回'
          ? [
              {
                action: 'action',
                operator: a.handlerName || a.applicant,
                summary: '申请人撤回无合同报备审批'
              }
            ]
          : [],
  // 审批结论与审批人产生在提交之后，由 derive 的审批动作承载
  snapshotExclude: ['status', 'approver', 'approveComment', 'handlerName']
})

// ==================== 审批流程（读取时由报备记录派生） ====================
/** 无合同报备审批流实例号段：610000 + 报备 id（与往来付款 600000、费用 620000+ 不重叠） */
export const BLANK_DRAFT_FLOW_ID_BASE = 610000
const FLOW_STATUS = { 审批中: '审批中', 审批通过: '审批通过', 已驳回: '已退回', 已撤回: '已撤回' }
const NODE_RESULT = { 审批中: '审批中', 审批通过: '通过', 已驳回: '退回', 已撤回: '撤回' }

/**
 * 某条报备的审批流程（供报备页「审批流转」）：报备记录是唯一真相，新发起的申请同样有流程，
 * 审批意见取记录上的 approveComment。就地处理走报备页 / 工作台，此处只读
 * @param entityId 报备记录 id
 */
export function getBlankDraftApprovalFlows(entityId) {
  const a = mockApprovals.find((x) => x.id === Number(entityId))
  if (!a) return []
  if (!canViewApproval(a)) throw new Error('无权访问该报备审批')
  const flowId = BLANK_DRAFT_FLOW_ID_BASE + a.id
  return [
    {
      id: flowId,
      entityType: 'blankDraftApproval',
      entityId: a.id,
      category: '无合同报备',
      serialNo: a.code,
      flowName: '无合同报备审批流程',
      status: FLOW_STATUS[a.status] || '审批中',
      initiator: a.applicant,
      initiateTime: a.applyTime,
      subject: a.applyContent,
      handleable: false,
      nodes: [
        {
          id: flowId * 100 + 1,
          seq: 1,
          nodeName: '发起申请',
          approver: a.applicant,
          result: '通过',
          comment: a.unsignedReason || a.detail || '',
          time: a.applyTime
        },
        {
          id: flowId * 100 + 2,
          seq: 2,
          nodeName: '审批',
          approver: a.handlerName || a.approver,
          result: NODE_RESULT[a.status] || '审批中',
          comment: a.approveComment || '',
          time: a.handleTime || null
        }
      ]
    }
  ]
}
