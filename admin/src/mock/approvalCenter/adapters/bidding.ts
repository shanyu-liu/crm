// @ts-nocheck
/**
 * 审批中心适配器：招投标立项审批 / 标书审核 / 招投标子记录作废
 * - 立项：待我审批按当前节点 approverId（超管可代审）
 * - 标书审核：按激活节点 reviewerId 判定；终审需录入格式/必填项校验结论，快速通过会留下「未校验」的
 *   矛盾记录，故 handleable=false 不给行内通过/批量通过，由审批单抽屉打开审核处理表单提交
 * - 作废：审批人固定超管，业务处理 approveVoidMock 按 assertApprover 再校验一次
 */
import {
  getInitApprovalListMock,
  handleInitApprovalMock,
  withdrawInitApprovalMock
} from '../../biddingInitApproval'
import { mockDocReviews } from '../../data/bidDocument.seed'
import { mockVoidApplies, VOID_CATEGORY } from '../../data/biddingVoid.store'
import { mockBiddingResultSubmissions } from '../../data/biddingResultApproval.store'
import {
  approveVoidMock,
  approveBiddingResultSubmissionMock,
  withdrawBiddingResultSubmissionMock,
  withdrawVoidMock,
  getBiddingNameByIdMock,
  getBiddingDetailMock
} from '../../bidding'
import { withdrawReviewMock } from '../../bidDocReview.mock'
import { runAsApproverOf } from '../../currentDataScope'
import {
  makeTask,
  assertAdmin,
  resultText,
  submitStep,
  stepResult,
  singleStep,
  normalizeTime,
  isMyApplication,
  isMyHandlerId
} from '../shared'
import {
  opportunityRelated,
  bidDocRelated,
  voidRelated,
  biddingRelated,
  customerRelated
} from '../related'

const INIT_STATUS = {
  已提交: '待审批',
  审批中: '待审批',
  审批通过: '已通过',
  已驳回: '已驳回',
  已撤回: '已撤回'
}
const REVIEW_STATUS = {
  待审核: '待审批',
  审核中: '待审批',
  已通过: '已通过',
  已驳回: '已驳回',
  已撤回: '已撤回'
}
const VOID_STATUS = { 审批中: '待审批', 已通过: '已通过', 已驳回: '已驳回', 已撤回: '已撤回' }
const RESULT_SUBMIT_STATUS = {
  审批中: '待审批',
  已通过: '已通过',
  已驳回: '已驳回',
  已撤回: '已撤回'
}

/** 作废审批的业务详情落到被作废对象所属的项目标签。 */
const VOID_DETAIL_TAB = {
  document: 'document',
  making: 'bidDocument',
  result: 'result',
  competitor: 'competitor',
  challenge: 'review',
  review: 'review',
  improvement: 'review'
}

/** 立项审批任务 */
export function listBiddingInitTasks(op) {
  return getInitApprovalListMock({ page: 1, pageSize: 100000 }).list.map((r) => {
    const pending = r.status === '已提交' || r.status === '审批中'
    const mine =
      op.id != null && r.currentApproverId != null && (op.id === r.currentApproverId || op.isAdmin)
    return {
      ...makeTask({
        sourceType: 'biddingInit',
        sourceId: r.id,
        typeName: '立项审批',
        title: r.biddingName,
        applicantName: r.submitter,
        applicantId: r.submitterId,
        submitTime: r.submitTime,
        currentNode: pending ? `${r.currentNode}（${r.currentApprover}）` : '',
        status: INIT_STATUS[r.status] || '待审批',
        handleable: pending && mine,
        path: `/bidding/list?detailId=${r.biddingId}`,
        bizTarget: { type: 'bidding', id: Number(r.biddingId), tab: 'approval' },
        summary: r.customerName,
        customerId: r.customerId,
        customerName: r.customerName,
        customerGrade: r.customerGrade
      }),
      _pending: pending && mine,
      // 任一已处理节点的处理人编号是我即算我已审批（代审记的是代审人本人编号），不按姓名
      _handled: r.nodes.some(
        (n) => (n.result === '通过' || n.result === '退回') && isMyHandlerId(n.handlerId, op)
      ),
      _initiated: isMyApplication(r.submitterId, op)
    }
  })
}

/** 标书审核任务（只读汇总 + 跳转处理） */
export function listBidDocReviewTasks(op) {
  return mockDocReviews.map((r) => {
    const nodes = Array.isArray(r.reviewFlow) ? r.reviewFlow : []
    const active = nodes.find((n) => n.status === '待审核')
    const pending = (r.reviewStatus === '待审核' || r.reviewStatus === '审核中') && !!active
    return {
      ...makeTask({
        sourceType: 'bidDocReview',
        sourceId: r.id,
        typeName: '标书审核',
        title: `${r.docName} V${r.reviewVersion}`,
        applicantName: r.applicant,
        applicantId: r.applicantId,
        // 已撤回轮次 submitTime 为空，回落创建时间
        submitTime: r.submitTime || r.createTime,
        currentNode: pending ? `${active.node}（${active.reviewer}）` : '',
        status: REVIEW_STATUS[r.reviewStatus] || '待审批',
        handleable: false,
        path: `/bidding/list?detailId=${r.biddingId}`,
        bizTarget: { type: 'bidding', id: Number(r.biddingId), tab: 'bidDocument' },
        summary: getBiddingNameByIdMock(r.biddingId) || r.biddingName
      }),
      _pending: pending && op.id != null && active.reviewerId === op.id,
      _handled: nodes.some(
        (n) =>
          (n.status === '通过' || n.status === '驳回') && op.id != null && n.reviewerId === op.id
      ),
      _initiated: isMyApplication(r.applicantId, op)
    }
  })
}

/** 作废审批任务 */
export function listBiddingVoidTasks(op) {
  return mockVoidApplies.map((a) => {
    const pending = a.status === '审批中'
    const isFee = a.targetType === 'fee'
    return {
      ...makeTask({
        sourceType: 'biddingVoid',
        sourceId: a.id,
        typeName: VOID_CATEGORY[a.targetType] || '作废审批',
        title: a.targetLabel,
        applicantName: a.applicant,
        applicantId: a.applicantId,
        submitTime: a.applyTime,
        currentNode: pending ? `作废审批（${a.approver}）` : '',
        status: VOID_STATUS[a.status] || '待审批',
        handleable: pending && op.isAdmin,
        path: isFee ? '/bidding/fee' : `/bidding/list?detailId=${a.biddingId}`,
        bizTarget: isFee
          ? { type: 'biddingFee', id: Number(a.targetId), tab: 'approval' }
          : {
              type: 'bidding',
              id: Number(a.biddingId),
              tab: VOID_DETAIL_TAB[a.targetType] || 'document'
            },
        summary: `原因：${a.reason}`
      }),
      _pending: pending && op.isAdmin,
      // 只按处理人编号认人（代审记代审人本人编号）；缺编号的不算任何人已审批
      _handled: !pending && isMyHandlerId(a.handlerId, op),
      _initiated: isMyApplication(a.applicantId, op)
    }
  })
}

/** 开标结果提交审批任务。 */
export function listBiddingResultSubmitTasks(op) {
  return mockBiddingResultSubmissions.map((a) => {
    const pending = a.status === '审批中'
    return {
      ...makeTask({
        sourceType: 'biddingResultSubmit',
        sourceId: a.id,
        typeName: '开标结果',
        title: a.targetLabel,
        applicantName: a.applicant,
        applicantId: a.applicantId,
        submitTime: a.applyTime,
        currentNode: pending ? `结果审批（${a.approver}）` : '',
        status: RESULT_SUBMIT_STATUS[a.status] || '待审批',
        handleable: pending && op.isAdmin,
        path: `/bidding/list?detailId=${a.biddingId}`,
        bizTarget: { type: 'bidding', id: Number(a.biddingId), tab: 'result' },
        summary: `${a.resultId == null ? '新增结果' : '修改结果'}：${a.snapshot?.resultStatus || ''}`
      }),
      _pending: pending && op.isAdmin,
      _handled: !pending && isMyHandlerId(a.handlerId, op),
      _initiated: isMyApplication(a.applicantId, op)
    }
  })
}

/** 立项审批单详情：项目立项信息 + 串行节点记录 */
export function biddingInitDetail(sourceId) {
  const r = getInitApprovalListMock({ page: 1, pageSize: 100000 }).list.find(
    (x) => x.id === Number(sourceId)
  )
  if (!r) return null
  // 审批人查看项目、来源商机、所属客户不受负责人数据范围限制
  const ids = r.nodes.map((n) => n.approverId)
  const bidding = runAsApproverOf(ids, () => safeBidding(r.biddingId))
  return {
    serialNo: r.serialNo,
    // 立项提交的是项目基本信息表（BiddingInfoEdit · basic_info 编排）
    form: bidding ? { kind: 'bidding', entity: bidding } : null,
    related: runAsApproverOf(ids, () => [
      ...opportunityRelated(bidding),
      ...customerRelated(bidding?.customerId)
    ]),
    history: [
      submitStep(r.submitter, r.submitTime, '提交立项审批'),
      ...r.nodes.map((n) => ({
        node: n.nodeName,
        operator: n.handler || n.approverName,
        result: stepResult(n.result, n.result === '审批中'),
        comment: n.comment,
        time: normalizeTime(n.time)
      }))
    ]
  }
}

/** 标书审核单详情：审核轮次信息 + 节点记录 */
export function bidDocReviewDetail(sourceId) {
  const r = mockDocReviews.find((x) => x.id === Number(sourceId))
  if (!r) return null
  const nodes = Array.isArray(r.reviewFlow) ? r.reviewFlow : []
  return {
    serialNo: `V${r.reviewVersion}`,
    // 提交标书审核表（SubmitReviewDrawer）：标书/项目/审核类型/计划完成/提交说明 + 审核节点
    // 项目名称读取时反查（种子存的是提交时快照，项目改名后与所属项目块不一致）
    form: {
      kind: 'bidDocReview',
      entity: {
        ...r,
        reviewFlow: nodes,
        biddingName: getBiddingNameByIdMock(r.biddingId) || r.biddingName
      }
    },
    related: [...bidDocRelated(r), ...biddingRelated(r.biddingId)],
    history: [
      submitStep(r.applicant, r.submitTime || r.createTime, '提交标书审核'),
      ...nodes.map((n) => ({
        node: n.node,
        operator: n.reviewer,
        result: stepResult(n.status, n.status === '待审核'),
        comment: n.comment,
        time: normalizeTime(n.handledAt)
      }))
    ]
  }
}

/** 作废审批单详情：作废对象与原因 */
export function biddingVoidDetail(sourceId) {
  const a = mockVoidApplies.find((x) => x.id === Number(sourceId))
  if (!a) return null
  return {
    // 申请作废弹窗（VoidApprovalDialog apply 模式）：作废对象 + 作废原因
    form: {
      kind: 'biddingVoid',
      entity: {
        category: VOID_CATEGORY[a.targetType],
        targetLabel: a.targetLabel,
        biddingName: getBiddingNameByIdMock(a.biddingId),
        reason: a.reason
      }
    },
    related: [...voidRelated(a), ...biddingRelated(a.biddingId)],
    history: [
      submitStep(a.applicant, a.applyTime, '申请作废'),
      singleStep('作废审批', a.status, '审批中', a.handler || a.approver, a.comment, a.handleTime)
    ]
  }
}

/** 开标结果提交详情：使用提交快照回显，避免审批期间项目数据变化影响审批内容。 */
export function biddingResultSubmitDetail(sourceId) {
  const a = mockBiddingResultSubmissions.find((x) => x.id === Number(sourceId))
  if (!a) return null
  const withdrawn = a.status === '已撤回'
  return {
    serialNo: `BRS-${String(a.id).padStart(4, '0')}`,
    form: {
      kind: 'biddingResultSubmit',
      entity: { ...a.snapshot, biddingName: a.biddingName, targetLabel: a.targetLabel }
    },
    related: biddingRelated(a.biddingId),
    history: [
      submitStep(a.applicant, a.applyTime, a.targetLabel),
      // 工作台会统一追加「申请人撤回」节点；来源历史把原审批节点留作未开始，避免重复展示撤回动作。
      singleStep(
        '结果审批',
        withdrawn ? '审批中' : a.status,
        '审批中',
        withdrawn ? '' : a.handler || a.approver,
        withdrawn ? '' : a.comment,
        withdrawn ? null : a.handleTime
      )
    ]
  }
}

/** 取项目详情，项目已删时返回 null（详情接口查不到会抛错） */
function safeBidding(id) {
  try {
    return getBiddingDetailMock(Number(id))
  } catch {
    return null
  }
}

/**
 * 处理立项审批：节点审批人/状态/意见由业务侧校验，处理人取当前登录人
 * 工作台请求带的 operatorId 只用来先行拦截「请求方不是本节点审批人」，不作为放行依据
 */
export function handleBiddingInitTask(sourceId, action, comment, op) {
  const task = getInitApprovalListMock({ page: 1, pageSize: 100000 }).list.find(
    (r) => r.id === Number(sourceId)
  )
  if (task && op.id != null && !op.isAdmin && op.id !== task.currentApproverId) {
    throw new Error(`当前节点「${task.currentNode}」仅指定审批人可处理`)
  }
  return handleInitApprovalMock({ id: Number(sourceId), result: resultText(action), comment })
}

export function withdrawBiddingInitTask(sourceId, op) {
  return withdrawInitApprovalMock(Number(sourceId), op.id)
}

/** 处理作废审批：按申请 id 反查作废对象后调业务处理 */
export function handleBiddingVoidTask(sourceId, action, comment, op) {
  assertAdmin(op)
  const apply = mockVoidApplies.find((a) => a.id === Number(sourceId))
  if (!apply) throw new Error('作废申请不存在')
  if (apply.status !== '审批中') throw new Error('该审批已被处理')
  return approveVoidMock({
    targetType: apply.targetType,
    targetId: apply.targetId,
    pass: action === 'approve',
    comment
  })
}

/** 工作台直接处理开标结果提交审批。 */
export function handleBiddingResultSubmitTask(sourceId, action, comment, op) {
  assertAdmin(op)
  return approveBiddingResultSubmissionMock(sourceId, action, comment)
}

export function withdrawBidDocReviewTask(sourceId, op) {
  return withdrawReviewMock(Number(sourceId), { operatorId: op.id })
}

export function withdrawBiddingVoidTask(sourceId, op) {
  const apply = mockVoidApplies.find((a) => a.id === Number(sourceId))
  if (!apply) throw new Error('作废申请不存在')
  return withdrawVoidMock(apply.targetType, apply.targetId, op.id)
}

export function withdrawBiddingResultSubmitTask(sourceId, op) {
  return withdrawBiddingResultSubmissionMock(sourceId, op.id)
}
