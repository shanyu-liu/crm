/** 线索、商机跟进超时释放到公海的规则与扫描逻辑。 */
import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
import { nowDateTime } from '@/utils/dataprocess/format'

export interface StaleLeadReleaseRule {
  clueEnabled: boolean
  clueDays: number
  opportunityEnabled: boolean
  opportunityDays: number
}

const RULE_ID = 1
const RULE_NAME = '线索与商机超时释放规则'
const RULE_INIT_TIME = '2026-01-01 00:00:00'

const rule: StaleLeadReleaseRule = {
  clueEnabled: false,
  clueDays: 90,
  opportunityEnabled: false,
  opportunityDays: 90
}

registerEntityFields(
  'staleLeadReleaseRule',
  {
    clueEnabled: '启用线索超时释放',
    clueDays: '线索未跟进天数',
    opportunityEnabled: '启用商机超时释放',
    opportunityDays: '商机未跟进天数'
  },
  {
    enumMaps: {
      clueEnabled: { true: '启用', false: '停用' },
      opportunityEnabled: { true: '启用', false: '停用' }
    }
  }
)

export function getStaleLeadReleaseRuleMock(): StaleLeadReleaseRule {
  return { ...rule }
}

export function saveStaleLeadReleaseRuleMock(data: Partial<StaleLeadReleaseRule> = {}): boolean {
  const next = { ...rule, ...data }
  if (
    next.clueEnabled &&
    (!Number.isInteger(next.clueDays) || next.clueDays < 1 || next.clueDays > 365)
  ) {
    throw new Error('线索未跟进天数需为 1-365 之间的整数')
  }
  if (
    next.opportunityEnabled &&
    (!Number.isInteger(next.opportunityDays) ||
      next.opportunityDays < 1 ||
      next.opportunityDays > 365)
  ) {
    throw new Error('商机未跟进天数需为 1-365 之间的整数')
  }
  const before = { ...rule }
  Object.assign(rule, next)
  recordUpdate('staleLeadReleaseRule', RULE_ID, RULE_NAME, before, { ...rule })
  return true
}

registerAuditBaseline('staleLeadReleaseRule', {
  records: () => [rule],
  id: () => RULE_ID,
  name: () => RULE_NAME,
  time: () => RULE_INIT_TIME,
  fallbackOperator: '系统',
  summary: () => '初始配置线索与商机超时释放规则',
  createMethod: () => '系统初始化'
})

interface StaleLeadRecord {
  id: number
  ownerId?: number | null
  createTime?: string | null
}

interface StaleLeadFollow {
  createTime?: string | null
  [key: string]: unknown
}

/**
 * 返回满足超时条件的记录 ID。最近一次跟进创建时间优先；没有跟进时回退到业务记录创建时间。
 * 时间不足配置天数时不释放，正好到达阈值时释放。
 */
export function getStaleLeadReleaseIds<
  T extends StaleLeadRecord,
  F extends StaleLeadFollow
>(options: {
  records: T[]
  follows: F[]
  enabled: boolean
  days: number
  now?: Date
  recordIdKey?: keyof F
  isEligible?: (record: T) => boolean
}): number[] {
  const {
    records,
    follows,
    enabled,
    days,
    now = new Date(),
    recordIdKey = 'recordId' as keyof F,
    isEligible
  } = options
  if (!enabled || !Number.isInteger(days) || days < 1 || days > 365) return []
  const latestFollowById = new Map<unknown, number>()
  for (const follow of follows) {
    const timestamp = parseTimestamp(follow.createTime)
    const id = follow[recordIdKey]
    if (id == null || Number.isNaN(timestamp)) continue
    latestFollowById.set(id, Math.max(latestFollowById.get(id) ?? -Infinity, timestamp))
  }
  const threshold = days * 24 * 60 * 60 * 1000
  return records
    .filter((record) => record.ownerId != null && (!isEligible || isEligible(record)))
    .filter((record) => {
      const referenceTime = latestFollowById.get(record.id) ?? parseTimestamp(record.createTime)
      return Number.isFinite(referenceTime) && now.getTime() - referenceTime >= threshold
    })
    .map((record) => Number(record.id))
}

function parseTimestamp(value: unknown): number {
  if (!value) return NaN
  const normalized = String(value).replace(' ', 'T')
  return new Date(normalized).getTime()
}

export function scanStaleCluesMock(clues: StaleLeadRecord[], follows: StaleLeadFollow[]): number[] {
  const candidates = getStaleLeadReleaseIds({
    records: clues,
    follows,
    enabled: rule.clueEnabled,
    days: rule.clueDays,
    recordIdKey: 'clueId',
    isEligible: (clue: any) =>
      clue.auditStatus !== 1 && clue.auditStatus !== 3 && clue.validStatus !== 2 && !clue.converted
  })
  const now = nowDateTime()
  candidates.forEach((id) => {
    const clue: any = clues.find((item) => Number(item.id) === id)
    if (!clue) return
    const before = { ...clue }
    clue.ownerId = null
    clue.ownerName = ''
    clue.assignStatus = 1
    clue.updateTime = now
    recordAudit({
      entityType: 'clue',
      entityId: id,
      entityName: clue.customerName || `线索 #${id}`,
      action: 'assign',
      summary: '超时未跟进，系统释放至线索公海',
      before,
      after: clue
    })
  })
  return candidates
}

export function scanStaleOpportunitiesMock(
  opportunities: StaleLeadRecord[],
  follows: StaleLeadFollow[]
): number[] {
  const candidates = getStaleLeadReleaseIds({
    records: opportunities,
    follows,
    enabled: rule.opportunityEnabled,
    days: rule.opportunityDays,
    recordIdKey: 'opportunityId',
    isEligible: (opportunity: any) =>
      opportunity.auditStatus !== 1 &&
      opportunity.auditStatus !== 3 &&
      opportunity.stage === 1 &&
      !opportunity.biddingId
  })
  const now = nowDateTime()
  candidates.forEach((id) => {
    const opportunity: any = opportunities.find((item) => Number(item.id) === id)
    if (!opportunity) return
    const before = { ...opportunity }
    opportunity.ownerId = null
    opportunity.ownerName = ''
    opportunity.assignStatus = 1
    opportunity.updateTime = now
    recordAudit({
      entityType: 'opportunity',
      entityId: id,
      entityName: opportunity.name || `商机 #${id}`,
      action: 'assign',
      summary: '超时未跟进，系统释放至商机公海',
      before,
      after: opportunity
    })
  })
  return candidates
}
