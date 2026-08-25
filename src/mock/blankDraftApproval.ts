// @ts-nocheck
/**
 * 无合同报备审批 Mock 数据（收入合同管理 - 无合同报备前置准入审批）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 * - 审批流转节点由外部流程平台配置，此处仅维护状态：审批中/审批通过/已驳回
 */

import { recordAudit } from './auditLog'
import { stampBizCode, nextBizCode, matchBizCode } from './bizCode'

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
    attachments: [],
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
    approver: '超级管理员',
    applicant: '王建国',
    applyTime: '2026-07-30 11:20:00',
    status: '审批通过'
  }
]

// 为存量种子补齐报备单新增字段的演示值（新字段随本次报备单重构引入，历史种子未含）
const seedSupplements = [
  { unsignedReason: '甲方订单审定后方可签订下游合同，时间滞后，现紧急需向下游付款', businessContent: '应急抢修支撑服务，涉及现场运维与备件供应', ourSignSubject: '国网江苏省电力有限公司', partnerSignSubject: '中城工联上海', invoiceContent: '*技术服务*技术服务费', invoiceTaxRate: '6%', taxMgmtFeeStandard: '开票金额1%', settleMode: '按月结算', needAdvance: '是', advanceRemark: '垫资不超过30万元' },
  { unsignedReason: '框架合同外新增临时范围，暂无标准合同文本', businessContent: '临时运维补充服务，含设备巡检与故障处理', ourSignSubject: '中石化华东分公司', partnerSignSubject: '中城工联佛山', invoiceContent: '*信息技术服务*运维服务费', invoiceTaxRate: '6%', taxMgmtFeeStandard: '开票金额1.5%', settleMode: '按季度结算', needAdvance: '否', advanceRemark: '' },
  { unsignedReason: '新业务方向探索，尚无标准合同模板', businessContent: '配网数据治理服务，含数据采集与建模', ourSignSubject: '南方电网广东电网有限责任公司', partnerSignSubject: '中城工联成都', invoiceContent: '*软件开发*软件开发费', invoiceTaxRate: '13%', taxMgmtFeeStandard: '开票金额1%', settleMode: '一次性结算', needAdvance: '否', advanceRemark: '' },
  { unsignedReason: '零星技术服务金额较小，客户要求快速起拟', businessContent: '风电场零星技术服务，含设备调试', ourSignSubject: '华能山东发电有限公司', partnerSignSubject: '中城工联武汉', invoiceContent: '*技术服务*技术服务费', invoiceTaxRate: '6%', taxMgmtFeeStandard: '开票金额2%', settleMode: '按次结算', needAdvance: '是', advanceRemark: '垫资约10万元' },
  { unsignedReason: '试点项目先行起拟，正式合同待商务谈判后补充', businessContent: '智能巡检试点服务，含无人机巡检与报告', ourSignSubject: '大唐国际发电股份有限公司', partnerSignSubject: '中城工联北京', invoiceContent: '*计算机网络设备*计算机', invoiceTaxRate: '13%', taxMgmtFeeStandard: '开票金额1%', settleMode: '分期结算', needAdvance: '否', advanceRemark: '' }
]
mockApprovals.forEach((record, index) => {
  Object.assign(record, seedSupplements[index] || {})
})

// 申请编号统一按全系统业务编号规则派生（WQ-年月-流水-校验位），时间取申请时间而非创建时间
stampBizCode(mockApprovals, 'blankDraft', { timeField: 'applyTime' })

let nextId = 6

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 无合同报备审批列表（按申请时间倒序） */
export function getBlankDraftApprovalListMock(params = {}) {
  const { code, applyItem, applicant, status, startTime, endTime, page = 1, pageSize = 20 } =
    params || {}
  let list = [...mockApprovals]
  if (code) list = list.filter((a) => matchBizCode(a.code, code))
  if (applyItem) list = list.filter((a) => a.applyItem.includes(applyItem))
  if (applicant) list = list.filter((a) => a.applicant.includes(applicant))
  if (status) list = list.filter((a) => a.status === status)
  // 申请时间范围过滤：含起止当日（止日补全天 23:59:59）
  if (startTime) list = list.filter((a) => a.applyTime >= startTime)
  if (endTime) list = list.filter((a) => a.applyTime <= endTime + ' 23:59:59')
  list.sort((a, b) => b.applyTime.localeCompare(a.applyTime))
  return paginate(list, page, pageSize)
}

/** 发起无合同报备审批申请 */
export function applyBlankDraftApprovalMock(data) {
  // 服务端侧必填校验，防止绕过前端表单创建空记录（垫资备注为选填，不校验）
  if (!data.applyContent?.trim()) throw new Error('申请内容不能为空')
  if (!data.applyItem?.trim()) throw new Error('申请事项不能为空')
  if (!data.expectedSignDate?.trim()) throw new Error('预计签约时间不能为空')
  if (!data.unsignedReason?.trim()) throw new Error('未签合同原因不能为空')
  if (!data.businessContent?.trim()) throw new Error('业务内容不能为空')
  if (!data.ourSignSubject?.trim()) throw new Error('我方签约主体不能为空')
  if (!data.partnerSignSubject?.trim()) throw new Error('贵司签约主体不能为空')
  if (!data.invoiceContent?.trim()) throw new Error('开票内容不能为空')
  if (!data.invoiceTaxRate?.trim()) throw new Error('开票税率不能为空')
  if (!data.taxMgmtFeeStandard?.trim()) throw new Error('税金及管理费标准不能为空')
  if (!data.settleMode?.trim()) throw new Error('合作的结算模式不能为空')
  if (!data.needAdvance?.trim()) throw new Error('是否垫资不能为空')
  if (!data.approver?.trim()) throw new Error('审批人不能为空')
  // 编号依赖 id 与申请时间，先取出再派生，保证与种子走同一套规则
  const id = nextId++
  const applyTime = new Date().toLocaleString('zh-CN')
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
    approver: data.approver || '',
    applicant: '超级管理员',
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
    summary: `发起无合同报备审批申请（${newRecord.code}）`
  })
  return newRecord
}

/** 审批操作：通过 / 驳回 */
export function handleBlankDraftApprovalMock(id, data) {
  const record = mockApprovals.find((a) => a.id === id)
  if (!record) throw new Error('审批记录不存在')
  if (record.status !== '审批中') throw new Error('该申请已审批完成，不能重复操作')
  record.status = data.result === '通过' ? '审批通过' : '已驳回'
  // 记录审批结果操作日志
  recordAudit({
    entityType: 'blankDraftApproval',
    entityId: record.id,
    entityName: record.applyContent,
    action: 'action',
    summary: `无合同报备审批${data.result}${data.comment ? `：${data.comment}` : ''}`
  })
  return { status: record.status }
}

/** 已通过的无合同报备审批（供无合同报备关联选择，按申请时间倒序） */
export function getApprovedBlankDraftListMock() {
  return mockApprovals
    .filter((a) => a.status === '审批通过')
    .sort((a, b) => b.applyTime.localeCompare(a.applyTime))
}

/** 校验某条无合同报备审批是否为「审批通过」状态（供提交合同审批时服务端侧校验） */
export function isBlankDraftApproved(id) {
  const record = mockApprovals.find((a) => a.id === Number(id))
  return !!record && record.status === '审批通过'
}

/**
 * 按 id 取申请编号（供操作日志等文案引用，避免在文案里拼裸数字主键）
 * 记录不存在时返回空串，由调用方决定降级文案
 */
export function getBlankDraftCode(id) {
  return mockApprovals.find((a) => a.id === Number(id))?.code || ''
}
