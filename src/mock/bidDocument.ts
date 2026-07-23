// @ts-nocheck
/**
 * 标书制作管理 + 标书审核管理 Mock 数据
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册标书制作审计字段中文名
registerEntityFields('bidDocMaking', {
  biddingName: '关联招投标项目',
  docName: '标书名称',
  version: '版本号',
  owner: '制作负责人',
  makingStatus: '制作状态',
  reviewStatus: '审核状态',
  formatCheckStatus: '格式校验',
  requiredCheckStatus: '必填项校验',
  planDate: '计划完成',
  actualDate: '实际完成',
  remark: '备注'
})

// 注册标书审核审计字段中文名
registerEntityFields('bidDocReview', {
  biddingName: '关联招投标项目',
  reviewVersion: '审核版本',
  reviewType: '审核类型',
  reviewStatus: '审核状态',
  applicant: '申请人',
  finalReviewer: '最终审核人',
  reReviewCount: '重审次数',
  planDate: '计划完成',
  reviewSummary: '审核意见',
  rejectReason: '驳回原因',
  remark: '备注'
})

// 标书制作记录种子（biddingId 对应招投标项目）
const mockMakings = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    docName: '国网江苏智能巡检投标文件',
    version: 2,
    sections: [
      { name: '商务标', owner: '张伟', status: '已完成' },
      { name: '技术标', owner: '李娜', status: '已完成' },
      { name: '资信标', owner: '王强', status: '编写中' }
    ],
    collaborators: ['张伟', '李娜', '王强'],
    startDate: '2026-06-25',
    planDate: '2026-07-05',
    actualDate: '2026-07-04',
    fileName: '智能巡检投标文件V2.pdf',
    attachments: [
      { name: '智能巡检投标文件V2.pdf', size: 4096 },
      { name: '资质证书扫描件.zip', size: 8192 }
    ],
    reviewStatus: '已通过',
    formatCheckStatus: '通过',
    formatIssues: '',
    requiredCheckStatus: '通过',
    missingList: '',
    makingStatus: '已完成',
    owner: '张伟',
    remark: '按招标文件目录组织章节',
    createTime: '2026-06-25 09:00:00',
    updateTime: '2026-07-04 18:00:00'
  },
  {
    id: 2,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    docName: '苏州园区智慧安防投标文件',
    version: 1,
    sections: [
      { name: '商务标', owner: '李娜', status: '编写中' },
      { name: '技术标', owner: '张伟', status: '未开始' }
    ],
    collaborators: ['李娜', '张伟'],
    startDate: '2026-07-02',
    planDate: '2026-07-12',
    actualDate: null,
    fileName: '',
    attachments: [{ name: '智慧安防投标文件初稿.docx', size: 2048 }],
    reviewStatus: '待审核',
    formatCheckStatus: '未校验',
    formatIssues: '',
    requiredCheckStatus: '未校验',
    missingList: '资质证书扫描件待补充',
    makingStatus: '制作中',
    owner: '李娜',
    remark: '',
    createTime: '2026-07-02 10:00:00',
    updateTime: '2026-07-08 15:00:00'
  }
]

// 标书审核记录种子
const mockDocReviews = [
  {
    id: 1,
    biddingId: 1,
    biddingName: '国网江苏电力智能巡检系统采购',
    makingId: 1,
    reviewVersion: 2,
    reviewFlow: [
      { node: '部门初审', reviewer: '刘敏', status: '通过' },
      { node: '合规复审', reviewer: '陈静', status: '通过' },
      { node: '总经理终审', reviewer: '赵磊', status: '通过' }
    ],
    reviewType: '内部审核',
    submitTime: '2026-07-04 09:00:00',
    planDate: '2026-07-05',
    actualDate: '2026-07-05',
    reviewStatus: '已通过',
    reviewSummary: '标书内容完整，商务与技术响应齐全，同意提交。',
    attachments: [{ name: '标书审核意见书V2.pdf', size: 1024 }],
    issues: [
      { content: '技术偏离表需统一格式', level: '一般', owner: '李娜', status: '已整改' }
    ],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '张伟',
    finalReviewer: '赵磊',
    remark: '',
    createTime: '2026-07-04 09:00:00',
    updateTime: '2026-07-05 17:00:00'
  },
  {
    id: 2,
    biddingId: 3,
    biddingName: '苏州园区智慧安防项目',
    makingId: 2,
    reviewVersion: 1,
    reviewFlow: [{ node: '部门初审', reviewer: '刘敏', status: '待审核' }],
    reviewType: '内部审核',
    submitTime: null,
    planDate: '2026-07-13',
    actualDate: null,
    reviewStatus: '待审核',
    reviewSummary: '',
    attachments: [],
    issues: [],
    rejectReason: '',
    reReviewCount: 0,
    applicant: '李娜',
    finalReviewer: '',
    remark: '待制作完成后提交审核',
    createTime: '2026-07-08 16:00:00',
    updateTime: '2026-07-08 16:00:00'
  }
]

let nextMakingId = 3
let nextDocReviewId = 3

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

// ==================== 标书制作 ====================
/** 标书制作列表 */
export function getMakingListMock(params = {}) {
  const { biddingId, page = 1, pageSize = 20 } = params || {}
  let list = [...mockMakings]
  if (biddingId) list = list.filter((m) => m.biddingId === Number(biddingId))
  return paginate(list, page, pageSize)
}

/** 新增标书制作 */
export function addMakingMock(data) {
  const now = new Date().toLocaleString('zh-CN')
  const newItem = {
    id: nextMakingId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    docName: data.docName || '',
    version: data.version ?? 1,
    sections: data.sections || [],
    collaborators: data.collaborators || [],
    startDate: data.startDate || null,
    planDate: data.planDate || null,
    actualDate: data.actualDate || null,
    fileName: data.fileName || '',
    attachments: data.attachments || [],
    reviewStatus: data.reviewStatus || '待审核',
    formatCheckStatus: data.formatCheckStatus || '未校验',
    formatIssues: data.formatIssues || '',
    requiredCheckStatus: data.requiredCheckStatus || '未校验',
    missingList: data.missingList || '',
    makingStatus: data.makingStatus || '待制作',
    owner: data.owner || '',
    remark: data.remark || '',
    createTime: now,
    updateTime: now
  }
  mockMakings.unshift(newItem)
  recordAudit({
    entityType: 'bidDocMaking',
    entityId: newItem.biddingId,
    entityName: newItem.docName || newItem.biddingName,
    action: 'create',
    summary: `新建标书制作「${newItem.docName}」`
  })
  return newItem
}

/** 更新标书制作 */
export function updateMakingMock(id, data) {
  const index = mockMakings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('标书制作记录不存在')
  const before = { ...mockMakings[index] }
  mockMakings[index] = {
    ...mockMakings[index],
    ...data,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  recordUpdate(
    'bidDocMaking',
    mockMakings[index].biddingId,
    mockMakings[index].docName || mockMakings[index].biddingName,
    before,
    data
  )
  return true
}

/** 删除标书制作 */
export function deleteMakingMock(id) {
  const index = mockMakings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('标书制作记录不存在')
  const removed = mockMakings[index]
  mockMakings.splice(index, 1)
  recordAudit({
    entityType: 'bidDocMaking',
    entityId: removed.biddingId,
    entityName: removed.docName || removed.biddingName,
    action: 'delete',
    summary: `删除标书制作「${removed.docName}」`
  })
  return true
}

// ==================== 标书审核 ====================
/** 标书审核列表 */
export function getDocReviewListMock(params = {}) {
  const { biddingId, page = 1, pageSize = 20 } = params || {}
  let list = [...mockDocReviews]
  if (biddingId) list = list.filter((r) => r.biddingId === Number(biddingId))
  return paginate(list, page, pageSize)
}

/** 新增标书审核 */
export function addDocReviewMock(data) {
  const now = new Date().toLocaleString('zh-CN')
  const newItem = {
    id: nextDocReviewId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    makingId: data.makingId ?? null,
    reviewVersion: data.reviewVersion ?? 1,
    reviewFlow: data.reviewFlow || [],
    reviewType: data.reviewType || '内部审核',
    submitTime: data.submitTime || null,
    planDate: data.planDate || null,
    actualDate: data.actualDate || null,
    reviewStatus: data.reviewStatus || '待审核',
    reviewSummary: data.reviewSummary || '',
    attachments: data.attachments || [],
    issues: data.issues || [],
    rejectReason: data.rejectReason || '',
    reReviewCount: data.reReviewCount ?? 0,
    applicant: data.applicant || '',
    finalReviewer: data.finalReviewer || '',
    remark: data.remark || '',
    createTime: now,
    updateTime: now
  }
  mockDocReviews.unshift(newItem)
  recordAudit({
    entityType: 'bidDocReview',
    entityId: newItem.biddingId,
    entityName: `${newItem.biddingName}-审核V${newItem.reviewVersion}`,
    action: 'create',
    summary: `新建标书审核（${newItem.reviewType}）`
  })
  return newItem
}

/** 更新标书审核（由已驳回改为再次提交时累加重审次数） */
export function updateDocReviewMock(id, data) {
  const index = mockDocReviews.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('标书审核记录不存在')
  const before = { ...mockDocReviews[index] }
  // 由已驳回重新提交审核时，重审次数 +1
  const reReview =
    before.reviewStatus === '已驳回' && data.reviewStatus && data.reviewStatus !== '已驳回'
  mockDocReviews[index] = {
    ...mockDocReviews[index],
    ...data,
    // 由已驳回重新提交时自动 +1，同时兼顾用户在表单里手动修正的值，取较大者
    reReviewCount: reReview
      ? Math.max((before.reReviewCount ?? 0) + 1, data.reReviewCount ?? 0)
      : (data.reReviewCount ?? before.reReviewCount ?? 0),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  recordUpdate(
    'bidDocReview',
    mockDocReviews[index].biddingId,
    `${mockDocReviews[index].biddingName}-审核V${mockDocReviews[index].reviewVersion}`,
    before,
    data
  )
  return true
}

/** 删除标书审核 */
export function deleteDocReviewMock(id) {
  const index = mockDocReviews.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('标书审核记录不存在')
  const removed = mockDocReviews[index]
  mockDocReviews.splice(index, 1)
  recordAudit({
    entityType: 'bidDocReview',
    entityId: removed.biddingId,
    entityName: `${removed.biddingName}-审核V${removed.reviewVersion}`,
    action: 'delete',
    summary: `删除标书审核（${removed.reviewType}）`
  })
  return true
}

