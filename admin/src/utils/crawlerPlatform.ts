/**
 * 爬虫平台配置的共用口径：页面表单、批量导入、mock 服务端、详情展示共用，避免多处规则分叉
 */

/** 抓取关键词分隔符：英文逗号、中文逗号、顿号 */
const KEYWORD_SEPARATOR = /[,，、]/

/**
 * 抓取关键词拆成去重列表（详情逐个展示与命中关键词计算共用同一口径）
 * @param text 录入的整段关键词文本
 * @returns 去空去重后的关键词列表
 */
export function splitCrawlerKeywords(text: unknown): string[] {
  return [
    ...new Set(
      String(text ?? '')
        .split(KEYWORD_SEPARATOR)
        .map((k) => k.trim())
        .filter(Boolean)
    )
  ]
}

/**
 * 平台URL 是否合法：须以 http:// 或 https:// 开头、带域名、不含空白
 * @param value 平台URL（首尾空白忽略）
 */
export function isValidCrawlerUrl(value: unknown): boolean {
  const raw = String(value ?? '').trim()
  if (!/^https?:\/\//i.test(raw) || /\s/.test(raw)) return false
  try {
    const url = new URL(raw)
    return ['http:', 'https:'].includes(url.protocol) && !!url.hostname
  } catch {
    return false
  }
}
