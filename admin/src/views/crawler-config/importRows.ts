import { isValidCrawlerUrl } from '@/utils/crawlerPlatform'

/** 校验并归一化爬虫平台导入行的平台URL与抓取时间（平台URL与页面表单、服务端同口径）。 */
export function enrichCrawlerImportRow(payload: Record<string, unknown>): string[] {
  const errors: string[] = []
  if (!isValidCrawlerUrl(payload.url)) errors.push('请输入合法的URL地址')

  const raw = String(payload.crawlTimes ?? '').trim()
  const times = raw
    .split(/[,，、]/)
    .map((time) => time.trim())
    .filter(Boolean)
  if (!times.length) return [...errors, '请至少配置一个抓取时间']

  const invalid = times.find((time) => {
    const match = /^(\d{2}):(\d{2})$/.exec(time)
    return !match || Number(match[1]) > 23 || Number(match[2]) > 59
  })
  if (invalid) return [...errors, `抓取时间「${invalid}」格式不正确，应为 HH:mm`]

  payload.crawlTimes = [...new Set(times)].sort()
  return errors
}
