/**
 * 商机批量分配结果提示（与线索批量分配同口径）
 * 服务端逐条执行、不整批回滚；全部成功只提示条数，有失败时弹出逐条原因
 */
import { ElMessage, ElMessageBox } from 'element-plus'
import type { OpportunityBatchAssignResult } from '@/api/opportunity'

/**
 * 展示商机批量分配结果
 * @param result 服务端返回的批量分配结果
 */
export function showOpportunityBatchAssignResult(
  result: OpportunityBatchAssignResult | null | undefined
) {
  const count = result?.count ?? 0
  const failures = result?.failures || []
  // 负责人已是所选人员而跳过的，单独说明，不算失败
  const skippedText = result?.skipped ? `，${result.skipped} 条无需改动` : ''
  if (!failures.length) {
    ElMessage.success(`已分配 ${count} 条商机${skippedText}`)
    return
  }
  // 原因里已带「名称」时（如越权提示只带商机编号）只显示原因，避免编号重复出现
  const lines = failures
    .map((f) =>
      String(f.reason || '').includes(`「${f.name}」`) ? f.reason : `「${f.name}」：${f.reason}`
    )
    .join('\n')
  ElMessageBox.alert(
    `成功 ${count} 条${skippedText}，失败 ${failures.length} 条：\n${lines}`,
    '批量分配结果',
    {
      type: count ? 'warning' : 'error',
      customStyle: { whiteSpace: 'pre-line' }
    }
  ).catch(() => {})
}

/**
 * 批量分配含已分配商机时的窗口提示文案
 * @param assignedCount 已选商机中已分配的条数
 */
export function opportunityBatchAssignTip(assignedCount: number) {
  return `已选商机中有 ${assignedCount} 条已分配，确认后其负责人将改为所选人员；负责人与所选人员相同的商机不做改动`
}

/**
 * 批量分配二次确认：已选商机含已分配的会改掉其负责人；取消时 reject 'cancel'/'close'，由调用方静默中止
 * @param total 已选商机条数
 * @param assignedCount 其中已分配的条数
 * @param ownerName 所选负责人姓名
 */
export function confirmOpportunityBatchAssign(
  total: number,
  assignedCount: number,
  ownerName: string
) {
  return ElMessageBox.confirm(
    `已选 ${total} 条商机中有 ${assignedCount} 条已分配，确认后其负责人将改为「${ownerName}」，负责人已是「${ownerName}」的商机不做改动。是否继续？`,
    '批量分配确认',
    { type: 'warning', confirmButtonText: '确认分配', cancelButtonText: '取消' }
  )
}
