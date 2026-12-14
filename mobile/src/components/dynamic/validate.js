/**
 * 配置驱动表单校验（与 admin DynamicFormRenderer.ruleFor 同口径）
 * 必填「请填写{字段名}」；长度「至少/至多N个字符」；数值「不小于/不大于」；正则「{字段名}格式不正确」
 */
import { REGEX_PRESETS } from '@admin/api/dictionary'
import { isEmpty } from '@/utils/format'
import { fieldKey } from './fieldSource'

/** 安全构造正则，非法源串返回 null */
function safeRegExp(src) {
  try {
    return src ? new RegExp(src) : null
  } catch {
    return null
  }
}

/**
 * 校验单个字段，返回错误文案或空串
 * @param {object} f 位置字段配置（required 已按联动规则覆盖）
 * @param {any} v 字段值
 */
export function validateField(f, v) {
  if (f.required === 1 && isEmpty(v)) return `请填写${f.dictName}`
  if (isEmpty(v)) return ''
  // 数字 / 金额：输入中间态（如 '1.'、'-'）不是合法数字
  if (['number', 'amount'].includes(f.fieldType)) {
    const n = Number(v)
    if (!Number.isFinite(n)) return `${f.dictName}格式不正确`
    v = n
  }
  const rule = f.validation
  if (!rule) return ''
  const s = typeof v === 'string' ? v : ''
  if (rule.minLength != null && s && s.length < rule.minLength) return `至少${rule.minLength}个字符`
  if (rule.maxLength != null && s && s.length > rule.maxLength) return `至多${rule.maxLength}个字符`
  if (typeof v === 'number') {
    if (rule.min != null && v < rule.min) return `不小于${rule.min}`
    if (rule.max != null && v > rule.max) return `不大于${rule.max}`
  }
  const src = rule.regexPreset === 'custom' ? rule.regexCustom : REGEX_PRESETS.find((p) => p.code === rule.regexPreset)?.pattern
  const re = safeRegExp(src)
  if (re && s && !re.test(s)) return `${f.dictName}格式不正确`
  return ''
}

/**
 * 校验整张表单
 * @param {object[]} fields 生效字段
 * @param {object} model 表单值
 * @param {string[]} [skipKeys] 页面自行校验的字段
 * @returns {Record<string,string>} 数据键 → 错误文案
 */
export function validateFields(fields, model, skipKeys = []) {
  const errors = {}
  for (const f of fields) {
    const key = fieldKey(f)
    if (!key || skipKeys.includes(key)) continue
    const msg = validateField(f, model[key])
    if (msg) errors[key] = msg
  }
  return errors
}
