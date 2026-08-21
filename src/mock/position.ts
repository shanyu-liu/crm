// @ts-nocheck
/**
 * 岗位管理 Mock 数据
 * 字段与岗位管理页面一致：name/description/orderNum/createTime
 * 列表返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册岗位审计字段中文名与状态枚举
registerEntityFields(
  'position',
  { name: '岗位名称', description: '岗位描述', orderNum: '排序', status: '状态' },
  { enumMaps: { status: { 0: '禁用', 1: '启用' } } }
)

// ==================== 岗位数据 ====================
export const mockPositions = [
  {
    id: 1,
    name: '总经理',
    description: '负责公司整体经营管理',
    orderNum: 1,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 2,
    name: '分公司经理',
    description: '负责分公司日常运营管理',
    orderNum: 2,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 3,
    name: '部门经理',
    description: '负责本部门业务与团队管理',
    orderNum: 3,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 4,
    name: '员工',
    description: '执行具体业务工作',
    orderNum: 4,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 5,
    name: '区/片公司经理',
    description: '负责区/片公司业务与团队管理',
    orderNum: 5,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 6,
    name: '库站站长',
    description: '负责库站现场运营管理',
    orderNum: 6,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 7,
    name: '销售主管',
    description: '负责区域销售业务与客户拓展',
    orderNum: 7,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 8,
    name: '销售专员',
    description: '执行客户跟进与订单落地',
    orderNum: 8,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 9,
    name: '技术工程师',
    description: '负责技术方案与现场技术支持',
    orderNum: 9,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 10,
    name: '财务专员',
    description: '负责账务处理与费用核算',
    orderNum: 10,
    status: 1,
    createTime: '2024-01-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 11,
    name: '实习生',
    description: '协助日常事务，暂不参与核心业务',
    orderNum: 11,
    status: 0,
    createTime: '2024-08-01 10:00:00',
    updateTime: '2025-03-01 09:00:00'
  },
  {
    id: 12,
    name: '外包顾问',
    description: '外部合作顾问岗位（已停用）',
    orderNum: 12,
    status: 0,
    createTime: '2024-08-01 10:00:00',
    updateTime: '2025-05-01 09:00:00'
  }
]

mockPositions.push(
  ...['区域市场主管', '合同审核专员', '投标资料专员', '经营分析师'].map((name, index) => ({
    ...mockPositions[index],
    id: index + 20,
    name,
    description: `${name}固定演示岗位`,
    orderNum: index + 20,
    status: index % 2,
    createTime: '2026-07-01 09:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

let nextPositionId = 24

// ==================== 岗位 Mock 函数 ====================

/** 获取岗位列表（分页） */
export function getPositionListMock(params = {}) {
  const { keyword, status, startTime, endTime, page = 1, pageSize = 100 } = params || {}
  let filtered = [...mockPositions]
  if (keyword) {
    filtered = filtered.filter((p) => p.name.includes(keyword))
  }
  if (status !== undefined && status !== null && status !== '') {
    const statusValue = typeof status === 'string' ? parseInt(status) : status
    filtered = filtered.filter((p) => p.status === statusValue)
  }
  if (startTime) {
    filtered = filtered.filter((p) => p.createTime >= startTime)
  }
  if (endTime) {
    const end = endTime + ' 23:59:59'
    filtered = filtered.filter((p) => p.createTime <= end)
  }
  const start = (page - 1) * pageSize
  const list = filtered.slice(start, start + Number(pageSize))
  return {
    list,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: filtered.length }
  }
}

/** 新增岗位 */
export function addPositionMock(data) {
  const newPosition = {
    id: nextPositionId++,
    name: data.name || '',
    description: data.description || '',
    orderNum: data.orderNum || 1,
    status: data.status ?? 1,
    createTime: new Date().toLocaleString('zh-CN'),
    updateTime: new Date().toLocaleString('zh-CN')
  }
  mockPositions.push(newPosition)
  // 记录新增操作日志
  recordAudit({
    entityType: 'position',
    entityId: newPosition.id,
    entityName: newPosition.name,
    action: 'create',
    summary: `新增岗位「${newPosition.name}」`
  })
  return newPosition
}

/** 更新岗位 */
export function updatePositionMock(id, data) {
  const index = mockPositions.findIndex((p) => p.id === id)
  if (index === -1) return false
  const before = { ...mockPositions[index] }
  mockPositions[index] = {
    ...mockPositions[index],
    ...data,
    updateTime: new Date().toLocaleString('zh-CN')
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('position', id, mockPositions[index].name, before, data)
  return true
}

/** 删除岗位 */
export function deletePositionMock(id) {
  const index = mockPositions.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('岗位不存在')
  const removed = mockPositions[index]
  mockPositions.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'position',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除岗位「${removed.name}」`
  })
  return true
}
