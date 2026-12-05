import type { ExportColumn } from './exportExcel'

interface ExportDetailSource<T> {
  name: string
  parentColumns: ExportColumn[]
  fetch: (row: T) => Promise<Record<string, unknown>[]>
}

/** Fetch all child rows for one parent record without hiding partial export failures. */
export async function fetchExportDetailRows<T>(
  detail: ExportDetailSource<T>,
  row: T
): Promise<Record<string, unknown>[]> {
  try {
    const children = await detail.fetch(row)
    if (!children?.length) return []

    const parentRow = row as unknown as Record<string, unknown>
    const parentValues: Record<string, unknown> = {}
    for (const column of detail.parentColumns) {
      parentValues[column.prop] = parentRow[column.prop]
    }
    return children.map((child) => ({ ...child, ...parentValues }))
  } catch (error) {
    const parentRow = row as unknown as Record<string, unknown>
    const context = detail.parentColumns
      .map((column) => {
        const value = parentRow[column.prop]
        return value == null || value === '' ? '' : `${column.label}「${String(value)}」`
      })
      .filter(Boolean)
    const reason = error instanceof Error ? error.message : '未知错误'
    const recordContext = context.length ? `（${context.join('，')}）` : ''
    throw new Error(`导出「${detail.name}」明细失败${recordContext}：${reason}`)
  }
}
