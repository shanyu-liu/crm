// @ts-nocheck
/**
 * 数据字典 - 字典项 / 枚举映射：数组组装 + 审计字段注册 + 演示数据 + CRUD
 * 从 dictionary.ts 拆出。纯数据在 ./items/core、./items/extra、./mappings。
 * 对外导出名与签名保持与原 dictionary.ts 完全一致（mock/index.ts 消费不变）。
 */
import { recordAudit, recordUpdate } from '../auditLog'
import { registerEntityFields } from '../auditFieldLabels'
import { coreItems } from './items/core'
import { extraItems } from './items/extra'
import { mappingsData } from './mappings'

// 按原文件顺序组装：演示 push 依赖前若干条真实数据作模板，顺序不可变
export const mockDictItems = [...coreItems, ...extraItems]
export const mockDictMappings = [...mappingsData]


// 注册字典项实体的审计字段中文名
registerEntityFields(
  'dictItem',
  {
    dictCode: '所属字典',
    itemCode: '字典项编码',
    itemName: '字典项名称',
    orderNum: '排序号',
    parentItemId: '上级字典项',
    status: '状态'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// 注册枚举映射实体的审计字段中文名
registerEntityFields(
  'dictMapping',
  {
    mappingName: '映射名称',
    parentDictCode: '上级字典',
    childDictCode: '下级字典',
    status: '状态'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// ==================== 演示数据（依赖真实数据作模板，保持在组装之后）====================
mockDictItems.push(
  ...Array.from({ length: 9 }, (_, index) => ({
    ...mockDictItems[index],
    id: index + 400,
    dictCode: ['opportunity_priority', 'contract_risk_level', 'legacy_delivery_mode'][
      Math.floor(index / 3)
    ],
    itemCode: `demo_item_${index + 1}`,
    itemName: ['高', '中', '低', '高风险', '中风险', '低风险', '驻场', '远程', '混合'][index],
    orderNum: (index % 3) + 1,
    parentItemId: null,
    status: index >= 6 ? 0 : 1,
    referenced: index % 2,
    createTime: '2026-07-01 09:10:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

mockDictMappings.push(
  ...Array.from({ length: 4 }, (_, index) => ({
    ...mockDictMappings[index],
    id: index + 400,
    mappingName: `业务枚举联动演示${index + 1}`,
    status: index === 3 ? 0 : 1,
    createTime: '2026-07-01 10:00:00',
    updateTime: '2026-07-10 09:00:00'
  }))
)

let nextItemId = 409
let nextMappingId = 404

const now = () => new Date().toLocaleString('zh-CN')

// ==================== 字典项 Mock 函数 ====================

/** 获取指定字典下的字典项列表（按排序号升序，附解析后的上级字典项名称） */
export function getDictItemListMock(params = {}) {
  const { dictCode } = params || {}
  if (!dictCode) return { list: [] }
  const list = mockDictItems
    .filter((it) => it.dictCode === dictCode)
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    .map((it) => {
      // 上级字典项可能指向其他字典（如客户小类→客户大类），需全局解析名称
      const parent = it.parentItemId ? mockDictItems.find((p) => p.id === it.parentItemId) : null
      return { ...it, parentItemName: parent ? parent.itemName : '' }
    })
  return { list }
}

/** 新增字典项（字典项编码在所属字典内唯一） */
export function addDictItemMock(data) {
  if (mockDictItems.some((it) => it.dictCode === data.dictCode && it.itemCode === data.itemCode)) {
    throw new Error('该字典项编码在当前字典下已存在，请检查')
  }
  const item = {
    id: nextItemId++,
    dictCode: data.dictCode || '',
    itemCode: data.itemCode || '',
    itemName: data.itemName || '',
    orderNum: data.orderNum ?? 0,
    parentItemId: data.parentItemId ?? null,
    status: data.status ?? 1,
    referenced: 0,
    createTime: now(),
    updateTime: now()
  }
  mockDictItems.push(item)
  // 记录新增操作日志
  recordAudit({
    entityType: 'dictItem',
    entityId: item.id,
    entityName: item.itemName,
    action: 'create',
    summary: `新增字典项「${item.itemName}」`
  })
  return item
}

/** 更新字典项（编码在字典内唯一校验，排除自身） */
export function updateDictItemMock(id, data) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  const current = mockDictItems[index]
  if (
    data.itemCode &&
    mockDictItems.some(
      (it) => it.id !== id && it.dictCode === current.dictCode && it.itemCode === data.itemCode
    )
  ) {
    throw new Error('该字典项编码在当前字典下已存在，请检查')
  }
  // 变更前快照，用于计算字段级差异
  const before = { ...current }
  mockDictItems[index] = { ...current, ...data, updateTime: now() }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('dictItem', id, mockDictItems[index].itemName, before, data)
  return mockDictItems[index]
}

/** 切换字典项状态（启用/停用） */
export function updateDictItemStatusMock(id, status) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  mockDictItems[index].status = status
  mockDictItems[index].updateTime = now()
  // 记录状态变更操作日志
  recordAudit({
    entityType: 'dictItem',
    entityId: id,
    entityName: mockDictItems[index].itemName,
    action: 'status',
    summary: `${status === 1 ? '启用' : '停用'}字典项「${mockDictItems[index].itemName}」`
  })
  return true
}

/** 删除字典项（已被业务引用的不可删除，仅可停用） */
export function deleteDictItemMock(id) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  if (mockDictItems[index].referenced === 1) {
    throw new Error('该字典项已被业务数据引用，仅可停用')
  }
  const removed = mockDictItems[index]
  mockDictItems.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictItem',
    entityId: id,
    entityName: removed.itemName,
    action: 'delete',
    summary: `删除字典项「${removed.itemName}」`
  })
  return true
}

// ==================== 枚举映射 Mock 函数 ====================

/** 获取枚举映射列表（可按名称筛选，或按 dictCode 查该字典参与的映射） */
export function getDictMappingListMock(params = {}) {
  const { mappingName, dictCode } = params || {}
  let list = [...mockDictMappings]
  if (mappingName) list = list.filter((m) => m.mappingName.includes(mappingName))
  // dictCode 命中上级或下级字典即视为该字典参与的映射
  if (dictCode)
    list = list.filter((m) => m.parentDictCode === dictCode || m.childDictCode === dictCode)
  return { list }
}

/** 新增枚举映射 */
export function addDictMappingMock(data) {
  const item = {
    id: nextMappingId++,
    mappingName: data.mappingName || '',
    parentDictCode: data.parentDictCode || '',
    childDictCode: data.childDictCode || '',
    status: data.status ?? 1,
    mappingItems: Array.isArray(data.mappingItems) ? data.mappingItems : [],
    createTime: now(),
    updateTime: now()
  }
  mockDictMappings.push(item)
  // 记录新增操作日志
  recordAudit({
    entityType: 'dictMapping',
    entityId: item.id,
    entityName: item.mappingName,
    action: 'create',
    summary: `新增枚举映射「${item.mappingName}」`
  })
  return item
}

/** 更新枚举映射 */
export function updateDictMappingMock(id, data) {
  const index = mockDictMappings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('枚举映射不存在')
  // 变更前快照，用于计算字段级差异
  const before = { ...mockDictMappings[index] }
  mockDictMappings[index] = { ...mockDictMappings[index], ...data, updateTime: now() }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('dictMapping', id, mockDictMappings[index].mappingName, before, data)
  return mockDictMappings[index]
}

/** 删除枚举映射 */
export function deleteDictMappingMock(id) {
  const index = mockDictMappings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('枚举映射不存在')
  const removed = mockDictMappings[index]
  mockDictMappings.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictMapping',
    entityId: id,
    entityName: removed.mappingName,
    action: 'delete',
    summary: `删除枚举映射「${removed.mappingName}」`
  })
  return true
}
