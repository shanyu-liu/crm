/** 把截止时间归一为 YYYY-MM-DD HH:mm；只有日期时补 legacyTime（默认当天 23:59）。 */
export function normalizeTaskDeadline(value: unknown, legacyTime = '23:59'): string {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::\d{2})?)?$/)
  if (!match) return ''
  return `${match[1]} ${match[2] || legacyTime}`
}

/** 拜访待办截止时间：只有日期时按当天 23:59 计算，自带时刻的保持不变（D77）。 */
export function getVisitTodoDeadline(value: string): string {
  return normalizeTaskDeadline(value, '23:59')
}

export function isTaskOverdue(deadline: string, status: string, now = new Date()): boolean {
  if (status === 'done' || status === '已完成' || status === '已废弃' || status === '已作废')
    return false
  const normalized = getVisitTodoDeadline(deadline)
  if (!normalized) return false
  return new Date(normalized.replace(' ', 'T')).getTime() < now.getTime()
}

export function hasOverdueVisitTodos(
  todos: Array<{ dueDate: string; status?: string }>,
  now = new Date()
): boolean {
  return todos.some((todo) =>
    isTaskOverdue(getVisitTodoDeadline(todo.dueDate), todo.status || '', now)
  )
}

export function filterByTimeout<T>(
  items: T[],
  filter: string | boolean | undefined,
  predicate: (item: T) => boolean
): T[] {
  if (filter === undefined || filter === '' || filter === 'all') return items
  const expected = filter === true || filter === 'true' || filter === 'yes'
  return items.filter((item) => predicate(item) === expected)
}
