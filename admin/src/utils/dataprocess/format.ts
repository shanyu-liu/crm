/**
 * 数据格式化相关工具函数
 */

// 时间戳转时间
export function timestampToTime(timestamp: number = Date.now(), isMs: boolean = true): string {
  const date = new Date(isMs ? timestamp : timestamp * 1000)
  return date.toISOString().replace('T', ' ').slice(0, 19)
}

/**
 * 当前本地时间，格式与 mock 种子一致：YYYY-MM-DD HH:mm:ss。
 * 不用 toLocaleString('zh-CN')——它产出「2026/9/4 01:23:45」，与种子按字符串比较时
 * '/' 码位大于 '-'，日期区间筛选会整体失效。
 * @returns 本地时间字符串
 */
export function nowDateTime(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes()
  )}:${p(d.getSeconds())}`
}

/**
 * 今天的本地日期 YYYY-MM-DD。
 * 不用 toISOString().slice(0, 10)——它按 UTC 取日期，北京时间 0~8 点会得到前一天
 * @returns 本地日期字符串
 */
export function todayDate(): string {
  return nowDateTime().slice(0, 10)
}

// 数字格式化（千位分隔符）
export function commafy(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

// 生成随机数
export function randomNum(min: number, max?: number): number {
  if (max === undefined) {
    max = min
    min = 0
  }
  return Math.floor(Math.random() * (max - min + 1)) + min
}

// 移除HTML标签
export function removeHtmlTags(str: string = ''): string {
  return str.replace(/<[^>]*>/g, '')
}

// 手机号脱敏：138****8001
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return phone
  return phone.slice(0, 3) + '****' + phone.slice(-4)
}

// 身份证号脱敏：110101****1234
export function maskIdCard(idCard: string): string {
  if (!idCard || idCard.length < 8) return idCard
  return idCard.slice(0, 6) + '****' + idCard.slice(-4)
}
