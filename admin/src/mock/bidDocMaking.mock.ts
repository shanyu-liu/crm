// @ts-nocheck
/**
 * 标书制作管理 Mock 端点
 * 种子数据在 ./data/bidDocument.seed，审计字段登记与基线登记在 ./bidDocument
 */

import { recordAudit, recordUpdate } from './auditLog'
// 作废项目写入守卫：走零依赖叶子模块（见 biddingEditGuard.ts 注释）
import {
  assertBiddingWritable,
  getBiddingStatus,
  canAccessBiddingData,
  assertBiddingDataAccess
} from './biddingEditGuard'
import { bindPlanReminder } from './planReminder'
import { mockMakings } from './data/bidDocument.seed'
import { paginate, latestReviewOf, voidBlockReasonOf } from './bidDocument.shared'
// 作废状态派生：零 import 叶子（作废申请/审批端点在 bidding.ts，统一走 VOID_TARGETS）
import { deriveVoidState } from './data/biddingVoid.store'
import { nowDateTime } from '@/utils/dataprocess/format'
import { currentUser } from './currentUser'

mockMakings.forEach((making) => {
  if (!making.creatorName) making.creatorName = making.owner || '超级管理员'
})

let nextMakingId = Math.max(0, ...mockMakings.map((m) => m.id)) + 1

/**
 * 为制作记录补齐审核侧只读字段（审核状态 + 四个校验字段 + 审核结论）
 * 返回浅拷贝，避免调用方写回污染种子
 * @param {object} making 制作记录
 */
function enrichMaking(making) {
  const review = latestReviewOf(making.id)
  return {
    ...making,
    reviewStatus: review?.reviewStatus || '未提交',
    formatCheckStatus: review?.formatCheckStatus || '未校验',
    formatIssues: review?.formatIssues || '',
    requiredCheckStatus: review?.requiredCheckStatus || '未校验',
    missingList: review?.missingList || '',
    // 审核结论侧只读字段：供制作侧查看「通过/驳回时审核人填了什么」
    reviewSummary: review?.reviewSummary || '',
    rejectReason: review?.rejectReason || '',
    finalReviewer: review?.finalReviewer || '',
    reviewActualDate: review?.actualDate || null,
    // 不可作废的原因：口径与作废申请/审批的服务端拦截同源，让前端能直接置灰按钮并说明理由，
    // 而不是给一个按下去才报错的入口。判据跨全部轮次，不能用上面的 reviewStatus 单独推
    voidBlockReason: voidBlockReasonOf(making.id),
    // 不可编辑的原因（审核在途）：与 updateMakingMock 的拦截同源，前端据此置灰编辑按钮
    reviewLockReason: makingReviewLockReasonOf(making.id),
    // 作废状态（标书管理不提供删除，统一作废审批）
    ...deriveVoidState('making', making.id)
  }
}

/**
 * 同项目内「标书名称 + 版本号」判重
 * 一个项目可以有多份标书（商务卷 / 技术卷分册），但同名同版本会产出两张无法区分的卡片，
 * 故按组合唯一。名称按去空白后比较：两端空格不构成业务上的不同标书
 * @param {number} biddingId 关联招投标项目 id
 * @param {string} docName 标书名称
 * @param {number} version 版本号
 * @param {number} [excludeId] 编辑时排除自身，否则改别的字段会撞到自己
 */
function assertMakingNameUnique(biddingId, docName, version, excludeId) {
  const name = String(docName ?? '').trim()
  // 名称为空由必填校验负责，这里不越权拦（空名不参与判重，避免两条错误提示叠加）
  if (!name || biddingId == null) return
  // 已作废标书不参与判重：标书不提供删除，作废后若仍占名称，同名同版本就永远建不回来
  const dup = mockMakings.some(
    (m) =>
      m.id !== excludeId &&
      deriveVoidState('making', m.id).voidStatus !== '已作废' &&
      m.biddingId === Number(biddingId) &&
      String(m.docName ?? '').trim() === name &&
      Number(m.version ?? 1) === Number(version ?? 1)
  )
  if (dup) {
    throw new Error(`本项目已存在同名同版本的标书「${name} V${version ?? 1}」，请修改名称或版本号`)
  }
}

/** 标书制作列表 */
export function getMakingListMock(params = {}) {
  const { biddingId, page = 1, pageSize = 20 } = params || {}
  let list = mockMakings.filter((m) => canAccessBiddingData(m.biddingId))
  if (biddingId) list = list.filter((m) => m.biddingId === Number(biddingId))
  const paged = paginate(list, page, pageSize)
  // 派生放在分页之后：只对当页记录反查，避免全量反查的无谓开销
  return { ...paged, list: paged.list.map(enrichMaking) }
}

/** 新增标书制作 */
export function addMakingMock(data) {
  assertBiddingDataAccess(data.biddingId, '标书制作')
  // 统一守卫：作废项目只读，立项审批在途（已提交/审批中）也不许新建标书
  assertBiddingWritable(data.biddingId)
  // 不按项目拦新建：一个招投标项目可以有多份标书（商务卷 / 技术卷分册编制）。
  // 放开新建后同项目可有多份标书，故改为按「名称 + 版本号」判重
  assertMakingNameUnique(data.biddingId, data.docName, data.version)
  const now = nowDateTime()
  // bidding.ts 会往 mockMakings 里补齐记录，加载顺序不保证先于本模块，故新建时再对齐一次
  nextMakingId = Math.max(
    nextMakingId,
    Math.max(0, ...mockMakings.map((m) => Number(m.id) || 0)) + 1
  )
  const newItem = {
    id: nextMakingId++,
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    docName: data.docName || '',
    version: data.version ?? 1,
    sections: data.sections || [],
    collaborators: data.collaborators || [],
    startDate: data.startDate || null,
    planDate: data.planDate || null,
    actualDate: data.actualDate || null,
    fileName: data.fileName || '',
    attachments: data.attachments || [],
    owner: data.owner || '',
    creatorName: currentUser().name,
    remark: data.remark || '',
    createTime: now,
    updateTime: now
  }
  mockMakings.unshift(newItem)
  recordAudit({
    entityType: 'bidDocMaking',
    entityId: newItem.biddingId,
    entityName: newItem.docName || newItem.biddingName,
    action: 'create',
    summary: `新建标书制作「${newItem.docName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newItem
  })
  return newItem
}

/** 更新标书制作 */
export function updateMakingMock(id, data) {
  const index = mockMakings.findIndex((m) => m.id === id)
  if (index === -1) throw new Error('标书制作记录不存在')
  assertBiddingDataAccess(mockMakings[index].biddingId, '标书制作')
  assertBiddingWritable(mockMakings[index].biddingId)
  assertMakingNotVoided(id)
  const before = { ...mockMakings[index] }
  // 剔除审核侧字段：制作表单已改为只读展示，即便旧调用方仍在 payload 里带上也不落库，
  // 否则会与 enrichMaking 的派生值并存形成两份真相
  const {
    reviewStatus: _rs,
    formatCheckStatus: _fcs,
    formatIssues: _fi,
    requiredCheckStatus: _rcs,
    missingList: _ml,
    // 以下四项同为 enrichMaking 的派生产物，随记录回传时一律不落库
    reviewSummary: _rsm,
    rejectReason: _rr,
    finalReviewer: _fr,
    reviewActualDate: _rad,
    // 作废派生字段同理：作废状态只认作废申请，不能经编辑落库
    voidStatus: _vs,
    voidReason: _vr,
    voidBlockReason: _vbr,
    creatorName: _creatorName,
    createTime: _createTime,
    ...writable
  } = data || {}
  // 审核在途（待审核/审核中）禁止编辑：审核人查看的是当前标书，提交后再改名称/附件/版本，
  // 审核人看到的就不是提交时那份；待审核可由申请人撤回后再改，审核中只能等本轮出结论
  assertMakingNotInReview(id)
  // 取「生效值」：部分更新时这三项可能不在 payload 里，缺的沿用原值，
  // 否则改备注这类无关字段会拿 undefined 去比而漏判
  const current = mockMakings[index]
  const nextBiddingId = 'biddingId' in writable ? writable.biddingId : current.biddingId
  // 改指目标项目也要过作废守卫：函数开头那道只校验了**原**项目，而编辑态「关联投标项目」
  // 下拉是可改的（lockBidding 只在新建+预置项目时为真）且选项不排除作废项目，
  // 于是能把标书挪进已作废的项目——归档只读就被绕过了
  if (Number(nextBiddingId) !== Number(current.biddingId)) {
    assertBiddingWritable(nextBiddingId)
  }
  assertMakingNameUnique(
    nextBiddingId,
    'docName' in writable ? writable.docName : current.docName,
    'version' in writable ? writable.version : current.version,
    id
  )
  mockMakings[index] = {
    ...mockMakings[index],
    ...writable,
    updateTime: nowDateTime()
  }
  recordUpdate(
    'bidDocMaking',
    mockMakings[index].biddingId,
    mockMakings[index].docName || mockMakings[index].biddingName,
    before,
    writable
  )
  return true
}

// 标书制作不提供删除：统一走 bidding.ts 的 applyVoidMock/approveVoidMock（targetType=making）

/** 审核在途（最新一轮待审核/审核中）的标书不可编辑；返回原因，可编辑返回空串（前端按钮同口径） */
export function makingReviewLockReasonOf(id) {
  const status = latestReviewOf(id)?.reviewStatus
  if (status === '待审核') return '标书已提交审核，如需修改请先在标书审核中撤回'
  if (status === '审核中') return '标书正在审核中，本轮审核结束后才能修改'
  return ''
}

function assertMakingNotInReview(id) {
  const reason = makingReviewLockReasonOf(id)
  if (reason) throw new Error(reason)
}

// 计划完成提醒：未填写实际完成时间且填了计划完成时间的标书，派给制作负责人，截止计划完成日 18:00；
// 标书已作废/作废审批中、所属项目已作废的不提醒
bindPlanReminder({
  sourceType: 'bidDocMaking',
  records: () => mockMakings,
  spec: (m) => {
    if (m.actualDate || !m.planDate) return null
    if (deriveVoidState('making', m.id).voidStatus !== '正常') return null
    if (getBiddingStatus(m.biddingId) === '项目作废') return null
    return {
      deadline: m.planDate,
      assigneeName: m.owner,
      content: `标书「${m.docName}」计划于 ${m.planDate} 制作完成，请按期推进`,
      project: m.biddingName,
      path: '/bidding/list',
      targetId: m.biddingId
    }
  }
})

/**
 * 作废审批中 / 已作废的标书不可再编辑或提交审核：已作废是只读留痕，
 * 审批中改动会让审批人看到的不是申请时那份标书
 */
export function assertMakingNotVoided(id) {
  const { voidStatus } = deriveVoidState('making', id)
  if (voidStatus === '已作废') throw new Error('该标书已作废，不可再操作')
  if (voidStatus === '作废审批中') throw new Error('该标书作废审批中，暂不可操作')
}
