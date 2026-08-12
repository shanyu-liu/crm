// @ts-nocheck
/**
 * 通用字段转换执行引擎（零依赖基础层）
 * runConversion：按转换配置把「源记录」转换成「目标记录字段」。
 * 支持 5 种映射方式：direct 直接取值 / fixed 固定值 / template 模板拼接
 *   / transform 类型转换 / lookup 跨实体关联取值。
 * 引擎自身不 import 任何业务 mock，跨实体查询能力由调用方通过 ctx.getRecord 注入，
 * 从根上规避循环依赖。
 */

import { getTransformer } from './transformers'

/** 从模板字符串中按 {字段} 占位符取值填充 */
function renderTemplate(template, source) {
  if (!template) return ''
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    const v = source ? source[key] : undefined
    return v == null ? '' : String(v)
  })
}

/**
 * 执行单条字段规则，返回该目标字段的值
 * @param {Object} rule 字段规则
 * @param {Object} source 源记录
 * @param {Object} ctx 上下文：{ getRecord(entity, id) => record|null }
 */
function evalRule(rule, source, ctx) {
  switch (rule.method) {
    case 'direct':
      return source ? source[rule.sourceField] : undefined
    case 'fixed':
      return rule.fixedValue
    case 'template':
      return renderTemplate(rule.template, source)
    case 'transform': {
      const t = getTransformer(rule.transformer)
      if (!t) return undefined
      // 配了 sourceField → 取单字段作 input；未配 → input 为整条源记录，
      // 供需读多字段的转换器（如 provinceCityToPath 读 province+city）使用
      const input = rule.sourceField ? (source ? source[rule.sourceField] : undefined) : source
      return t.run(input, rule.transformArgs || {}, source)
    }
    case 'lookup': {
      // 顺关联 ID 去另一实体取值：source[refField] → ctx.getRecord(refEntity, id)
      const cfg = rule.lookup || {}
      const refId = source ? source[cfg.refField] : null
      if (refId == null || !ctx || typeof ctx.getRecord !== 'function') return undefined
      const refRecord = ctx.getRecord(cfg.refEntity, refId)
      if (!refRecord) return undefined
      // 关联记录取到后，若配了 combineTransformer 用它组装（如 province/city → 数组）
      if (cfg.combineTransformer) {
        const t = getTransformer(cfg.combineTransformer)
        if (t) {
          const primaryField = (cfg.pickFields && cfg.pickFields[0]) || ''
          return t.run(refRecord[primaryField], cfg.transformArgs || {}, refRecord)
        }
      }
      // 无转换器：取单个字段原值
      const field = (cfg.pickFields && cfg.pickFields[0]) || ''
      return refRecord[field]
    }
    default:
      return undefined
  }
}

/** 判断值是否「空」（空串/null/undefined/空数组均视为空） */
function isEmpty(v) {
  if (v == null) return true
  if (typeof v === 'string') return v.trim() === ''
  if (Array.isArray(v)) return v.length === 0
  return false
}

/**
 * 执行转换：把源记录转成目标字段对象
 * @param {Object} config 转换配置（含 fieldRules[]、emptyStrategy）
 * @param {Object} source 源记录
 * @param {Object} [ctx] 上下文：{ getRecord(entity, id) => record|null }
 * @returns {{ result: Object, hasEmptyRequired: boolean, emptyFields: string[] }}
 *   result 为组装出的目标字段；hasEmptyRequired 标记是否有必填字段为空；
 *   emptyFields 为空值字段清单，供调用方按 emptyStrategy 决策。
 */
export function runConversion(config, source, ctx) {
  const result = {}
  const emptyFields = []
  const rules = (config && config.fieldRules) || []
  for (const rule of rules) {
    const value = evalRule(rule, source, ctx)
    if (isEmpty(value)) {
      emptyFields.push(rule.targetField)
      // 空值仍写入默认（数组给 []，其余给 ''），保证目标结构完整
      result[rule.targetField] = Array.isArray(value) ? [] : value == null ? '' : value
    } else {
      result[rule.targetField] = value
    }
  }
  return { result, hasEmptyRequired: emptyFields.length > 0, emptyFields }
}
