/** Convert dynamic table values into readable text without leaking `[object Object]`. */
export function formatDisplayValue(value: unknown): string {
  if (value == null || value === '') return '-'
  if (Array.isArray(value)) {
    const items = value.map(formatDisplayValue).filter((item) => item !== '-')
    return items.length ? items.join('、') : '-'
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const key of ['name', 'fileName', 'label', 'title', 'value']) {
      if (record[key] != null && record[key] !== '') return formatDisplayValue(record[key])
    }
    return '-'
  }
  return String(value)
}
