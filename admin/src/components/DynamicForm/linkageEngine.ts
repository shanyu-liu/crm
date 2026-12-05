/**
 * 动态表单联动引擎（运行时纯函数）
 * 按当前表单值对启用的联动规则求值，得到每个字段的「有效必填/是否隐藏」，
 * 供 DynamicFormRuntime 重算字段列表。无规则时返回原字段，保证零影响。
 */
import type { PlacementFieldItem, FieldLinkageRule, LinkageCondition } from '@/api/dictionary'
import { fieldKey } from './fieldKey'

/**
 * 编排项在业务页（表单/详情）是否生效：字典分类未停用 + 位置绑定未停用 + 未隐藏。
 * DynamicFormRuntime 与 DynamicDetail 共用这一判据，保证同一位置的表单与详情字段集合一致
 * （此前表单只看 dictStatus、详情只看 status/visible，停用一项就会一边有一边没有）。
 */
export function isPlacementUsable(p: PlacementFieldItem): boolean {
  return p.dictStatus !== 0 && p.status !== 0 && p.visible !== 0
}

/** 等值比较：两侧都为空视为相等，否则按字符串比较（1 与 '1' 相等） */
function looseEqual(a: unknown, b: unknown): boolean {
  const isEmpty = (v: unknown) => v == null || v === ''
  if (isEmpty(a) || isEmpty(b)) return isEmpty(a) && isEmpty(b)
  return String(a) === String(b)
}

/** 单个条件求值：源字段当前值与比较值按运算符判断是否命中 */
function matchCondition(cond: LinkageCondition, sourceValue: unknown): boolean {
  const target = cond.value
  switch (cond.operator) {
    // 比较值来自字典页输入框，恒为字符串；源字段可能是数字编码（状态/类别 1/0），
    // 严格相等会让「等于 1」永不命中，故统一按字符串比较
    case 'eq':
      return looseEqual(sourceValue, target)
    case 'ne':
      return !looseEqual(sourceValue, target)
    case 'empty':
      return (
        sourceValue == null ||
        sourceValue === '' ||
        (Array.isArray(sourceValue) && sourceValue.length === 0)
      )
    case 'notEmpty':
      return !(
        sourceValue == null ||
        sourceValue === '' ||
        (Array.isArray(sourceValue) && sourceValue.length === 0)
      )
    case 'contains':
      if (Array.isArray(sourceValue)) return sourceValue.some((v) => looseEqual(v, target))
      return String(sourceValue ?? '').includes(String(target ?? ''))
    case 'notContains':
      if (Array.isArray(sourceValue)) return !sourceValue.some((v) => looseEqual(v, target))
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
function matchRule(rule: FieldLinkageRule, valueByPlacementId: Map<number, unknown>): boolean {
  const conds = rule.conditions || []
  if (!conds.length) return false
  const results = conds.map((c) => matchCondition(c, valueByPlacementId.get(c.sourcePlacementId)))
  return rule.logic === 'or' ? results.some(Boolean) : results.every(Boolean)
}

/**
 * 按规则重算字段：命中 require→必填、optional→非必填、hide→过滤、show→满足才显示（不满足隐藏）
 * @param fields 原始位置字段（含 placement id / required）
 * @param rules 该位置启用的联动规则
 * @param model 当前表单值（按数据键存值，与渲染器同口径）
 * @returns 生效字段列表（已剔除隐藏字段，required 已按规则覆盖）
 */
export function applyLinkage(
  fields: PlacementFieldItem[],
  rules: FieldLinkageRule[],
  model: Record<string, unknown>
): PlacementFieldItem[] {
  const enabled = (rules || []).filter((r) => r.enabled)
  if (!enabled.length) return fields
  // 源字段取值按 placementId 索引：源引用的是绑定 id，需先由 id 映射到数据键再取 model 值
  const valueByPlacementId = new Map<number, unknown>()
  fields.forEach((f) => valueByPlacementId.set(f.id, model[fieldKey(f)]))

  // 逐字段累积动作，必填以原配置为基。显隐口径：
  // - 配了 show 规则的字段默认隐藏，任一 show 规则命中才显示（否则「满足条件时显示」等于恒显示）
  // - hide 规则命中则隐藏，优先级高于 show，结果与规则顺序无关
  const requiredOverride = new Map<number, number>()
  const showTargets = new Set<number>()
  const shownSet = new Set<number>()
  const hiddenSet = new Set<number>()
  for (const rule of enabled) {
    const tid = rule.targetPlacementId
    if (rule.action === 'show') showTargets.add(tid)
    if (!matchRule(rule, valueByPlacementId)) continue
    if (rule.action === 'require') requiredOverride.set(tid, 1)
    else if (rule.action === 'optional') requiredOverride.set(tid, 0)
    else if (rule.action === 'hide') hiddenSet.add(tid)
    else if (rule.action === 'show') shownSet.add(tid)
  }
  showTargets.forEach((tid) => {
    if (!shownSet.has(tid)) hiddenSet.add(tid)
  })

  return fields
    .filter((f) => !hiddenSet.has(f.id))
    .map((f) => {
      const ov = requiredOverride.get(f.id)
      return ov === undefined ? f : { ...f, required: ov }
    })
}
