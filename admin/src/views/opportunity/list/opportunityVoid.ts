/**
 * 商机作废 / 恢复的共用逻辑：列表行内与商机详情抽屉共用，保证两处判定与提示一致
 */
import { ElMessage, ElMessageBox } from 'element-plus'
import { restoreOpportunity, type Opportunity } from '@/api/opportunity'
import { isOpportunityConvertLocked } from '@/utils/convertApproval'

/**
 * 能否作废（同时是能否调整状态的口径）：非已转招投标(4)、非已作废(8)，且不在转招投标审批中
 * 转招投标审批中的判定与服务端 assertOpportunityConvertUnlocked 一致（仅看 convertApprovalStatus）
 * @param o 商机，空值视为不可作废
 * @returns 是否可作废
 */
export function canVoidOpportunity(o: Opportunity | null | undefined): boolean {
  return !!o && o.stage !== 4 && o.stage !== 8 && !isOpportunityConvertLocked(o)
}

/**
 * 恢复作废商机：二次确认后调用恢复接口（还原作废前阶段）并提示结果
 * @param o 待恢复的商机
 * @returns 是否恢复成功；取消、关闭确认框或接口失败时返回 false
 */
export async function restoreOpportunityWithConfirm(
  o: Pick<Opportunity, 'id' | 'name'>
): Promise<boolean> {
  try {
    await ElMessageBox.confirm(`确定恢复作废商机「${o.name}」吗？`, '提示', { type: 'warning' })
    await restoreOpportunity(o.id)
    ElMessage.success('已恢复')
    return true
  } catch (error: unknown) {
    // 取消 / 关闭确认框不提示
    if (error !== 'cancel' && error !== 'close') {
      const message = (error as { message?: string } | null)?.message
      ElMessage.error(message || '恢复失败')
    }
    return false
  }
}
