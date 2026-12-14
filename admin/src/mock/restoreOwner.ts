/**
 * 作废恢复时的负责人去向（D52～D56，线索与商机共用同一套判定、写入与日志片段）
 * 零依赖纯函数模块：人员启用判断、姓名反查、分配规则查询都由调用方注入，引入无循环
 */

/** 分配规则命中结果 */
export interface RestoreRuleMatch {
  ownerId: number
  ownerName: string
}

/**
 * 负责人去向
 * - return：作废时有负责人且恢复时账号仍启用，归还原负责人
 * - rule：作废时没有负责人，或原负责人账号已停用（deactivatedOwnerName 非空），有分配规则按规则分配；
 *   matched 为空即未命中（没有规则与配置了规则没命中同一结果，都进公海池）
 */
export type RestoreOwnerDecision =
  | { mode: 'return'; ownerId: number; ownerName: string }
  | { mode: 'rule'; matched: RestoreRuleMatch | null; deactivatedOwnerName: string }

/** 被恢复的业务记录中与负责人、计时相关的字段 */
interface RestoreOwnerRecord {
  ownerId?: number | null
  ownerName?: string
  assignStatus?: number
  /** 计时重置时间：与公海认领同一字段，超时释放取它与最近跟进时间中较晚者 */
  claimTime?: string | null
}

/**
 * 判定恢复后的负责人去向：看作废那一刻有没有负责人，再看该负责人恢复时是否仍启用
 * @param options.ownerIdAtVoid 作废时的负责人编号，没有负责人为空
 * @param options.isUserActive 人员是否存在且启用（复用人员档案状态判断）
 * @param options.getUserName 按编号取人员姓名
 * @param options.matchRule 分配规则查询，未配置规则或未命中返回空；可选，不传表示没有分配规则，matched 为空
 */
export function resolveRestoreOwner(options: {
  ownerIdAtVoid: number | string | null | undefined
  isUserActive: (id: number) => boolean
  getUserName: (id: number) => string
  matchRule?: () => RestoreRuleMatch | null | undefined
}): RestoreOwnerDecision {
  const { ownerIdAtVoid, isUserActive, getUserName, matchRule } = options
  const hasOwner = ownerIdAtVoid != null && ownerIdAtVoid !== ''
  const ownerId = Number(ownerIdAtVoid)
  if (hasOwner && isUserActive(ownerId)) {
    return { mode: 'return', ownerId, ownerName: getUserName(ownerId) }
  }
  // 作废时没有负责人，或原负责人账号已停用（D55）：走同一条路径，有分配规则先查规则，未命中或没有规则进公海池
  return {
    mode: 'rule',
    matched: matchRule?.() || null,
    deactivatedOwnerName: hasOwner ? getUserName(ownerId) || `#${ownerId}` : ''
  }
}

/**
 * 按去向写入负责人、分配状态与计时重置时间
 * 归还原负责人、按规则分到人时计时都从恢复那一刻重新开始（写 claimTime，与公海认领、
 * 手动分配同一字段同一计算，D57）；未命中时不写，超时释放不处理无负责人记录
 * @param record 被恢复的线索或商机
 * @param decision resolveRestoreOwner 的结果
 * @param now 恢复时间
 */
export function applyRestoreOwner(
  record: RestoreOwnerRecord,
  decision: RestoreOwnerDecision,
  now: string
): void {
  if (decision.mode === 'return') {
    record.ownerId = decision.ownerId
    record.ownerName = decision.ownerName
    record.assignStatus = 2
    record.claimTime = now
    return
  }
  if (decision.matched) {
    record.ownerId = decision.matched.ownerId
    record.ownerName = decision.matched.ownerName
    record.assignStatus = 2
    record.claimTime = now
    return
  }
  // 未命中：清空负责人、待分配，进入公海池，同时出现在待分配页
  record.ownerId = null
  record.ownerName = ''
  record.assignStatus = 1
}

/**
 * 恢复日志中的负责人去向片段，未命中写法与线索系统衍生日志（clue.ts addSystemClueMock）同构
 * @param decision resolveRestoreOwner 的结果
 * @param labels.ruleLabel 分配规则称呼，如「地域规则」；可选，不传表示没有分配规则，未命中片段写「，转入公海池」
 * @param labels.poolLabel 公海池称呼，如「公海池」「公海池（商机）」
 */
export function restoreOwnerSummary(
  decision: RestoreOwnerDecision,
  labels: { ruleLabel?: string; poolLabel: string }
): string {
  if (decision.mode === 'return') return `，归还原负责人${decision.ownerName}`
  const prefix = decision.deactivatedOwnerName
    ? `，原负责人${decision.deactivatedOwnerName}账号已停用，按无负责人处理`
    : ''
  if (decision.matched) return `${prefix}，自动分配给${decision.matched.ownerName}`
  // 有分配规则（线索地域规则）保持原写法；没有规则（商机）直接写转入公海池
  return labels.ruleLabel
    ? `${prefix}，未命中${labels.ruleLabel}转入${labels.poolLabel}`
    : `${prefix}，转入${labels.poolLabel}`
}
