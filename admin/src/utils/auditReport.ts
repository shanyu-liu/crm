/**
 * 前端系统级动作留痕：导出在浏览器内生成文件、导入汇总在逐行提交后才知成败，
 * 都没有对应的业务写接口，统一由此上报到系统操作日志
 */
import { reportClientAudit } from '@/api/auditLog'
import type { ExportSheet } from '@/utils/exportExcel'

/**
 * 导出留痕：逐 Sheet 记行数与导出列。上报失败静默，不影响已完成的导出
 * @param fileName 导出文件名
 * @param sheets 已导出的各 Sheet
 */
export function reportExportAudit(fileName: string, sheets: ExportSheet[]): void {
  const total = sheets[0]?.rows.length ?? 0
  const changes = sheets.flatMap((s) => [
    { label: `${s.name}·条数`, after: String(s.rows.length) },
    { label: `${s.name}·导出列`, after: s.columns.map((c) => c.label).join('、') }
  ])
  const extra = sheets.length > 1 ? `（含 ${sheets.length - 1} 个明细表）` : ''
  reportClientAudit({
    entityType: 'dataExport',
    entityName: fileName,
    summary: `导出「${fileName}」共 ${total} 条${extra}`,
    changes
  }).catch(() => {
    // 用户的导出已经成功，日志上报失败不弹错
  })
}

/**
 * 导入汇总留痕：成功/失败条数与失败原因。逐条新增的日志由各业务新增接口自行记录
 * @param objectName 导入对象名
 * @param okCount 成功条数
 * @param failures 失败行（行号 + 原因）
 */
export function reportImportAudit(
  objectName: string,
  okCount: number,
  failures: Array<{ index: number; message: string }>
): void {
  reportClientAudit({
    entityType: 'dataImport',
    entityName: objectName,
    summary: `批量导入「${objectName}」成功 ${okCount} 条，失败 ${failures.length} 条`,
    // 服务端最多收 200 行明细，超出部分合并成一行说明，避免被静默截掉
    changes: summarizeFailures(failures)
  }).catch(() => {
    // 导入结果已展示给用户，日志上报失败不弹错
  })
}

// 单条日志的失败明细行数上限：加上「其余 N 行」一行恰为服务端 CLIENT_MAX_CHANGES（200）
const MAX_FAILURE_ROWS = 199

/** 失败行按行号排序成明细，超出上限的合并为一行 */
function summarizeFailures(failures: Array<{ index: number; message: string }>) {
  const rows = [...failures]
    .sort((a, b) => a.index - b.index)
    .map((f) => ({ label: `第 ${f.index} 行`, after: `失败：${f.message}` }))
  if (rows.length <= MAX_FAILURE_ROWS) return rows
  const rest = rows.length - MAX_FAILURE_ROWS
  return [
    ...rows.slice(0, MAX_FAILURE_ROWS),
    { label: '其余', after: `另有 ${rest} 行失败，详见导入失败明细` }
  ]
}
