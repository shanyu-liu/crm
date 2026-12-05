// @ts-nocheck
/**
 * 岗位管理 Mock 数据
 * 字段与岗位管理页面一致：name/description/orderNum/createTime
 * 列表返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'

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
    description: `${name}岗位职责`,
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
    createTime: nowDateTime(),
    updateTime: nowDateTime()
  }
  mockPositions.push(newPosition)
  // 记录新增操作日志
  recordAudit({
    entityType: 'position',
    entityId: newPosition.id,
    entityName: newPosition.name,
    action: 'create',
    summary: `新增岗位「${newPosition.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newPosition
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
    updateTime: nowDateTime()
  }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('position', id, mockPositions[index].name, before, data)
  return true
}

/** 删除岗位 */
/**
 * 注册「岗位被多少用户引用」查询：organization.ts 已 import 本模块，反向 import 会成环，
 * 故由对方注册（存储挂在函数声明自身，声明提升，注册时机安全）
 * @param {(positionId:number)=>number} fn
 */
export function registerPositionUsageCounter(fn) {
  registerPositionUsageCounter.fn = fn
}

export function deletePositionMock(id) {
  const index = mockPositions.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('岗位不存在')
  // 岗位仍挂着用户时禁止删除：否则用户列表一直显示已删岗位
  const count = Number(registerPositionUsageCounter.fn?.(id)) || 0
  if (count > 0) {
    throw new Error(
      `岗位「${mockPositions[index].name}」下有 ${count} 个用户，请先调整用户岗位再删除`
    )
  }
  const removed = mockPositions[index]
  mockPositions.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'position',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除岗位「${removed.name}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 操作日志基线登记 ====================
// 岗位是系统初始化预置数据，无创建人字段，落「超级管理员」与其余组织类数据一致
registerAuditBaseline('position', {
  records: () => mockPositions,
  id: (p) => p.id,
  name: (p) => p.name,
  time: (p) => p.createTime,
  fallbackOperator: '超级管理员'
})
