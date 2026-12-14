/**
 * 线索批量操作结果提示（批量分配 / 批量审核共用）
 * 服务端逐条执行、不整批回滚，返回成功与失败明细；全部成功只提示条数，有失败时弹出逐条原因
 */
import { ElMessage, ElMessageBox } from 'element-plus'
import type { ClueBatchResult } from '@/api/clue'

/**
 * 展示批量操作结果
 * @param result 服务端返回的批量结果
 * @param action 动作名，如「分配」「标记有效」
 */
export function showClueBatchResult(result: ClueBatchResult | null | undefined, action: string) {
  const count = result?.count ?? 0
  const failures = result?.failures || []
  // 无需改动而跳过的（如负责人已是所选人员），单独说明，不算失败
  const skippedText = result?.skipped ? `，${result.skipped} 条无需改动` : ''
  if (!failures.length) {
    ElMessage.success(`已${action} ${count} 条线索${skippedText}`)
    return
  }
  // 原因里已带「名称」时（如越权提示只带线索编号）只显示原因，避免编号重复出现
  const lines = failures
    .map((f) =>
      String(f.reason || '').includes(`「${f.name}」`) ? f.reason : `「${f.name}」：${f.reason}`
    )
    .join('\n')
  ElMessageBox.alert(
    `成功 ${count} 条${skippedText}，失败 ${failures.length} 条：\n${lines}`,
    `批量${action}结果`,
    {
      type: count ? 'warning' : 'error',
      customStyle: { whiteSpace: 'pre-line' }
    }
  ).catch(() => {})
}
