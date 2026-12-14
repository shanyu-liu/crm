// 探针专用：透传真实的导出/导入审计上报，同时记录导出 Sheet（含列 prop 与原始行），
// 供探针区分「数据本来没有」与「列 prop 取错了属性」
import * as real from '../../src/utils/auditReport'
import type { ExportSheet } from '../../src/utils/exportExcel'

const exports: { fileName: string; sheets: ExportSheet[] }[] = ((
  globalThis as any
).__probeExports ||= [])

export function reportExportAudit(fileName: string, sheets: ExportSheet[]): void {
  exports.push({ fileName, sheets })
  real.reportExportAudit(fileName, sheets)
}

export const reportImportAudit = real.reportImportAudit
