/**
 * 动态表单联动引擎（运行时纯函数）
 * 按当前表单值对启用的联动规则求值，得到每个字段的「有效必填/是否隐藏」，
 * 供 DynamicFormRuntime 重算字段列表。无规则时返回原字段，保证零影响。
 */
import type { PlacementFieldItem, FieldLinkageRule, LinkageCondition } from '@/api/dictionary'

/** 单个条件求值：源字段当前值与比较值按运算符判断是否命中 */
function matchCondition(cond: LinkageCondition, sourceValue: unknown): boolean {
  const target = cond.value
  switch (cond.operator) {
    case 'eq':
      return sourceValue === target
    case 'ne':
      return sourceValue !== target
    case 'empty':
      return sourceValue == null || sourceValue === '' ||
        (Array.isArray(sourceValue) && sourceValue.length === 0)
    case 'notEmpty':
      return !(sourceValue == null || sourceValue === '' ||
        (Array.isArray(sourceValue) && sourceValue.length === 0))
    case 'contains':
      if (Array.isArray(sourceValue)) return sourceValue.includes(target as never)
      return String(sourceValue ?? '').includes(String(target ?? ''))
    case 'notContains':
      if (Array.isArray(sourceValue)) return !sourceValue.includes(target as never)
      return !String(sourceValue ?? '').includes(String(target ?? ''))
    case 'gt':
      return Number(sourceValue) > Number(target)
    case 'lt':
      return Number(sourceValue) < Number(target)
    default:
      return false
  }
}

/** 整条规则求值：多条件按 and/or 组合 */
function matchRule(
  rule: FieldLinkageRule,
  valueByPlacementId: Map<number, unknown>
): boolean {
  const conds = rule.conditions || []
  if (!conds.length) return false
  const results = conds.map((c) => matchCondition(c, valueByPlacementId.get(c.sourcePlacementId)))
  return rule.logic === 'or' ? results.some(Boolean) : results.every(Boolean)
}

/**
 * 按规则重算字段：命中 require→必填、optional→非必填、hide→过滤、show→显示（默认可见）
 * @param fields 原始位置字段（含 placement id / required）
 * @param rules 该位置启用的联动规则
 * @param model 当前表单值（按 dictCode 存值）
 * @returns 生效字段列表（已剔除隐藏字段，required 已按规则覆盖）
 */
export function applyLinkage(
  fields: PlacementFieldItem[],
  rules: FieldLinkageRule[],
  model: Record<string, unknown>
): PlacementFieldItem[] {
  const enabled = (rules || []).filter((r) => r.enabled)
  if (!enabled.length) return fields
  // 源字段取值按 placementId 索引：源引用的是绑定 id，需先由 id 映射到 dictCode 再取 model 值
  const dictCodeById = new Map<number, string>()
  fields.forEach((f) => dictCodeById.set(f.id, f.dictCode))
  const valueByPlacementId = new Map<number, unknown>()
  fields.forEach((f) => valueByPlacementId.set(f.id, model[f.dictCode]))

  // 逐字段累积动作：显隐默认可见，必填以原配置为基
  const requiredOverride = new Map<number, number>()
  const hiddenSet = new Set<number>()
  for (const rule of enabled) {
    if (!matchRule(rule, valueByPlacementId)) continue
    const tid = rule.targetPlacementId
    if (rule.action === 'require') requiredOverride.set(tid, 1)
    else if (rule.action === 'optional') requiredOverride.set(tid, 0)
    else if (rule.action === 'hide') hiddenSet.add(tid)
    else if (rule.action === 'show') hiddenSet.delete(tid)
  }

  return fields
    .filter((f) => !hiddenSet.has(f.id))
    .map((f) => {
      const ov = requiredOverride.get(f.id)
      return ov === undefined ? f : { ...f, required: ov }
    })
}
