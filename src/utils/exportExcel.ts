import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

/** 导出列定义：prop 为数据字段名，label 为导出表头中文名 */
export interface ExportColumn {
  prop: string
  label: string
}

/**
 * 将行数据按指定列导出为 .xlsx 文件
 * @param fileName 导出文件名（无需带扩展名）
 * @param columns 列定义，决定列顺序与中文表头
 * @param rows 行数据数组
 */
export function exportRowsToExcel(
  fileName: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): void {
  // 按列顺序生成表头行 + 数据行，缺失字段以空串占位
  const header = columns.map((c) => c.label)
  const body = rows.map((row) => columns.map((c) => row[c.prop] ?? ''))
  const worksheet = XLSX.utils.aoa_to_sheet([header, ...body])

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')

  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  // 清洗文件名中的非法字符（/ \ : * ? " < > |），避免跨平台保存异常
  const safeName = (fileName || 'export').replace(/[/\\:*?"<>|]/g, '_')
  saveAs(blob, `${safeName}.xlsx`)
}
