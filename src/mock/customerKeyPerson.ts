// @ts-nocheck
/**
 * 客户关键人信息 Mock 数据
 * - 关键人与客户是一对多关系，按 customerId 归集
 * - 字段：id/customerId/name/category/department/title/phone/attitude
 *   /personality/hobby/birthday/creatorName/creatorDept/status/createTime/updateTime
 * - status：1 启用 / 0 停用
 * - 列表接口按 customerId 过滤后直接返回数组（子列表数据量小，不分页）
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
import { nextBizCode } from './bizCode'
import { mockContracts } from './contract'

// 注册关键人审计字段中文名与状态枚举
registerEntityFields(
  'customerKeyPerson',
  {
    name: '姓名',
    category: '所属类别',
    department: '所在部门',
    title: '职务层级',
    phone: '联系电话',
    attitude: '对我方态度',
    personality: '性格类型',
    hobby: '个人爱好',
    birthday: '生日',
    status: '状态'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// ==================== 关键人数据 ====================
const mockKeyPersons = [
  {
    id: 1,
    customerId: 1,
    name: '张伟',
    category: '国企',
    department: '采购中心',
    title: '高层',
    phone: '13800138001',
    attitude: '支持',
    personality: '沉稳务实',
    hobby: '高尔夫、书法',
    birthday: '1972-05-18',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 1,
    createTime: '2025-03-01 10:10:00',
    updateTime: '2025-03-01 10:10:00'
  },
  {
    id: 2,
    customerId: 1,
    name: '李强',
    category: '国企',
    department: '信息化部',
    title: '中层',
    phone: '13800138002',
    attitude: '支持',
    personality: '开朗健谈',
    hobby: '足球',
    birthday: '1985-09-02',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 1,
    createTime: '2025-03-02 09:30:00',
    updateTime: '2025-03-02 09:30:00'
  },
  {
    id: 3,
    customerId: 3,
    name: '王芳',
    category: '国企',
    department: '规划发展部',
    title: '高层',
    phone: '13800138003',
    attitude: '不支持',
    personality: '严谨谨慎',
    hobby: '阅读',
    birthday: '1978-11-25',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 1,
    createTime: '2025-04-10 14:20:00',
    updateTime: '2025-04-10 14:20:00'
  },
  {
    id: 4,
    customerId: 6,
    name: '孙建国',
    category: '国企',
    department: '生产运营部',
    title: '中层',
    phone: '13800138006',
    attitude: '支持',
    personality: '雷厉风行',
    hobby: '钓鱼',
    birthday: '1980-03-14',
    creatorName: '超级管理员',
    creatorDept: '信息技术部',
    status: 0,
    createTime: '2025-02-12 10:40:00',
    updateTime: '2025-05-20 11:00:00'
  }
]

let nextKeyPersonId = 5

// ==================== 关键人关联交付项目数据 ====================
// 按 keyPersonId 归集，一个关键人可关联多个交付项目
// deliveryCategory：支撑型/自营型 / 紧密型（与合同交付类别一致）
// status：进行中 / 已完成 / 已暂停
// progress：项目进度百分比 0-100；amount：合同金额（万元）
const mockKeyPersonProjects = [
  {
    id: 1,
    keyPersonId: 1,
    name: '智慧管网数字化平台建设一期',
    contractName: '中石化华东智慧管网数字化服务框架合同',
    contractCode: 'CT2026001',
    deliveryCategory: '支撑型/自营型',
    amount: 850,
    managerName: '陈志远',
    status: '进行中',
    startDate: '2026-07-01',
    endDate: '2027-06-30',
    progress: 45,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-01 09:00:00'
  },
  {
    id: 2,
    keyPersonId: 1,
    name: '管网运维支撑服务项目',
    contractName: '中石化华东智慧管网数字化服务框架合同',
    contractCode: 'CT2026001',
    deliveryCategory: '支撑型/自营型',
    amount: 320,
    managerName: '林晓峰',
    status: '进行中',
    startDate: '2026-08-01',
    endDate: '2027-07-31',
    progress: 30,
    createTime: '2026-08-01 09:00:00',
    updateTime: '2026-08-01 09:00:00'
  },
  {
    id: 3,
    keyPersonId: 1,
    name: '数据中台迁移专项',
    contractName: '中石化华东数据治理补充协议',
    contractCode: 'CT2025088',
    deliveryCategory: '紧密型',
    amount: 180,
    managerName: '陈志远',
    status: '已完成',
    startDate: '2025-09-01',
    endDate: '2026-03-31',
    progress: 100,
    createTime: '2025-09-01 09:00:00',
    updateTime: '2026-03-31 18:00:00'
  },
  {
    id: 4,
    keyPersonId: 2,
    name: '营销系统升级实施项目',
    contractName: '国网江苏电力营销系统升级订单合同',
    contractCode: 'CT2026002',
    deliveryCategory: '紧密型',
    amount: 620,
    managerName: '赵敏',
    status: '进行中',
    startDate: '2026-07-01',
    endDate: '2027-03-31',
    progress: 60,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-01 09:00:00'
  },
  {
    id: 5,
    keyPersonId: 3,
    name: '规划信息化咨询服务',
    contractName: '国网江苏规划发展咨询合同',
    contractCode: 'CT2025120',
    deliveryCategory: '支撑型/自营型',
    amount: 95,
    managerName: '王海涛',
    status: '已暂停',
    startDate: '2026-02-01',
    endDate: '2026-11-30',
    progress: 20,
    createTime: '2026-02-01 09:00:00',
    updateTime: '2026-02-01 09:00:00'
  }
]

// 合同编号快照回源：交付项目自存一份合同编号，按合同名从合同主表取当前编号，
// 主表没有的历史合同（补充协议/早期咨询）沿用旧编号尾部流水号派生标准编号，避免新旧两种格式并存
mockKeyPersonProjects.forEach((project) => {
  const contract = mockContracts.find((c) => c.name === project.contractName)
  if (contract) {
    project.contractCode = contract.code
    return
  }
  const legacySeq = Number(String(project.contractCode).replace(/\D/g, '').slice(-3)) || project.id
  project.contractCode = nextBizCode('contract', legacySeq, project.createTime)
})

/** 统计指定关键人关联的交付项目数量 */
function countProjectsByPerson(keyPersonId) {
  return mockKeyPersonProjects.filter((p) => p.keyPersonId === Number(keyPersonId)).length
}

// ==================== 关键人 Mock 函数 ====================

/** 获取指定客户的关键人列表（按 customerId 过滤，支持姓名/状态筛选，附带交付项目数量） */
export function getKeyPersonListMock(params = {}) {
  const { customerId, name, status } = params || {}
  let filtered = mockKeyPersons.filter((p) => p.customerId === Number(customerId))
  if (name) filtered = filtered.filter((p) => p.name.includes(name))
  if (status !== undefined && status !== '') {
    filtered = filtered.filter((p) => p.status === Number(status))
  }
  // 每条关键人实时统计关联交付项目数量，避免维护冗余字段导致数据不一致
  return filtered.map((p) => ({
    ...p,
    deliveryProjectCount: countProjectsByPerson(p.id)
  }))
}

/** 获取指定关键人关联的交付项目明细与汇总（数据量小，直接返回全量并附汇总） */
export function getKeyPersonDeliveryProjectsMock(keyPersonId) {
  const list = mockKeyPersonProjects.filter((p) => p.keyPersonId === Number(keyPersonId))
  const summary = {
    total: list.length,
    totalAmount: list.reduce((sum, p) => sum + (p.amount || 0), 0),
    inProgress: list.filter((p) => p.status === '进行中').length,
    completed: list.filter((p) => p.status === '已完成').length
  }
  return { list, summary }
}

/** 新增客户关键人 */
export function addKeyPersonMock(data) {
  const now = new Date().toLocaleString('zh-CN')
  const newPerson = {
    id: nextKeyPersonId++,
    customerId: Number(data.customerId),
    name: data.name || '',
    category: data.category || '',
    department: data.department || '',
    title: data.title || '',
    phone: data.phone || '',
    attitude: data.attitude || '',
    personality: data.personality || '',
    hobby: data.hobby || '',
    birthday: data.birthday || '',
    creatorName: data.creatorName || '超级管理员',
    creatorDept: data.creatorDept || '信息技术部',
    status: data.status ?? 1,
    createTime: now,
    updateTime: now
  }
  mockKeyPersons.push(newPerson)
  // 记录新增操作日志
  recordAudit({
    entityType: 'customerKeyPerson',
    entityId: newPerson.id,
    entityName: newPerson.name,
    action: 'create',
    summary: `新增关键人「${newPerson.name}」`
  })
  return newPerson
}

/** 变更客户关键人 */
export function updateKeyPersonMock(id, data) {
  const index = mockKeyPersons.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('关键人不存在')
  const current = mockKeyPersons[index]
  // 变更前快照，供字段差异比对
  const before = { ...current }
  mockKeyPersons[index] = {
    ...current,
    ...data,
    // 归属客户、录入人、录入部门不允许通过变更修改
    customerId: current.customerId,
    creatorName: current.creatorName,
    creatorDept: current.creatorDept,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // 记录变更操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('customerKeyPerson', id, mockKeyPersons[index].name, before, data)
  return true
}

/** 删除客户关键人 */
export function deleteKeyPersonMock(id) {
  const index = mockKeyPersons.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('关键人不存在')
  const removed = mockKeyPersons[index]
  mockKeyPersons.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'customerKeyPerson',
    entityId: removed.id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除关键人「${removed.name}」`
  })
  return true
}
