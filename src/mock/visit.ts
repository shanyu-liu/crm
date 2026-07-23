// @ts-nocheck
/**
 * 客户拜访 Mock 数据
 * 字段与页面消费保持一致：
 * - id/visitDate/applicant/applicantDept/customerId/customerName/parentCustomer
 *   /subCustomers/customerGrade/keyContact/contactDept/jobLevel/visitMethod
 *   /communication/attachments/todoList/createTime/updateTime
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册拜访实体的审计字段中文名（数组类字段 attachments/todoList 不纳入字段级差异）
registerEntityFields('visit', {
  visitDate: '拜访日期',
  applicant: '拜访人',
  applicantDept: '拜访人部门',
  customerName: '拜访客户',
  parentCustomer: '上级客户',
  subCustomers: '下级客户',
  customerGrade: '客户等级',
  keyContact: '关键联系人',
  contactDept: '联系人部门',
  jobLevel: '职级',
  visitMethod: '拜访方式',
  communication: '沟通内容'
})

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

let nextVisitId = 8

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

/** 获取客户拜访列表（分页 + 过滤） */
export function getVisitListMock(params = {}) {
  const {
    customerName,
    applicant,
    visitMethod,
    startDate,
    endDate,
    page = 1,
    pageSize = 20
  } = params || {}
  let list = [...mockVisits]
  if (customerName) list = list.filter((v) => v.customerName.includes(customerName))
  if (applicant) list = list.filter((v) => v.applicant.includes(applicant))
  if (visitMethod) list = list.filter((v) => v.visitMethod === visitMethod)
  if (startDate) list = list.filter((v) => v.visitDate >= startDate)
  if (endDate) list = list.filter((v) => v.visitDate <= endDate)
  return paginate(list, page, pageSize)
}

/** 新增客户拜访 */
export function addVisitMock(data) {
  const newVisit = {
    id: nextVisitId++,
    visitDate: data.visitDate || '',
    applicant: data.applicant || '',
    applicantDept: data.applicantDept || '',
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
    todoList: Array.isArray(data.todoList) ? data.todoList : [],
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  mockVisits.unshift(newVisit)
  // 记录新增操作日志
  recordAudit({
    entityType: 'visit',
    entityId: newVisit.id,
    entityName: newVisit.customerName,
    action: 'create',
    summary: `新增拜访记录「${newVisit.customerName}」`
  })
  return newVisit
}

/** 更新客户拜访 */
export function updateVisitMock(id, data) {
  const index = mockVisits.findIndex((v) => v.id === id)
  if (index === -1) throw new Error('拜访记录不存在')
  // 变更前快照，用于计算字段级差异
  const before = { ...mockVisits[index] }
  mockVisits[index] = {
    ...mockVisits[index],
    ...data,
    attachments: Array.isArray(data.attachments) ? data.attachments : mockVisits[index].attachments,
    todoList: Array.isArray(data.todoList) ? data.todoList : mockVisits[index].todoList,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('visit', id, mockVisits[index].customerName, before, data)
  return true
}

/** 删除客户拜访 */
export function deleteVisitMock(id) {
  const index = mockVisits.findIndex((v) => v.id === id)
  if (index === -1) throw new Error('拜访记录不存在')
  const removed = mockVisits[index]
  mockVisits.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'visit',
    entityId: id,
    entityName: removed.customerName,
    action: 'delete',
    summary: `删除拜访记录「${removed.customerName}」`
  })
  return true
}

/** 按客户 ID 获取拜访记录（供客户详情聚合使用） */
export function getVisitsByCustomerMock(customerId) {
  return mockVisits.filter((v) => v.customerId === customerId)
}
