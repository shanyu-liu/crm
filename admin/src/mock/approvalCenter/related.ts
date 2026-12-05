// @ts-nocheck
/**
 * 审批中心「关联业务信息」取数：审批单申请内容之外，审批人判断所需的被审对象与上下文
 *
 * 一律读取时按主键反查（被审对象可被编辑，不落快照）；关联记录已删时该块 entity 为 null，前端提示已删除。
 * 只在请求时被详情函数调用（函数体内调用，不撞 TDZ）。
 */
import { getCustomerDetailMock } from '../customer'
import { getOpportunityDetailMock } from '../opportunity'
import { mockDocReviews } from '../data/bidDocument.seed'
import { getMakingListMock } from '../bidDocMaking.mock'
import { getVoidTarget } from '../data/biddingVoid.store'
import { getBiddingDetailMock } from '../bidding'
import { getFeeDetailMock } from '../biddingFee'
import { getLicenseDetailMock } from '../enterpriseCredit'

/** 调用取数函数，查不到（抛错）时返回 null */
function safe(fn) {
  try {
    return fn() ?? null
  } catch {
    return null
  }
}

/** 一块关联信息 */
function block(kind, title, entity) {
  return { kind, title, entity: entity ?? null }
}

/**
 * 所属招投标项目完整基本信息（与立项表单 basic_info 同编排，含公告信息与附件）
 * 挂在项目下的审批（标书审核 / 作废 / 投标费用）都附上，审批人不必另开项目详情
 */
export function biddingRelated(biddingId) {
  if (biddingId == null || biddingId === '') return []
  return [
    block(
      'bidding',
      '所属招投标项目',
      safe(() => getBiddingDetailMock(Number(biddingId)))
    )
  ]
}

/** 所属客户摘要（关键人 / 经营单元审批） */
export function customerRelated(customerId) {
  if (customerId == null) return []
  return [
    block(
      'customerBrief',
      '所属客户',
      safe(() => getCustomerDetailMock(Number(customerId)))
    )
  ]
}

/** 来源商机摘要（立项审批；非商机转化立项的项目无来源商机，不出该块） */
export function opportunityRelated(bidding) {
  if (!bidding?.opportunityId) return []
  return [
    block(
      'opportunityBrief',
      '来源商机',
      safe(() => getOpportunityDetailMock(bidding.opportunityId))
    )
  ]
}

/** 标书制作记录（含审核/作废派生状态）；记录已不存在时为 null */
function makingView(biddingId, makingId) {
  if (makingId == null) return null
  const list = safe(() => getMakingListMock({ biddingId, page: 1, pageSize: 100000 }).list) || []
  return list.find((m) => m.id === Number(makingId)) || null
}

/** 标书审核：被审标书的制作记录（含标书附件）+ 该标书历次审核轮次（含本轮） */
export function bidDocRelated(review) {
  const making = makingView(review.biddingId, review.makingId)
  const rounds = mockDocReviews
    .filter((r) => (review.makingId == null ? r.id === review.id : r.makingId === review.makingId))
    .sort((a, b) => (a.reviewVersion || 0) - (b.reviewVersion || 0))
    .map((r) => ({ ...r, attachments: [...(r.attachments || [])], isCurrent: r.id === review.id }))
  return [
    block('bidDocMaking', '标书信息', making),
    block('bidDocRounds', `审核轮次（${rounds.length}）`, { list: rounds })
  ]
}

/** 作废对象类型 → 关联信息类型与标题 */
const VOID_RELATED = {
  document: ['voidDocument', '被作废的招标文件'],
  making: ['voidMaking', '被作废的标书'],
  result: ['voidResult', '被作废的开标结果'],
  competitor: ['voidCompetitor', '被作废的竞对信息'],
  challenge: ['voidChallenge', '被作废的开标质疑'],
  review: ['voidReview', '被作废的投标复盘'],
  improvement: ['voidImprovement', '被作废的改进措施'],
  fee: ['voidFee', '被作废的投标费用']
}

/**
 * 作废审批：被申请作废的那条子记录完整内容
 * 开标结果一项目可多条：取项目详情，并把被作废的那条结果作为 openResult、其状态作为 status；
 * 费用取费用详情（含派生名称）；其余取注册表记录
 */
export function voidRelated(apply) {
  const meta = VOID_RELATED[apply.targetType]
  if (!meta) return []
  const id = Number(apply.targetId)
  let entity = null
  if (apply.targetType === 'result') entity = safe(() => resultVoidView(id))
  else if (apply.targetType === 'fee') entity = safe(() => getFeeDetailMock(id))
  else if (apply.targetType === 'making') entity = makingView(apply.biddingId, id)
  else {
    const record = safe(() => getVoidTarget(apply.targetType)?.find(id))
    entity = record ? { ...record } : null
  }
  return [block(meta[0], meta[1], entity)]
}

/** 被作废的开标结果条目：项目详情 + 该条目（已审批通过被移除的条目查不到，返回 null） */
function resultVoidView(itemId) {
  const item = getVoidTarget('result')?.find(itemId)
  if (!item) return null
  const d = getBiddingDetailMock(item.biddingId)
  return { ...d, status: item.resultStatus, openResult: { ...item } }
}

/** 投标费用延期 / 转化 / 还款 / 结转：所属费用完整信息（费用申请本身已在申请内容里，不重复） */
export function feeRelated(appKind, fee) {
  if (appKind === 'apply') return []
  return [block('fee', '所属投标费用', fee ? { ...fee } : null)]
}

/**
 * 证照借阅审批：被借阅证照（含有效期与扫描件；标书材料不设借阅）
 * 扫描件预览不受限；能否下载取本条借阅记录的 canDownload（getBorrowListMock 按当前查看人派生：
 * 本人申请 + 已借出 + 借阅期内，管理员豁免），与借阅详情抽屉同口径；对象自身的 canDownload 不用
 */
export function borrowRelated(borrow) {
  const canDownload = !!borrow.canDownload
  const l = safe(() => getLicenseDetailMock(borrow.materialId))
  return [block('borrowLicense', '借阅证照', l ? { ...l, canDownload } : null)]
}
