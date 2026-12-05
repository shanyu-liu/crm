/** 审批中心 Mock 的统一撤回状态，按来源与申请单主键隔离。 */
export interface ApprovalWithdrawalOperator {
  id: number | null
  name: string
}

export interface ApprovalWithdrawalRecord {
  key: string
  operator: ApprovalWithdrawalOperator
  time: string
}

const withdrawals = new Map<string, ApprovalWithdrawalRecord>()

/** 生成审批中心跨来源唯一主键。 */
export function approvalWithdrawalKey(sourceType: string, sourceId: number | string) {
  return `${sourceType}:${sourceId}`
}

/** 读取一条审批的撤回记录。 */
export function getApprovalWithdrawalMock(key: string) {
  return withdrawals.get(key)
}

/** 记录申请人撤回动作；重复记录由调用方先校验并拒绝。 */
export function markApprovalWithdrawnMock(
  key: string,
  operator: ApprovalWithdrawalOperator,
  time = formatWithdrawalTime(new Date())
) {
  const record = { key, operator: { ...operator }, time }
  withdrawals.set(key, record)
  return record
}

function formatWithdrawalTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}
