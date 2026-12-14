// 全局通用：把捕获到的异常转成可展示的提示文案（编排页、分配规则等页面共用）

/**
 * 把异常转成提示文案：请求层抛 HttpError，mock 层也可能抛带 message 的普通对象
 * @param error 捕获到的异常
 * @param fallback 取不到 message 时的兜底文案
 * @returns 可展示的提示
 */
export function errorText(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error && 'message' in error) {
    const { message } = error as { message?: unknown }
    if (typeof message === 'string' && message) return message
  }
  return fallback
}
