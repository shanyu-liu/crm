// @ts-nocheck
/**
 * 数据字典 - 字段联动显隐规则 Mock 数据（三期）
 * 覆盖：按页面位置（菜单→子页面→子模块）维度的联动规则增删改查
 * 一条规则 = 若干条件（按 logic 组合）命中后，对目标字段执行 show/hide/require/optional
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'

// 注册联动规则实体的审计字段中文名
registerEntityFields(
  'dictLinkageRule',
  {
    name: '规则名称',
    targetPlacementId: '目标字段',
    action: '触发动作',
    logic: '条件逻辑',
    enabled: '是否启用'
  },
  {
    enumMaps: {
      action: { show: '显示', hide: '隐藏', require: '设为必填', optional: '设为非必填' },
      logic: { and: '全部满足', or: '任一满足' },
      enabled: { true: '启用', false: '停用' }
    }
  }
)

// 联动规则内存表（模块顶层声明，符合 Mock 规范）
// 交付信息条件必填种子规则：由 deliveryInfoSchema 的 requiredWhen 迁移而来，
// action=require（命中即目标字段必填），条件用 eq（源字段值等于比较值）
const DELIVERY_SUPPORT_LOC = {
  menu: 'contract',
  subPage: 'contract_draft',
  subModule: 'delivery_support'
}
const DELIVERY_TIGHT_LOC = {
  menu: 'contract',
  subPage: 'contract_draft',
  subModule: 'delivery_tight'
}
const SEED_TIME = '2025-03-01 09:00:00'
/** 生成一条「源字段等于某值 → 目标字段必填」规则 */
function seedRequire(id, loc, name, targetId, sourceId, value) {
  return {
    id,
    ...loc,
    name,
    targetPlacementId: targetId,
    action: 'require',
    logic: 'and',
    conditions: [{ sourcePlacementId: sourceId, operator: 'eq', value }],
    enabled: true,
    createTime: SEED_TIME,
    updateTime: SEED_TIME
  }
}
export const mockLinkageRules = [
  // —— 支撑型/自营型（绑定 id 见 fieldPlacements dsupField）——
  seedRequire(1, DELIVERY_SUPPORT_LOC, '驻点服务需要时约定内容必填', 1647, 1646, '需要'),
  seedRequire(2, DELIVERY_SUPPORT_LOC, '税金标准为其他时说明必填', 1651, 1650, '其他'),
  seedRequire(3, DELIVERY_SUPPORT_LOC, '同意垫资时最高垫资金额必填', 1657, 1656, '是'),
  seedRequire(4, DELIVERY_SUPPORT_LOC, '同意垫资时垫资约定必填', 1658, 1656, '是'),
  seedRequire(5, DELIVERY_SUPPORT_LOC, '同意垫资时垫资期限必填', 1659, 1656, '是'),
  seedRequire(6, DELIVERY_SUPPORT_LOC, '同意垫资时垫资利息标准必填', 1660, 1656, '是'),
  // —— 紧密型（绑定 id 见 fieldPlacements dtightField）——
  seedRequire(7, DELIVERY_TIGHT_LOC, '税金标准为其他时说明必填', 1677, 1676, '其他'),
  seedRequire(8, DELIVERY_TIGHT_LOC, '同意垫资时最高垫资金额必填', 1685, 1684, '是'),
  seedRequire(9, DELIVERY_TIGHT_LOC, '同意垫资时垫资约定必填', 1686, 1684, '是'),
  seedRequire(10, DELIVERY_TIGHT_LOC, '同意垫资时垫资期限必填', 1687, 1684, '是'),
  seedRequire(11, DELIVERY_TIGHT_LOC, '同意垫资时垫资利息标准必填', 1688, 1684, '是')
]
let nextLinkageId = mockLinkageRules.length + 1

const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19)

/** 按位置反查该位置下全部联动规则 */
export function getFieldLinkageRulesMock(params = {}) {
  const { menu, subPage, subModule } = params || {}
  if (!menu || !subPage || !subModule) return { list: [] }
  const list = mockLinkageRules.filter(
    (r) => r.menu === menu && r.subPage === subPage && r.subModule === subModule
  )
  return { list }
}

/** 新增联动规则 */
export function addFieldLinkageRuleMock(data) {
  const item = {
    id: nextLinkageId++,
    menu: data.menu || '',
    subPage: data.subPage || '',
    subModule: data.subModule || '',
    name: data.name || '未命名规则',
    targetPlacementId: data.targetPlacementId ?? null,
    action: data.action || 'show',
    logic: data.logic || 'and',
    // 条件列表：每项 { sourcePlacementId, operator, value }
    conditions: Array.isArray(data.conditions) ? data.conditions : [],
    enabled: data.enabled ?? true,
    createTime: now(),
    updateTime: now()
  }
  mockLinkageRules.push(item)
  recordAudit({
    entityType: 'dictLinkageRule',
    entityId: item.id,
    entityName: item.name,
    action: 'create',
    summary: `新增联动规则「${item.name}」`
  })
  return item
}

/** 更新联动规则 */
export function updateFieldLinkageRuleMock(id, data) {
  const index = mockLinkageRules.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('联动规则不存在')
  const before = { ...mockLinkageRules[index] }
  // 位置三字段创建后不可改，编辑时剔除
  const { menu, subPage, subModule, ...editable } = data || {}
  mockLinkageRules[index] = { ...mockLinkageRules[index], ...editable, updateTime: now() }
  const cur = mockLinkageRules[index]
  recordUpdate('dictLinkageRule', id, cur.name, before, editable)
  return cur
}

/** 删除联动规则 */
export function deleteFieldLinkageRuleMock(id) {
  const index = mockLinkageRules.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('联动规则不存在')
  const removed = mockLinkageRules[index]
  mockLinkageRules.splice(index, 1)
  recordAudit({
    entityType: 'dictLinkageRule',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除联动规则「${removed.name}」`
  })
  return true
}
