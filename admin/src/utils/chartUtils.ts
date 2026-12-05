/**
 * 图表工具函数
 * @description 提供图表配置处理相关的工具函数
 */

/**
 * 递归复制配置对象，仅将受限的模板格式化字符串转换为函数。
 *
 * @param config - 图表配置对象
 * @returns 配置对象的递归副本
 *
 * @example
 * // 转换前
 * const config = {
 *   axis: {
 *     y: {
 *       labelFormatter: "(value) => `${value} mm`"  // 字符串
 *     }
 *   }
 * }
 *
 * // 转换后（仅转换受限模板格式，不执行任意代码）
 * const converted = convertFunctionStrings(config)
 * // converted.axis.y.labelFormatter 现在是安全的格式化函数
 */
export function convertFunctionStrings(config: any): any {
  if (!config || typeof config !== 'object') return config

  const result: any = Array.isArray(config) ? [] : {}

  for (const [key, value] of Object.entries(config)) {
    const formatter = typeof value === 'string' ? parseFormatterString(value) : null
    if (formatter) {
      result[key] = formatter
    } else if (typeof value === 'object' && value !== null) {
      // 递归处理嵌套对象和数组
      result[key] = convertFunctionStrings(value)
    } else {
      result[key] = value
    }
  }

  return result
}

/** Convert only the documented, inert `(value) => \`...${value}...\`` form. */
function parseFormatterString(value: string): ((input: unknown) => string) | null {
  const match = value.match(
    /^\s*(?:\(\s*([A-Za-z_$][\w$]*)\s*\)|([A-Za-z_$][\w$]*))\s*=>\s*`([^`]*)`\s*$/
  )
  if (!match) return null

  const parameter = match[1] || match[2]
  const template = match[3]
  const tokens = [...template.matchAll(/\$\{\s*([A-Za-z_$][\w$]*)\s*\}/g)]
  if (tokens.some((token) => token[1] !== parameter)) return null

  return (input: unknown) =>
    template.replace(/\$\{\s*([A-Za-z_$][\w$]*)\s*\}/g, (_, token: string) =>
      token === parameter ? String(input ?? '') : _
    )
}
