import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/modules/user'
import {
  handleApprovalCenter,
  withdrawApprovalCenter,
  type ApprovalTask
} from '@/api/approvalCenter'

/** 当前登录人（审批中心接口的 operator 参数） */
export function getOperator() {
  const info = useUserStore().info
  // 审批人姓名口径：优先真实姓名，回落昵称/账号（无合同报备按姓名匹配审批人）
  return {
    operatorId: info.id,
    operatorName: info.name || info.nickName || info.username || ''
  }
}

/**
 * 提交单条审批处理。成功提示并返回 true；失败（含「已被他人处理」）提示原因返回 false
 */
export async function submitApproval(
  task: ApprovalTask,
  action: 'approve' | 'reject',
  comment: string
) {
  try {
    await handleApprovalCenter({
      sourceType: task.sourceType,
      sourceId: task.sourceId,
      action,
      comment,
      ...getOperator()
    })
    ElMessage.success(action === 'approve' ? '已通过' : '已驳回')
    return true
  } catch (error: any) {
    ElMessage.error(error?.message || '审批处理失败')
    return false
  }
}

/** 审批意见长度上限，与工作台审批详情一致 */
const COMMENT_MAX_LENGTH = 200

/** 快捷审批意见校验：驳回必填，长度不超过上限 */
function validateQuickComment(action: 'approve' | 'reject', value: string | null) {
  const text = value?.trim() || ''
  if (action === 'reject' && !text) return '驳回时请填写审批意见'
  if (text.length > COMMENT_MAX_LENGTH) return `不能超过 ${COMMENT_MAX_LENGTH} 字`
  return true
}

/** 行内快捷审批：弹出意见输入（驳回必填，不超过 200 字）后提交；取消返回 false */
export async function quickApproval(task: ApprovalTask, action: 'approve' | 'reject') {
  const label = action === 'approve' ? '通过' : '驳回'
  let comment = ''
  try {
    const { value } = await ElMessageBox.prompt(
      action === 'reject' ? '请填写驳回原因' : '审批意见（选填）',
      `${label}「${task.title}」`,
      {
        inputType: 'textarea',
        inputPlaceholder: '请输入审批意见',
        inputValidator: (v) => validateQuickComment(action, v),
        confirmButtonText: label,
        cancelButtonText: '取消'
      }
    )
    comment = value?.trim() || ''
  } catch {
    return false
  }
  return submitApproval(task, action, comment)
}

/** 申请人撤回仍在审批中的申请；取消确认或业务校验失败时返回 false。 */
export async function withdrawApproval(task: ApprovalTask) {
  try {
    await ElMessageBox.confirm(`确认撤回「${task.title}」？撤回后该审批将终止。`, '撤回审批', {
      type: 'warning',
      confirmButtonText: '确认撤回',
      cancelButtonText: '取消'
    })
    await withdrawApprovalCenter({
      sourceType: task.sourceType,
      sourceId: task.sourceId,
      ...getOperator()
    })
    ElMessage.success('审批已撤回')
    return true
  } catch (error: any) {
    // 用户取消确认不会产生错误提示；请求失败仍需反馈后端/Mock 的实际原因。
    if (error === 'cancel' || error === 'close') return false
    if (error?.message) ElMessage.error(error.message)
    return false
  }
}

/** 批量通过：逐条提交，汇总提示成功/失败条数；返回成功条数 */
export async function batchApprove(tasks: ApprovalTask[]) {
  if (!tasks.length) return 0
  try {
    await ElMessageBox.confirm(`确认通过选中的 ${tasks.length} 条审批？`, '批量通过', {
      confirmButtonText: '通过',
      cancelButtonText: '取消'
    })
  } catch {
    return 0
  }
  const operator = getOperator()
  const results = await Promise.allSettled(
    tasks.map((task) =>
      handleApprovalCenter({
        sourceType: task.sourceType,
        sourceId: task.sourceId,
        action: 'approve',
        comment: '',
        ...operator
      })
    )
  )
  const ok = results.filter((r) => r.status === 'fulfilled').length
  const failed = tasks.length - ok
  if (failed) {
    const reason = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    ElMessage.warning(
      `已通过 ${ok} 条，${failed} 条失败${reason?.reason?.message ? '：' + reason.reason.message : ''}`
    )
  } else {
    ElMessage.success(`已批量通过 ${ok} 条`)
  }
  return ok
}
