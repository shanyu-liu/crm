// @ts-nocheck
/**
 * 标书审核管理 Mock 端点
 * 种子数据在 ./data/bidDocument.seed，审计字段登记与基线登记在 ./bidDocument
 *
 * 制作侧的「提交审核」也在本模块：它要调 addDocReviewMock 建轮次，
 * 放在这里可让依赖方向保持单向（制作模块不 import 审核模块）
 */

import { recordAudit } from './auditLog'
// 单向 import：bidding.ts 不反向依赖本模块，故无循环依赖
import { getBiddingCodeByIdMock, getBiddingNameByIdMock } from './bidding'
// 按姓名反查用户 id（organization 不反向依赖本模块；只在函数体内调用）
import { getUserIdByNameMock } from './organization'
import { nowDateTime, todayDate } from '@/utils/dataprocess/format'
// 操作人取登录会话、节点处理人校验走统一底座（只在函数体内调用）
import { currentUser, isSuperAdmin, assertApprover } from './currentUser'
// 作废项目写入守卫：走零依赖叶子模块（见 biddingEditGuard.ts 注释）
import {
  assertBiddingEditable,
  assertBiddingWritable,
  getBiddingStatus,
  canAccessBiddingData,
  assertBiddingDataAccess
} from './biddingEditGuard'
import { bindPlanReminder } from './planReminder'
import { mockMakings, mockDocReviews } from './data/bidDocument.seed'
import { paginate, latestReviewOf } from './bidDocument.shared'
// 标书作废状态：零 import 叶子
import { deriveVoidState } from './data/biddingVoid.store'

mockDocReviews.forEach((review) => {
  if (!review.creatorName) review.creatorName = review.applicant || '超级管理员'
})

// 不写死：bidding.ts 会补齐一批审核记录（id 接在种子之后），写死起始值会和它们撞号
let nextDocReviewId = Math.max(0, ...mockDocReviews.map((r) => Number(r.id) || 0)) + 1

/** 取下一个审核记录 id：每次都和现有最大 id 对齐，不依赖 bidding.ts 补齐与本模块的加载先后 */
function takeDocReviewId() {
  nextDocReviewId = Math.max(
    nextDocReviewId,
    Math.max(0, ...mockDocReviews.map((r) => Number(r.id) || 0)) + 1
  )
  return nextDocReviewId++
}

/** 取当前激活节点（状态为「待审核」的那个，数据上唯一） */
function activeNodeOf(review) {
  const nodes = Array.isArray(review.reviewFlow) ? review.reviewFlow : []
  return nodes.find((n) => n.status === '待审核') || null
}

/**
 * 为审核记录补齐派生字段（当前节点名 + 当前审核人）
 * 返回浅拷贝，避免调用方写回污染种子
 */
function enrichReview(review) {
  const node = activeNodeOf(review)
  const latest = latestReviewOf(review.makingId)
  return {
    ...review,
    // 项目编号按 biddingId 反查而非落快照：反查在函数体内执行（请求时才跑），
    // 不会撞 mockBiddings 的 TDZ；顶层调用才会
    biddingCode: getBiddingCodeByIdMock(review.biddingId),
    // 项目名称可编辑，按 biddingId 实时派生；反查不到（项目已删）才回落快照
    biddingName: getBiddingNameByIdMock(Number(review.biddingId)) || review.biddingName || '',
    // 是否该标书最新一轮：只有最新一轮可「重新发起」
    isLatestRound: !!latest && latest.id === review.id,
    currentNode: node?.node || '',
    currentReviewer: node?.reviewer || '',
    currentReviewerId: node?.reviewerId ?? null,
    // 按登录会话派生的操作许可（前端只管显隐，服务端动作内再校验一次）：
    // 登录账号编号与人员档案编号不同源，前端拿账号编号比申请人会认错人
    withdrawAllowed: isMe(review.applicantId, review.applicant) || isSuperAdmin()
  }
}

/** 时间文本归一为 YYYY-MM-DD 供区间比较（兼容存量 toLocaleString 的 2026/9/1 形态） */
function toDateKey(text) {
  const m = String(text || '').match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return ''
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/** 审核记录审计名称：项目名 + 审核轮次 */
function reviewAuditName(review) {
  return `${review.biddingName}-审核V${review.reviewVersion}`
}

/**
 * 审核记录「改动前」快照：节点也拷一层
 *
 * reviewFlow 的节点是原地改写的（handleReviewNodeMock 赋 node.status/comment/handledAt，
 * withdrawReviewMock 全节点重置），而 `{ ...review }` 只拷顶层、reviewFlow 仍是同一批对象
 * ——快照会被紧随其后的改动同步污染，拿去 diff 等于自己跟自己比，恒等于「无变化」。
 * 今天没出错只因 reviewFlow 未登记进 registerEntityFields，而 diffFields 只遍历
 * after 里已登记的键；哪天登记了这里就会静默给出「无变化」。
 * 四个写端点一律走这里，不按「本函数有没有原地改节点」区别对待——混用两种写法的话，
 * 读代码的人得通读整个函数才能确认哪种是对的
 */
function snapshotReview(review) {
  return {
    ...review,
    reviewFlow: Array.isArray(review.reviewFlow)
      ? review.reviewFlow.map((n) => ({ ...n }))
      : review.reviewFlow
  }
}

/** 标书审核列表 */
export function getDocReviewListMock(params = {}) {
  const {
    biddingId,
    biddingName,
    docName,
    reviewType,
    reviewStatus,
    applicant,
    startTime,
    endTime,
    pendingMine,
    page = 1,
    pageSize = 20
  } = params || {}
  // 先派生再筛选：项目名按 biddingId 实时反查，筛选必须基于派生后的名称
  let list = mockDocReviews.filter((r) => canAccessBiddingData(r.biddingId)).map(enrichReview)
  if (biddingId) list = list.filter((r) => r.biddingId === Number(biddingId))
  if (biddingName) list = list.filter((r) => (r.biddingName || '').includes(biddingName))
  if (docName) list = list.filter((r) => (r.docName || '').includes(docName))
  if (reviewType) list = list.filter((r) => r.reviewType === reviewType)
  if (reviewStatus) list = list.filter((r) => r.reviewStatus === reviewStatus)
  if (applicant) list = list.filter((r) => (r.applicant || '').includes(applicant))
  // 按日期归一后比较（含起止当日）：存量运行时值可能是「2026/9/4 1:23:45」斜杠不补零形态
  if (startTime) {
    list = list.filter((r) => {
      const k = toDateKey(r.submitTime)
      return !!k && k >= toDateKey(startTime)
    })
  }
  if (endTime) {
    list = list.filter((r) => {
      const k = toDateKey(r.submitTime)
      return !!k && k <= toDateKey(endTime)
    })
  }
  // 待本人审核：当前激活节点的审核人是登录人。按 reviewerId 匹配而非姓名，
  // 姓名匹配会在档案改名后静默失效
  // 只认 mock 侧登录人，不采信查询参数 operatorId：传别人的编号就能窥见他人待办
  if (pendingMine) {
    const myId = currentUser().id
    list = list.filter((r) => {
      const node = activeNodeOf(r)
      return node && myId != null && node.reviewerId === Number(myId)
    })
  }
  return paginate(list, page, pageSize)
}

/** 当前登录人是否为某人（档案编号齐全时按编号比，否则按姓名比） */
function isMe(id, name) {
  const me = currentUser()
  if (id != null && me.id != null) return Number(id) === Number(me.id)
  return !!name && name === me.name
}

/**
 * 新建一轮标书审核记录（仅供制作侧「提交审核」内部调用）
 * 不对外开放通用新增接口：审核轮次只能由提交审核 / 重新发起两个动作产生
 */
function addDocReviewMock(data) {
  const now = nowDateTime()
  const newItem = {
    id: takeDocReviewId(),
    biddingId: data.biddingId ?? null,
    biddingName: data.biddingName || '',
    makingId: data.makingId ?? null,
    docName: data.docName || '',
    reviewVersion: data.reviewVersion ?? 1,
    // 节点初始化：首节点激活，其余置「未开始」，保证激活节点在数据上唯一
    reviewFlow: (data.reviewFlow || []).map((n, i) => ({
      ...n,
      nodeOrder: n.nodeOrder ?? i + 1,
      status: n.status || (i === 0 ? '待审核' : '未开始'),
      comment: n.comment || '',
      handledAt: n.handledAt || null
    })),
    reviewType: data.reviewType || '内部审核',
    submitTime: data.submitTime || null,
    planDate: data.planDate || null,
    actualDate: data.actualDate || null,
    reviewStatus: data.reviewStatus || '待审核',
    // 四个校验字段由审核人在审核时填写，新建时一律初始值
    formatCheckStatus: data.formatCheckStatus || '未校验',
    formatIssues: data.formatIssues || '',
    requiredCheckStatus: data.requiredCheckStatus || '未校验',
    missingList: data.missingList || '',
    reviewSummary: data.reviewSummary || '',
    attachments: data.attachments || [],
    rejectReason: data.rejectReason || '',
    reReviewCount: data.reReviewCount ?? 0,
    applicant: data.applicant || '',
    creatorName: currentUser().name,
    // 申请人 id 与姓名成对落库：未显式传入时按姓名反查用户档案（查不到为 null）
    applicantId: data.applicantId ?? getUserIdByNameMock(data.applicant),
    finalReviewer: data.finalReviewer || '',
    remark: data.remark || '',
    createTime: now,
    updateTime: now
  }
  mockDocReviews.unshift(newItem)
  recordAudit({
    entityType: 'bidDocReview',
    entityId: newItem.biddingId,
    entityName: `${newItem.biddingName}-审核V${newItem.reviewVersion}`,
    action: 'create',
    // 审核轮次只能由制作侧「提交审核」产生（重新发起另记，见 resubmitReviewMock）
    createMethod: '标书制作提交审核',
    summary: `新建标书审核（${newItem.reviewType} V${newItem.reviewVersion}）`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: newItem
  })
  return newItem
}

// 通用的修改 / 删除接口已删除：修改接口能直接改审核状态与节点流转，绕过全部审核规则；
// 审核状态只由处理节点 / 撤回 / 重新发起这几个动作推进

/**
 * 审核节点处理（通过 / 驳回）
 * @param {object} payload 见 HandleReviewPayload
 */
export function handleReviewNodeMock(payload = {}) {
  // 操作人由服务端从登录会话取，请求体里的 operatorId 不参与判定
  const { id, nodeOrder, result } = payload
  const index = mockDocReviews.findIndex((r) => r.id === Number(id))
  if (index === -1) throw new Error('标书审核记录不存在')
  const review = mockDocReviews[index]
  assertBiddingDataAccess(review.biddingId, '标书审核')
  assertBiddingEditable(review.biddingId)
  // 在途口径含「待审核」（无人处理过）与「审核中」（已有节点通过），两者都可继续处理
  if (review.reviewStatus !== '待审核' && review.reviewStatus !== '审核中') {
    throw new Error('该审核记录已结束，不可再处理')
  }

  const nodes = Array.isArray(review.reviewFlow) ? review.reviewFlow : []
  const node = nodes.find((n) => n.nodeOrder === Number(nodeOrder))
  if (!node) throw new Error('审核节点不存在')
  // 并发保护：只有处于「待审核」的节点可被处理，模拟服务端的乐观锁条件
  if (node.status !== '待审核') throw new Error('该节点已被处理，请刷新后重试')
  // 当前人须是本节点审核人，超级管理员可代审；节点没有审核人时只有超级管理员可处理
  let handler
  try {
    handler = assertApprover({ id: node.reviewerId, name: node.reviewer })
  } catch {
    throw new Error('您不是当前节点的审核人')
  }
  if (result !== '通过' && result !== '驳回') throw new Error('审核结论无效')
  if (result === '驳回' && !payload.rejectReason) throw new Error('驳回时必须填写驳回原因')
  // 校验结果口径（前端下拉已按结论过滤，服务端再拦一层，不信任前端）
  const fcs = payload.formatCheckStatus || ''
  const rcs = payload.requiredCheckStatus || ''
  // 通过时两项校验结果必填：留空会沿用记录上的「未校验」初始值，等于未校验就定稿
  if (result === '通过' && (!fcs || !rcs)) {
    throw new Error('结论为通过时，格式校验与必填项校验结果必须填写')
  }
  if (fcs === '未校验' || rcs === '未校验') {
    throw new Error('「未校验」是记录初始态，不可作为审核结论提交')
  }
  if (result === '通过' && (fcs === '不通过' || rcs === '不通过')) {
    throw new Error('结论为通过时，格式校验与必填项校验不可为「不通过」')
  }
  if (fcs === '不通过' && !payload.formatIssues) {
    throw new Error('格式校验不通过时必须填写格式校验问题清单')
  }
  if (rcs === '不通过' && !payload.missingList) {
    throw new Error('必填项校验不通过时必须填写缺漏必填项清单')
  }
  // 取快照必须在改 node 之前：下面几行就地改写节点状态
  const before = snapshotReview(review)
  const now = nowDateTime()
  // 实际完成是纯日期（YYYY-MM-DD，与种子及列表列格式一致）。
  // 取本地日期：toISOString 按 UTC，北京时间 0~8 点会落成前一天
  const today = todayDate()
  node.status = result === '通过' ? '通过' : '驳回'
  node.comment = payload.comment || ''
  node.handledAt = now

  // 四个校验字段与审核意见由审核人本次填写，落在审核记录上
  const patch = {
    formatCheckStatus: payload.formatCheckStatus || review.formatCheckStatus,
    formatIssues: payload.formatIssues ?? review.formatIssues,
    requiredCheckStatus: payload.requiredCheckStatus || review.requiredCheckStatus,
    missingList: payload.missingList ?? review.missingList,
    reviewSummary: payload.reviewSummary ?? review.reviewSummary
  }

  if (result === '驳回') {
    patch.reviewStatus = '已驳回'
    patch.rejectReason = payload.rejectReason
    patch.actualDate = today
    // 驳回后其余节点保持「未开始」不再流转，整轮由 reviewStatus 收口——
    // 无需对节点做任何写入。原先这里有一句 filter(status === '未开始') 再赋值 '未开始'
    // 的空操作，赋值前后同值、无任何效果，随本次拆分一并删除
  } else {
    const next = nodes
      .filter((n) => n.status === '未开始')
      .sort((a, b) => a.nodeOrder - b.nodeOrder)[0]
    if (next) {
      // 串行流转：把下一节点置为待审核，激活节点始终唯一。
      // 整体状态转「审核中」——已有节点作出结论，与无人处理过的「待审核」区分
      next.status = '待审核'
      patch.reviewStatus = '审核中'
    } else {
      patch.reviewStatus = '已通过'
      patch.finalReviewer = node.reviewer || ''
      patch.actualDate = today
    }
  }

  mockDocReviews[index] = { ...review, ...patch, updateTime: now }
  // 一条日志同时写明「节点 + 结论 + 意见 + 版本」与字段前后值（审核状态/校验结果/驳回原因等）
  const opinion = [
    node.comment && `审核意见：${node.comment}`,
    result === '驳回' && `驳回原因：${payload.rejectReason}`
  ]
    .filter(Boolean)
    .join('，')
  const flowTail =
    patch.reviewStatus === '审核中'
      ? `，流转至「${nodes.find((n) => n.status === '待审核')?.node || ''}」`
      : patch.reviewStatus === '已通过'
        ? '，本轮审核通过'
        : ''
  recordAudit({
    entityType: 'bidDocReview',
    entityId: review.biddingId,
    entityName: reviewAuditName(review),
    action: 'action',
    operator: handler,
    summary: `标书审核「${node.node}」${result}（V${review.reviewVersion}）${opinion ? `，${opinion}` : ''}${flowTail}`,
    before,
    after: patch
  })
  return true
}

/** 申请人撤回在途审核：保留已完成节点记录，将当前及后续节点标记为未开始。 */
export function withdrawReviewMock(id, data = {}) {
  const index = mockDocReviews.findIndex((r) => r.id === Number(id))
  if (index === -1) throw new Error('标书审核记录不存在')
  const review = mockDocReviews[index]
  assertBiddingDataAccess(review.biddingId, '标书审核')
  assertBiddingEditable(review.biddingId)
  // 只允许申请人本人或超级管理员撤回（操作人取登录会话）
  if (!isMe(review.applicantId, review.applicant) && !isSuperAdmin()) {
    throw new Error('仅申请人本人或管理员可撤回')
  }
  if (!['待审核', '审核中'].includes(review.reviewStatus)) {
    throw new Error('仅审批中的审核记录可撤回')
  }
  const nodes = Array.isArray(review.reviewFlow) ? review.reviewFlow : []
  // 取快照必须在结束当前节点之前；已完成节点及审批意见保留供追溯。
  const before = snapshotReview(review)
  const now = nowDateTime()
  let activeSeen = false
  nodes.forEach((n) => {
    if (n.status === '待审核' || n.status === '审核中') activeSeen = true
    if (activeSeen) {
      n.status = '未开始'
      n.comment = ''
      n.handledAt = null
    }
  })
  const patch = {
    reviewStatus: '已撤回',
    submitTime: review.submitTime || null,
    remark: data.remark ?? review.remark
  }
  mockDocReviews[index] = { ...review, ...patch, updateTime: now }
  recordAudit({
    entityType: 'bidDocReview',
    entityId: review.biddingId,
    entityName: reviewAuditName(review),
    action: 'action',
    operator: currentUser().name,
    summary: `撤回标书审核（V${review.reviewVersion}）`,
    before,
    after: patch
  })
  return true
}

/** 整改后重新发起审核：新开一轮独立记录，审核版本 +1，节点沿用原流程重置 */
export function resubmitReviewMock(id, data = {}) {
  const source = mockDocReviews.find((r) => r.id === Number(id))
  if (!source) throw new Error('标书审核记录不存在')
  assertBiddingDataAccess(source.biddingId, '标书审核')
  // 送审属标书写入：立项审批在途同样不可写（与新建/编辑标书同一守卫）
  assertBiddingWritable(source.biddingId)
  // 与 submitMakingReviewMock 同口径：已作废/作废审批中的标书不再送审
  const voidState = deriveVoidState('making', source.makingId).voidStatus
  if (voidState !== '正常') throw new Error(`该标书${voidState}，不可重新发起审核`)
  // 与 submitMakingReviewMock 同口径按最新一轮判：只看传入那条的话，对已驳回的旧轮次
  // 反复调用会绕过「已有在途」拦截，一份标书同时冒出多条待审核轮次
  const latest = latestReviewOf(source.makingId)
  if (latest && (latest.reviewStatus === '待审核' || latest.reviewStatus === '审核中')) {
    throw new Error('该标书已有在途审核，不可重复发起')
  }
  if (latest && latest.id !== source.id) {
    throw new Error('仅可对该标书最新一轮审核重新发起')
  }
  // 只有已驳回 / 已撤回的轮次可重新发起：已通过的轮次不可重新发起
  if (source.reviewStatus !== '已驳回' && source.reviewStatus !== '已撤回') {
    throw new Error('仅已驳回或已撤回的审核轮次可重新发起')
  }

  const now = nowDateTime()
  const nodes = (Array.isArray(source.reviewFlow) ? source.reviewFlow : []).map((n, i) => ({
    ...n,
    // 首节点激活，其余「未开始」——与新建审核的节点初始化口径一致
    status: i === 0 ? '待审核' : '未开始',
    comment: '',
    handledAt: null
  }))
  const newItem = {
    ...source,
    id: takeDocReviewId(),
    reviewVersion: (source.reviewVersion ?? 1) + 1,
    // 种子轮次无 applicantId，沿用时按姓名补齐
    applicantId: source.applicantId ?? getUserIdByNameMock(source.applicant),
    creatorName: currentUser().name,
    reviewFlow: nodes,
    submitTime: now,
    planDate: data.planDate || source.planDate,
    actualDate: null,
    reviewStatus: '待审核',
    formatCheckStatus: '未校验',
    formatIssues: '',
    requiredCheckStatus: '未校验',
    missingList: '',
    reviewSummary: '',
    rejectReason: '',
    // 重审次数只在「被驳回后重新发起」时累加；撤回没有任何节点作出结论，不算一次重审
    reReviewCount: (source.reReviewCount ?? 0) + (source.reviewStatus === '已驳回' ? 1 : 0),
    remark: data.remark ?? '',
    createTime: now,
    updateTime: now
  }
  mockDocReviews.unshift(newItem)
  // 新开一轮即新建一条审核记录：记 create 日志并写明由哪一轮重新发起
  recordAudit({
    entityType: 'bidDocReview',
    entityId: newItem.biddingId,
    entityName: reviewAuditName(newItem),
    action: 'create',
    // 操作人取当前登录人（缺省）：申请人是审核单上的业务角色，点「重新发起」的未必是他
    createMethod: '重新发起审核',
    summary: `${source.reviewStatus === '已驳回' ? '整改后' : '撤回后'}重新发起标书审核 V${newItem.reviewVersion}（上一轮 V${source.reviewVersion} ${source.reviewStatus}）`,
    data: newItem
  })
  return newItem
}

/**
 * 制作侧提交审核：生成一轮独立审核记录
 * @param {number} id 制作记录 id
 * @param {object} data 审核类型 / 审核流程节点 / 计划完成 / 提交说明
 */
export function submitMakingReviewMock(id, data = {}) {
  const making = mockMakings.find((m) => m.id === Number(id))
  if (!making) throw new Error('标书制作记录不存在')
  assertBiddingDataAccess(making.biddingId, '标书审核')
  assertBiddingWritable(making.biddingId)
  // 已作废/作废审批中的标书不再送审（作废状态见 biddingVoid.store）
  const { voidStatus } = deriveVoidState('making', making.id)
  if (voidStatus !== '正常') throw new Error(`该标书${voidStatus}，不可提交审核`)
  const latest = latestReviewOf(making.id)
  if (latest && (latest.reviewStatus === '待审核' || latest.reviewStatus === '审核中')) {
    throw new Error('该标书已有在途审核，不可重复提交')
  }
  const nodes = Array.isArray(data.reviewFlow) ? data.reviewFlow : []
  if (!nodes.length) throw new Error('请至少配置一个审核节点')

  const now = nowDateTime()
  // 审核版本沿最新一轮递增：被驳回后再次提交即第二轮，与 resubmitReviewMock 口径一致
  const newItem = addDocReviewMock({
    biddingId: making.biddingId,
    biddingName: making.biddingName,
    makingId: making.id,
    docName: making.docName,
    reviewVersion: (latest?.reviewVersion ?? 0) + 1,
    reviewFlow: nodes,
    reviewType: data.reviewType || '内部审核',
    submitTime: now,
    planDate: data.planDate || making.planDate,
    reviewStatus: '待审核',
    attachments: making.attachments || [],
    applicant: making.owner || '',
    // 制作记录只存负责人姓名（无 ownerId 字段），按姓名反查用户 id 成对落库
    applicantId: getUserIdByNameMock(making.owner),
    // 被驳回后再提交算一次重审；从未审过或上轮撤回都不算
    reReviewCount: (latest?.reReviewCount ?? 0) + (latest?.reviewStatus === '已驳回' ? 1 : 0),
    remark: data.remark || ''
  })
  recordAudit({
    entityType: 'bidDocMaking',
    entityId: making.biddingId,
    entityName: making.docName || making.biddingName,
    action: 'action',
    // 操作人取当前登录人（缺省）：制作负责人是业务角色，点「提交审核」的未必是他
    summary: `提交标书审核（${newItem.reviewType} V${newItem.reviewVersion}）`,
    changes: [
      { field: 'reviewStatus', label: '审核状态', before: '', after: '待审核' },
      { field: 'reviewType', label: '审核类型', before: '', after: newItem.reviewType },
      { field: 'reviewVersion', label: '审核版本', before: '', after: `V${newItem.reviewVersion}` },
      {
        field: 'reviewFlow',
        label: '审核节点',
        before: '',
        after: nodes.map((n) => `${n.node || n.name || ''}（${n.reviewer || ''}）`).join(' → ')
      },
      ...(newItem.remark
        ? [{ field: 'remark', label: '备注', before: '', after: newItem.remark }]
        : [])
    ]
  })
  return newItem
}

// 计划完成提醒：待审核/审核中且填了计划完成时间的审核轮次，派给当前节点审核人，截止计划完成日 18:00；
// 审核结束、所属标书已作废或作废审批中、所属项目已作废的不提醒
bindPlanReminder({
  sourceType: 'bidDocReview',
  records: () => mockDocReviews,
  spec: (r) => {
    if (!['待审核', '审核中'].includes(r.reviewStatus) || r.actualDate || !r.planDate) return null
    if (deriveVoidState('making', r.makingId).voidStatus !== '正常') return null
    if (getBiddingStatus(r.biddingId) === '项目作废') return null
    const node = activeNodeOf(r)
    if (!node?.reviewer) return null
    return {
      deadline: r.planDate,
      assigneeId: node.reviewerId ?? null,
      assigneeName: node.reviewer,
      content: `标书「${r.docName}」${node.node}计划于 ${r.planDate} 审核完成，请按期处理`,
      project: r.biddingName,
      path: '/bidding/list',
      targetId: r.biddingId
    }
  }
})
