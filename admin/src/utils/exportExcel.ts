import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
export { mergeExportColumns } from './exportColumnMerge'
import { exportCellValue } from './exportCellValue'

/** 导出列定义：prop 为数据字段名，label 为导出表头中文名 */
export interface ExportColumn {
  prop: string
  label: string
  /**
   * 单元格值格式化：枚举转中文、数组转数量/拼接、tag 值转标签、嵌套对象取字段等
   * 返回字符串或数字；缺省时将复杂值序列化为 JSON，避免导出成 [object Object]
   */
  formatter?: (value: unknown, row: Record<string, unknown>) => string | number
}

/** 单个工作表定义：一个 Sheet 对应一组列与行（用于多 Sheet 导出，如主表 + 各类明细表） */
export interface ExportSheet {
  /** Sheet 名（Excel 底部标签页名，超过 31 字符会被截断） */
  name: string
  columns: ExportColumn[]
  rows: Record<string, unknown>[]
}

/** 将列 + 行按列定义转为二维数组（表头行 + 数据行），缺失字段以空串占位 */
function toAoa(
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): (string | number | boolean)[][] {
  const header = columns.map((c) => c.label)
  const body = rows.map((row) =>
    columns.map((c) => {
      // 有 formatter 时用格式化结果，否则回退原值
      if (c.formatter) return c.formatter(row[c.prop], row)
      return exportCellValue(row[c.prop])
    })
  )
  return [header, ...body]
}

/**
 * 清洗 Sheet 名中的非法字符（: \ / ? * [ ]）并截断到 31 字符（Excel 硬限制）
 * @param reserve 预留给去重后缀的字符位，截断时提前扣除，避免"先拼后缀再截断"把后缀切掉导致去重死循环
 */
function safeSheetName(name: string, fallback: string, reserve = 0): string {
  const maxLen = Math.max(1, 31 - reserve)
  const cleaned = (name || fallback).replace(/[:\\/?*[\]]/g, '_').slice(0, maxLen)
  return cleaned || fallback
}

/**
 * 将行数据按指定列导出为 .xlsx 文件（单 Sheet）
 * @param fileName 导出文件名（无需带扩展名）
 * @param columns 列定义，决定列顺序、中文表头与格式化
 * @param rows 行数据数组
 */
export function exportRowsToExcel(
  fileName: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): void {
  exportSheetsToExcel(fileName, [{ name: 'Sheet1', columns, rows }])
}

/**
 * 将多个工作表导出为单个 .xlsx 文件
 * 用于主表 + 一对多明细（如商机主表 + 跟进记录表 + 立项分配历史表）的关联导出，
 * 各明细表通过关联列（主记录 ID/名称）与主表对应
 * @param fileName 导出文件名（无需带扩展名）
 * @param sheets 工作表数组，空 rows 的 Sheet 仍会生成（仅表头），便于结构完整
 */
export function exportSheetsToExcel(fileName: string, sheets: ExportSheet[]): void {
  const workbook = XLSX.utils.book_new()
  // Sheet 名去重：Excel 不允许同名 Sheet，重名时追加序号
  const usedNames = new Set<string>()
  sheets.forEach((sheet, index) => {
    let name = safeSheetName(sheet.name, `Sheet${index + 1}`)
    let suffix = 2
    while (usedNames.has(name)) {
      // 预留后缀字符位，保证截断后仍有空间容纳后缀，避免长名重名时后缀被切掉造成死循环
      const suffixStr = String(suffix)
      name = safeSheetName(sheet.name, `Sheet${index + 1}`, suffixStr.length) + suffixStr
      suffix += 1
    }
    usedNames.add(name)
    const worksheet = XLSX.utils.aoa_to_sheet(toAoa(sheet.columns, sheet.rows))
    XLSX.utils.book_append_sheet(workbook, worksheet, name)
  })

  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  // 清洗文件名中的非法字符（/ \ : * ? " < > |），避免跨平台保存异常
  const safeName = (fileName || 'export').replace(/[/\\:*?"<>|]/g, '_')
  saveAs(blob, `${safeName}.xlsx`)
}
