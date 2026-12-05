/** Convert arbitrary field values into stable Excel cell values. */
export function exportCellValue(value: unknown): string | number | boolean {
  if (value == null) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value
  }
  if (value instanceof Date) return value.toISOString()
  return JSON.stringify(value)
}
