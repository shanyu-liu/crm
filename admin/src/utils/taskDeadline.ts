/** Normalize task deadlines to YYYY-MM-DD HH:mm; date-only legacy values mean 18:00. */
export function normalizeTaskDeadline(value: unknown, legacyTime = '18:00'): string {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::\d{2})?)?$/)
  if (!match) return ''
  return `${match[1]} ${match[2] || legacyTime}`
}

export function getVisitTodoDeadline(value: string): string {
  return normalizeTaskDeadline(value, '18:00')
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
