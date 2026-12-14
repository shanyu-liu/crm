/**
 * 人员停用、删除的联动通知：organization.ts 在人员由启用变为停用、或被删除时广播，
 * 业务模块注册回调，关闭该人名下没人能处理的待办（如证照负责人的到期待办）。
 * 不 import 任何模块（同 accountStatus.ts）：业务模块在顶层注册时，不会因引用环撞上未初始化的变量
 */

/** 联动原因：disable 停用 / delete 删除 */
export type UserDeactivateReason = 'disable' | 'delete'

type UserDeactivateHook = (personId: number, reason: UserDeactivateReason) => void

const deactivateHooks: UserDeactivateHook[] = []

/** 最近一次广播中失败的回调（同 scheduledChecks：单个失败不阻断其余回调，也不静默吞掉） */
let lastErrors: { hook: string; message: string }[] = []

/**
 * 注册人员停用、删除后的联动回调
 * @param hook 回调，入参为人员档案编号与联动原因
 */
export function registerUserDeactivateHook(hook: UserDeactivateHook) {
  if (typeof hook === 'function') deactivateHooks.push(hook)
}

/**
 * 广播人员已停用或已删除（organization.ts 调用）
 * @param personId 人员档案编号
 * @param reason 联动原因
 */
export function notifyUserDeactivated(personId: number, reason: UserDeactivateReason) {
  lastErrors = []
  deactivateHooks.forEach((hook, index) => {
    // 人员数据与审计已落库，单个回调失败不能让调用方收到失败，也不能阻断其余回调
    try {
      hook(Number(personId), reason)
    } catch (error) {
      lastErrors.push({
        hook: hook.name || `#${index + 1}`,
        message: error instanceof Error ? error.message : String(error)
      })
    }
  })
}

/**
 * 读取最近一次广播中失败的回调
 * @returns 失败回调名与错误信息
 */
export function getUserDeactivateErrorsMock() {
  return lastErrors.slice()
}
