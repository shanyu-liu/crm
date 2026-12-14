// @ts-nocheck
/**
 * 数据字典 - 字典项 / 枚举映射：数组组装 + 审计字段注册 + 演示数据 + CRUD
 * 从 dictionary.ts 拆出。纯数据在 ./items/core。
 * 对外导出名与签名保持与原 dictionary.ts 完全一致（mock/index.ts 消费不变）。
 */
import { recordAudit, recordUpdate } from '../auditLog'
import { registerAuditBaseline } from '../auditBaseline'
import { registerEntityFields } from '../auditFieldLabels'
import { coreItems } from './items/core'
import { businessItems } from './items/business'
import { statusItems } from './items/status'
import { findEnumDict } from './enumDicts'
// 通用引用计数：只依赖 auditBaseline（零业务依赖），不引入循环依赖
import { countDictKeyUsage } from './itemUsage'
import { nowDateTime } from '@/utils/dataprocess/format'

// 字典项 = 证照类型（按字段自身 dictCode 挂载）+ 各业务模块迁入的枚举（按枚举字典 enumCode 挂载）
// 枚举映射原挂在已删的早期分类字典上，已清空；新映射按「字典键」（enumCode 或无枚举字典字段的 dictCode）配置
export const mockDictItems = [...coreItems, ...businessItems, ...statusItems]
export const mockDictMappings = []

/** 系统预置项：被代码逻辑或联动规则按值判断，不可删除、停用、改编码（名称与排序可改） */
function isPreset(item) {
  return Number(item?.preset) === 1
}

/** 字典键的值类型：枚举字典按其配置，无枚举字典的字段字典项一律字符串 */
export function valueTypeOfDictKey(dictKey) {
  return findEnumDict(dictKey)?.valueType === 'number' ? 'number' : 'string'
}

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
    // 编辑弹窗可增删改明细行，不登记则只改明细时整条日志不产生（中文名取 MappingConfigDialog 表单 label）
    mappingItems: '映射明细',
    status: '状态'
  },
  { enumMaps: { status: { 0: '停用', 1: '启用' } } }
)

// 新增 id 起点：沿用原写死值之后，避开已删演示数据曾占用的 400 段，防历史日志 entityId 撞号
let nextItemId = 409
let nextMappingId = 404

const now = () => nowDateTime()

// ==================== 字典项引用计数 ====================
// 「是否被引用」按业务数据实时计算，种子里的 referenced 不再生效。
// 业务模块在自身顶层注册计数器，本模块不 import 业务模块，避免循环依赖
const itemUsageCounters = new Map()
// 字典项删除后的清理回调（如证照提醒规则随字典项一并删除）
const itemDeleteHooks = []

/**
 * 注册某个字典的字典项引用计数器
 * @param dictCode 字典编码
 * @param counter 入参字典项，返回引用它的业务记录条数
 * @param unit 提示文案里的计量单位，如「条证照」
 */
export function registerDictItemUsageCounter(dictCode, counter, unit = '条业务数据') {
  itemUsageCounters.set(dictCode, { counter, unit })
}

/** 注册字典项删除后的清理回调，入参为被删除的字典项 */
export function registerDictItemDeleteHook(hook) {
  if (typeof hook === 'function') itemDeleteHooks.push(hook)
}

// 字段定义数据源：由 dictionary.ts 顶层注入（它 import 本文件，本文件不能反向 import）
let getDictDefinitions = () => []

/** 注入字段定义数据源，供通用引用计数按字段编排找到字段所在实体 */
export function bindDictDefinitionsSource(fn) {
  if (typeof fn === 'function') getDictDefinitions = fn
}

/**
 * 某字典键下各字典项的引用条数：注册了专用计数器的字典（如证照类型含下级类型）用计数器，
 * 其余字典按字段编排找到字段所在实体，读该实体的业务记录统计
 * @param dictKey 字典键
 * @param defs 参与统计的字段定义，缺省为全部定义
 * @returns 字典项 id → 引用条数
 */
function usageMapOf(dictKey, defs = getDictDefinitions()) {
  const items = mockDictItems.filter((it) => it.dictCode === dictKey)
  const entry = itemUsageCounters.get(dictKey)
  if (entry) return new Map(items.map((it) => [it.id, Number(entry.counter(it)) || 0]))
  return countDictKeyUsage(dictKey, defs, items)
}

/** 字典项被引用条数 */
function countItemUsage(item) {
  return usageMapOf(item.dictCode).get(item.id) || 0
}

/** 某字典下全部字典项被业务数据引用的总条数 */
export function countDictCodeUsage(dictCode) {
  return [...usageMapOf(dictCode).values()].reduce((sum, n) => sum + n, 0)
}

/**
 * 某条字段定义自身的业务数据用到其字典项的条数（供删除字段定义前判断「已有业务数据」）
 * 只统计这条定义所在位置的数据：同一枚举字典的其他字段有数据，不算本字段已有数据
 * @param def 字段定义
 */
export function countDefinitionUsage(def) {
  if (!def) return 0
  const dictKey = def.enumCode || def.dictCode
  const entry = itemUsageCounters.get(dictKey)
  // 专用计数器只按字典键计数，分不出是哪个字段用的，整体计入
  if (entry) return countDictCodeUsage(dictKey)
  return [...usageMapOf(dictKey, [def]).values()].reduce((sum, n) => sum + n, 0)
}

// ==================== 字典项 Mock 函数 ====================

/** 获取指定字典下的字典项列表（按排序号升序，附解析后的上级字典项名称与实时引用数） */
export function getDictItemListMock(params = {}) {
  const { dictCode } = params || {}
  if (!dictCode) return { list: [], valueType: 'string' }
  // 整个字典键统计一次，避免逐项重复扫业务记录
  const usage = usageMapOf(dictCode)
  const list = mockDictItems
    .filter((it) => it.dictCode === dictCode)
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    .map((it) => {
      // 上级字典项可能指向其他字典（如客户小类→客户大类），需全局解析名称
      const parent = it.parentItemId ? mockDictItems.find((p) => p.id === it.parentItemId) : null
      const referencedCount = usage.get(it.id) || 0
      return {
        ...it,
        parentItemName: parent ? parent.itemName : '',
        referencedCount,
        referenced: referencedCount > 0 ? 1 : 0,
        preset: isPreset(it) ? 1 : 0
      }
    })
  // valueType 供读取方把字符串编码转换为业务值（如客户状态 '1' → 1）
  return { list, valueType: valueTypeOfDictKey(dictCode) }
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
    // 预置项只由种子数据产生，界面新增一律为普通项
    preset: 0,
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
    summary: `新增字典项「${item.itemName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: item
  })
  return item
}

/** targetId 是否为 itemId 自身或其下级（沿 parentItemId 向上追溯，带环路守卫） */
function isSelfOrDescendant(itemId, targetId) {
  const seen = new Set()
  let cur = targetId
  while (cur != null && !seen.has(cur)) {
    if (cur === itemId) return true
    seen.add(cur)
    cur = mockDictItems.find((it) => it.id === cur)?.parentItemId ?? null
  }
  return false
}

/** 更新字典项（编码在字典内唯一校验，排除自身） */
export function updateDictItemMock(id, data) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  const current = mockDictItems[index]
  // 预置值被代码按值判断：改编码等于让这些判断失效，接口层同样拦截，防止绕过界面
  if (isPreset(current) && data.itemCode != null && data.itemCode !== current.itemCode) {
    throw new Error('系统预置项不可修改编码')
  }
  if (isPreset(current) && data.status != null && Number(data.status) !== 1) {
    throw new Error('系统预置项不可停用')
  }
  if (
    data.itemCode &&
    mockDictItems.some(
      (it) => it.id !== id && it.dictCode === current.dictCode && it.itemCode === data.itemCode
    )
  ) {
    throw new Error('该字典项编码在当前字典下已存在，请检查')
  }
  // 级联选择按上级字典项建树：上级不能是自己或自己的下级，否则成环后整枝从树里消失
  if (data.parentItemId != null && isSelfOrDescendant(id, Number(data.parentItemId))) {
    throw new Error('上级字典项不能是自身或其下级')
  }
  // 业务记录存的是编码：被引用后改编码会让这些记录找不到对应字典项，名称可随意改
  if (data.itemCode && data.itemCode !== current.itemCode && countItemUsage(current) > 0) {
    throw new Error('该字典项已被业务数据引用，不可修改编码')
  }
  // 变更前快照，用于计算字段级差异
  const before = { ...current }
  // preset 只读：不接受前端回传覆盖
  mockDictItems[index] = { ...current, ...data, preset: current.preset ?? 0, updateTime: now() }
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate('dictItem', id, mockDictItems[index].itemName, before, data)
  return mockDictItems[index]
}

/** 切换字典项状态（启用/停用） */
export function updateDictItemStatusMock(id, status) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  // 预置项停用后依赖它的界面分支（项目类型、新标/续标等）无法选中，等同功能失效
  if (isPreset(mockDictItems[index]) && Number(status) !== 1) {
    throw new Error('系统预置项不可停用')
  }
  const beforeStatus = mockDictItems[index].status
  mockDictItems[index].status = status
  mockDictItems[index].updateTime = now()
  // 记录状态变更操作日志（带状态前后值）
  recordAudit({
    entityType: 'dictItem',
    entityId: id,
    entityName: mockDictItems[index].itemName,
    action: 'status',
    summary: `${status === 1 ? '启用' : '停用'}字典项「${mockDictItems[index].itemName}」`,
    before: { status: beforeStatus },
    after: { status }
  })
  return true
}

/** 删除字典项（已被业务引用的不可删除，仅可停用） */
export function deleteDictItemMock(id) {
  const index = mockDictItems.findIndex((it) => it.id === id)
  if (index === -1) throw new Error('字典项不存在')
  if (isPreset(mockDictItems[index])) throw new Error('系统预置项不可删除')
  const usage = countItemUsage(mockDictItems[index])
  if (usage > 0) {
    const unit = itemUsageCounters.get(mockDictItems[index].dictCode)?.unit || '条业务数据'
    throw new Error(`该字典项已被 ${usage} ${unit}使用，仅可停用`)
  }
  const removed = mockDictItems[index]
  mockDictItems.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictItem',
    entityId: id,
    entityName: removed.itemName,
    action: 'delete',
    summary: `删除字典项「${removed.itemName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  // 清理回调放在日志之后：回调出错时删除已生效，至少日志不丢
  itemDeleteHooks.forEach((hook) => hook(removed))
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

/** 字典键是否存在：枚举字典，或按字段自身 dictCode 挂了字典项（如证照类型） */
function dictKeyExists(dictKey) {
  return !!findEnumDict(dictKey) || mockDictItems.some((it) => it.dictCode === dictKey)
}

/** 加入 parent→child 后是否成环：从 child 沿已有映射向下能走回 parent 即成环 */
function formsMappingCycle(mappings, parent, child) {
  const seen = new Set()
  const stack = [child]
  while (stack.length) {
    const cur = stack.pop()
    if (cur === parent) return true
    if (seen.has(cur)) continue
    seen.add(cur)
    mappings.filter((m) => m.parentDictCode === cur).forEach((m) => stack.push(m.childDictCode))
  }
  return false
}

/** 映射明细校验：上级项属于上级字典且不重复，下级项属于下级字典 */
function validateMappingItems(rows, parent, child) {
  if (!Array.isArray(rows)) return
  const seenParents = new Set()
  rows.forEach((row) => {
    const p = mockDictItems.find((it) => it.id === Number(row?.parentItemId))
    if (!p || p.dictCode !== parent) throw new Error('映射明细中的上级项不属于上级字典')
    if (seenParents.has(p.id)) throw new Error(`上级项「${p.itemName}」重复配置`)
    seenParents.add(p.id)
    const childIds = Array.isArray(row.childItemIds) ? row.childItemIds : []
    childIds.forEach((cid) => {
      const c = mockDictItems.find((it) => it.id === Number(cid))
      if (!c || c.dictCode !== child) {
        throw new Error(`上级项「${p.itemName}」下的下级项不属于下级字典`)
      }
    })
  })
}

/**
 * 映射整体校验（新增与修改共用），失败抛出可直接展示给用户的错误
 * @param data 合并后的完整映射数据
 * @param selfId 修改时传自身 id，排除自身参与重复与成环判断
 */
function validateMapping(data, selfId = null) {
  const parent = data.parentDictCode
  const child = data.childDictCode
  if (!parent || !child) throw new Error('请选择上级字典与下级字典')
  if (parent === child) throw new Error('上级字典与下级字典不能相同')
  if (!dictKeyExists(parent)) throw new Error('上级字典不存在')
  if (!dictKeyExists(child)) throw new Error('下级字典不存在')
  const others = mockDictMappings.filter((m) => m.id !== selfId)
  if (others.some((m) => m.parentDictCode === parent && m.childDictCode === child)) {
    throw new Error('该上级字典到下级字典的映射已存在')
  }
  if (formsMappingCycle(others, parent, child)) throw new Error('映射不能形成循环')
  validateMappingItems(data.mappingItems, parent, child)
}

/** 新增枚举映射 */
export function addDictMappingMock(data) {
  validateMapping(data || {})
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
    summary: `新增枚举映射「${item.mappingName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: item
  })
  return item
}

/** 更新枚举映射 */
export function updateDictMappingMock(id, data) {
  const index = mockDictMappings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('枚举映射不存在')
  // 按合并后的完整数据校验：只改明细时上下级字典取原值
  validateMapping({ ...mockDictMappings[index], ...data }, id)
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
    summary: `删除枚举映射「${removed.mappingName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 操作日志基线登记 ====================
// 字典项与枚举映射均为系统预置配置，无创建人字段
registerAuditBaseline('dictItem', {
  records: () => mockDictItems,
  id: (i) => i.id,
  name: (i) => i.itemName,
  time: (i) => i.createTime,
  fallbackOperator: '超级管理员',
  summary: (i, name) => `新增字典项「${name}」`
})

registerAuditBaseline('dictMapping', {
  records: () => mockDictMappings,
  id: (m) => m.id,
  name: (m) => m.mappingName,
  time: (m) => m.createTime,
  fallbackOperator: '超级管理员',
  summary: (m, name) => `新增字典映射「${name}」`
})
