// @ts-nocheck
/**
 * 无合同报备审批 Mock 数据（收入合同管理 - 无合同报备前置准入审批）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 * - 审批流转节点由外部流程平台配置，此处仅维护状态：审批中/审批通过/已驳回
 */

import { recordAudit } from './auditLog'

// 无合同报备审批记录（模块顶层持久化）
const mockApprovals = [
  {
    id: 1,
    code: 'BDA2026001',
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
    code: 'BDA2026002',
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
    code: 'BDA2026003',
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
    code: 'BDA2026004',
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
    code: 'BDA2026005',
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

let nextId = 6
let nextCodeSeq = 6

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 无合同报备审批列表（按申请时间倒序） */
export function getBlankDraftApprovalListMock(params = {}) {
  const { applyItem, applicant, status, page = 1, pageSize = 20 } = params || {}
  let list = [...mockApprovals]
  if (applyItem) list = list.filter((a) => a.applyItem.includes(applyItem))
  if (applicant) list = list.filter((a) => a.applicant.includes(applicant))
  if (status) list = list.filter((a) => a.status === status)
  list.sort((a, b) => b.applyTime.localeCompare(a.applyTime))
  return paginate(list, page, pageSize)
}

/** 发起无合同报备审批申请 */
export function applyBlankDraftApprovalMock(data) {
  // 服务端侧必填校验，防止绕过前端表单创建空记录
  if (!data.applyContent?.trim()) throw new Error('申请内容不能为空')
  if (!data.applyItem?.trim()) throw new Error('申请事项不能为空')
  if (!data.expectedSignDate?.trim()) throw new Error('合同预计签订时间不能为空')
  if (!data.approver?.trim()) throw new Error('审批人不能为空')
  const code = `BDA2026${String(nextCodeSeq++).padStart(3, '0')}`
  const newRecord = {
    id: nextId++,
    code,
    applyContent: data.applyContent || '',
    applyItem: data.applyItem || '',
    detail: data.detail || '',
    expectedSignDate: data.expectedSignDate || '',
    images: Array.isArray(data.images) ? data.images : [],
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    approver: data.approver || '',
    applicant: '超级管理员',
    applyTime: new Date().toLocaleString('zh-CN'),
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
