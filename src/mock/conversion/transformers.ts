// @ts-nocheck
/**
 * 字段转换器注册表（零依赖基础层）
 * 供「字段转换引擎」的 transform 映射方式使用：把源值按预置规则转换成目标类型。
 * 本文件不 import 任何业务 mock，仅提供纯函数注册表，可自由扩展。
 */

/**
 * 转换器签名：(输入值, 参数, 整条源记录) => 输出值
 * @typedef {(value:any, args?:Record<string,any>, source?:Record<string,any>) => any} Transformer
 */

// 转换器注册表：注册名 → { label, run }
const registry = {}

/**
 * 注册一个转换器
 * @param {string} name 注册名（唯一）
 * @param {string} label 中文名（配置页下拉展示）
 * @param {Transformer} run 转换函数
 */
export function registerTransformer(name, label, run) {
  // 重名防护：避免静默覆盖已注册转换器，扩展时能第一时间暴露命名冲突
  if (registry[name]) {
    console.warn(`[transformers] 转换器「${name}」已存在，注册被忽略`)
    return
  }
  registry[name] = { label, run }
}

/**
 * 按注册名取转换器
 * @param {string} name 注册名
 * @returns {{label:string, run:Function}|null}
 */
export function getTransformer(name) {
  return registry[name] || null
}

/**
 * 列出所有已注册转换器（配置页下拉用）
 * @returns {{value:string, label:string}[]}
 */
export function listTransformers() {
  return Object.keys(registry).map((k) => ({ value: k, label: registry[k].label }))
}

// ==================== 内置转换器 ====================

/**
 * 字符串按省市拆成地区路径数组
 * 输入 "江苏省南京市" → ['江苏省','南京市']；"北京市" → ['北京市']
 * 兜底：无值返回 []；无法识别省市的整串作为单元素返回
 */
registerTransformer('regionStringToPath', '地区字符串→省市数组', (value) => {
  if (!value || typeof value !== 'string') return []
  const text = value.trim()
  if (!text) return []
  // 先按已有分隔符拆（省/市/自治区之间可能有 空格、/、-）
  const bySep = text.split(/[\s/、,，-]+/).filter(Boolean)
  if (bySep.length > 1) return bySep
  // 无分隔符时按「省/自治区/特别行政区 + 市」正则切分
  const m = text.match(/^(.+?(?:省|自治区|特别行政区))(.+?市.*)?$/)
  if (m) {
    const parts = [m[1]]
    if (m[2]) parts.push(m[2])
    return parts
  }
  // 直辖市/无法识别：整串作为单元素
  return [text]
})

/**
 * 省 + 市 两字段拼成地区路径数组
 * args: { cityField } 指定市字段名（默认 'city'）；value 为省值
 * 直辖市（省=市）只保留一个元素
 */
registerTransformer('provinceCityToPath', '省市字段→地区数组', (value, args, source) => {
  const province = value || ''
  const cityField = (args && args.cityField) || 'city'
  const city = source ? source[cityField] || '' : ''
  const path = []
  if (province) path.push(province)
  if (city && city !== province) path.push(city)
  return path
})

/**
 * 数字保留指定小数位后转字符串（模板拼接金额时用）
 * args: { digits } 小数位（默认 2）
 */
registerTransformer('numberToFixed', '数字保留小数', (value, args) => {
  const num = Number(value)
  if (Number.isNaN(num)) return ''
  const digits = args && args.digits != null ? Number(args.digits) : 2
  return num.toFixed(digits)
})

