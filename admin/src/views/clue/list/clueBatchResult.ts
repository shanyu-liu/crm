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
  if (!failures.length) {
    ElMessage.success(`已${action} ${count} 条线索`)
    return
  }
  const lines = failures.map((f) => `「${f.name}」：${f.reason}`).join('\n')
  ElMessageBox.alert(
    `成功 ${count} 条，失败 ${failures.length} 条：\n${lines}`,
    `批量${action}结果`,
    {
      type: count ? 'warning' : 'error',
      customStyle: { whiteSpace: 'pre-line' }
    }
  ).catch(() => {})
}
