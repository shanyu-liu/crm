import type { ExportColumn } from './exportExcel'
import type { ImportFieldDef } from './importExcel'
import type { ImportIssue } from './importIssue'

interface FailedImportRow {
  index: number
  raw: Record<string, string>
  errors?: string[]
  issues: ImportIssue[]
}

export function buildImportIssueExport(
  rows: FailedImportRow[],
  fields: ImportFieldDef[]
): { columns: ExportColumn[]; rows: Record<string, unknown>[] } {
  const columns: ExportColumn[] = [
    { prop: '__row', label: 'Excel行号' },
    { prop: '__field', label: '问题字段' },
    { prop: '__value', label: '单元格内容' },
    { prop: '__message', label: '问题说明' },
    ...fields.map((field) => ({ prop: field.label, label: field.label }))
  ]
  const data = rows.flatMap((row) =>
    row.issues.map((issue) => ({
      __row: row.index,
      __field: issue.field,
      __value: issue.value,
      __message: issue.message,
      ...row.raw
    }))
  )
  return { columns, rows: data }
}
