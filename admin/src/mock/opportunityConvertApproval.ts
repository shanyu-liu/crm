// @ts-nocheck
/** 商机转招投标审批：单节点审批，审批通过后才进入招投标立项分配列表。 */
import { recordAudit, getAuditOperator, getAuditOperatorId } from './auditLog'
import { nowDateTime } from '@/utils/dataprocess/format'
import { isOpportunityConvertLocked } from '@/utils/convertApproval'
import { getNodeApprover } from './approverConfig'
import { assertApprover, currentUser, isSuperAdmin } from './currentUser'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'
import { getUserNameByIdMock, backfillHandlerIdsByUniqueName } from './organization'

/**
 * 种子申请单提交人取商机负责人，编号与姓名成对：撤回只按编号认人且要过商机数据范围。
 * 负责人不在档案里时回落超级管理员；不按姓名反查编号（重名会认错人）
 */
function seedSubmitterOf(opportunity) {
  const name = opportunity?.ownerId != null ? getUserNameByIdMock(opportunity.ownerId) : ''
  return name
    ? { submitter: name, submitterId: Number(opportunity.ownerId) }
    : { submitter: '超级管理员', submitterId: 1 }
}

const FLOW_KEY = 'opportunityConvert'
const NODE_NAME = '商机转招投标审批'
export const OPPORTUNITY_CONVERT_APPROVAL_ID_BASE = 695000
const STATUS_TO_FLOW = {
  审批中: '审批中',
  审批通过: '审批通过',
  已驳回: '已退回',
  已撤回: '已撤回'
}
// 重新提交时日志前缀：驳回、撤回后再次提交分别留痕
const RESUBMIT_PREFIX = {
  已驳回: '驳回后重新提交',
  已撤回: '撤回后重新提交'
}
const STATUS_TO_RESULT = {
  审批中: '审批中',
  审批通过: '通过',
  已驳回: '退回',
  已撤回: '撤回'
}

let adapter = null
// 默认审批样本：覆盖工作台待审批、已通过和已驳回三种视角；申请单仍由本模块作为唯一数据源。
// 下方 submitter / submitterId 只是占位，注册商机适配器时统一改写为所转商机的负责人（seedSubmitterOf）
const requests = [
  {
    id: 1,
    serialNo: 'SJZB-0001',
    opportunityId: 1,
    submitter: '张伟',
    submitterId: 2,
    submitTime: '2026-07-01 09:30:00',
    status: '审批中',
    approverId: 1,
    approverName: '超级管理员',
    handler: '',
    comment: '',
    handleTime: null
  },
  {
    id: 2,
    serialNo: 'SJZB-0002',
    opportunityId: 10,
    submitter: '陈杰',
    submitterId: 3,
    submitTime: '2026-06-15 10:20:00',
    status: '审批通过',
    approverId: 1,
    approverName: '超级管理员',
    handler: '超级管理员',
    comment: '项目预算和投标范围符合要求',
    handleTime: '2026-06-15 16:10:00'
  },
  {
    id: 3,
    serialNo: 'SJZB-0003',
    opportunityId: 9,
    submitter: '李慧敏',
    submitterId: 4,
    submitTime: '2026-06-28 14:00:00',
    status: '已驳回',
    approverId: 1,
    approverName: '超级管理员',
    handler: '超级管理员',
    comment: '请补充投标范围和成本测算依据',
    handleTime: '2026-06-28 17:30:00'
  },
  {
    id: 4,
    serialNo: 'SJZB-0004',
    // 商机 4 作为转招投标「审批中」演示样本。
    opportunityId: 4,
    submitter: '王强',
    submitterId: 5,
    submitTime: '2026-07-02 11:15:00',
    status: '审批中',
    approverId: 1,
    approverName: '超级管理员',
    handler: '',
    comment: '',
    handleTime: null
  },
  ...[
    [11, '2026-06-20 10:15:00', '2026-06-20 16:30:00'],
    [210, '2026-07-22 09:20:00', '2026-07-22 15:10:00'],
    [211, '2026-08-05 14:00:00', '2026-08-06 10:20:00'],
    [212, '2026-08-14 11:30:00', '2026-08-15 09:40:00'],
    [213, '2026-08-26 10:00:00', '2026-08-26 17:20:00'],
    [214, '2026-08-23 09:30:00', '2026-08-29 15:00:00']
  ].map(([opportunityId, submitTime, handleTime], index) => ({
    id: 5 + index,
    serialNo: `SJZB-${String(5 + index).padStart(4, '0')}`,
    opportunityId,
    submitter: '超级管理员',
    submitterId: 1,
    submitTime,
    status: '审批通过',
    approverId: 1,
    approverName: '超级管理员',
    handler: '超级管理员',
    comment: '项目范围和成本测算符合要求，同意转招投标',
    handleTime
  })),
  {
    id: 11,
    serialNo: 'SJZB-0011',
    // 商机 302（谈判中）作为转招投标「已撤回」演示样本（3.5.4.1-8），注册时同步回写商机状态
    opportunityId: 302,
    submitter: '超级管理员',
    submitterId: 1,
    submitTime: '2026-09-12 10:00:00',
    status: '已撤回',
    approverId: 1,
    approverName: '超级管理员',
    handler: '超级管理员',
    comment: '申请人主动撤回审批申请',
    handleTime: '2026-09-12 15:30:00'
  }
]
// 固定种子的提交人编号在 registerOpportunityConvertTarget 里按商机负责人改写（此时商机数据才就绪）
let nextRequestId = Math.max(0, ...requests.map((item) => item.id)) + 1

export function registerOpportunityConvertTarget(target) {
  adapter = target
  // 固定种子的提交人改为所转商机的负责人：原写死的张伟/王强对超管名下商机没有数据范围，撤回不了
  requests.forEach((request) => {
    Object.assign(request, seedSubmitterOf(target.find?.(request.opportunityId)))
  })
  // 固定种子只记处理人姓名：按唯一姓名补处理人编号，「我已审批」只按编号认人
  // （放在注册期而非模块顶层：organization 顶层依赖多，顶层调用有 TDZ 风险）
  backfillHandlerIdsByUniqueName(requests)
  // 「已撤回」固定种子回写商机转化状态：对应商机由批量生成，种子里不逐条写死该字段
  requests.forEach((request) => {
    if (request.status !== '已撤回') return
    const opportunity = target.find?.(request.opportunityId)
    if (opportunity && opportunity.convertApprovalStatus == null) {
      opportunity.convertApprovalStatus = '已撤回'
    }
  })
  const requestedIds = new Set(requests.map((request) => Number(request.opportunityId)))
  const candidates = (target.all?.() || [])
    .filter(
      (opportunity) =>
        opportunity?.id != null &&
        !requestedIds.has(Number(opportunity.id)) &&
        opportunity.convertApprovalStatus !== '审批通过'
    )
    .slice(0, 8)
  candidates.forEach((opportunity, index) => {
    const id = nextRequestId++
    const approver = getNodeApprover(FLOW_KEY, NODE_NAME)
    requests.push({
      id,
      serialNo: `SJZB-${String(id).padStart(4, '0')}`,
      opportunityId: opportunity.id,
      ...seedSubmitterOf(opportunity),
      submitTime: `2026-11-${String(9 - index).padStart(2, '0')} 10:00:00`,
      status: '审批中',
      approverId: approver.id,
      approverName: approver.name,
      handler: '',
      comment: '',
      handleTime: null
    })
    opportunity.convertApprovalStatus = '审批中'
  })
}

/** 商机转招投标审批在途判定：定义在 utils/convertApproval（前端与 mock 共用），此处转出供 mock 各模块沿用 */
export { isOpportunityConvertLocked }

function canSubmit(opportunity) {
  if (isSuperAdmin()) return true
  const me = currentUser()
  return opportunity?.ownerId != null && Number(opportunity.ownerId) === Number(me.id)
}

function createRequest(opportunity, submitter, submitTime, submitterId = null) {
  const approver = getNodeApprover(FLOW_KEY, NODE_NAME)
  const id = nextRequestId++
  const request = {
    id,
    serialNo: `SJZB-${String(id).padStart(4, '0')}`,
    opportunityId: opportunity.id,
    submitter,
    submitterId,
    submitTime,
    status: '审批中',
    approverId: approver.id,
    approverName: approver.name,
    handler: '',
    comment: '',
    handleTime: null
  }
  requests.unshift(request)
  return request
}

export function submitOpportunityConvertMock(id) {
  const opportunity = adapter?.find(Number(id))
  if (!opportunity) throw new Error('商机不存在')
  assertCurrentUserCanAccessData(opportunity.ownerId, '商机')
  if (opportunity.stage !== 3) throw new Error('仅谈判中的商机可转招投标')
  if (isOpportunityConvertLocked(opportunity)) throw new Error('该商机转招投标审批中，不可重复提交')
  if (
    opportunity.convertApprovalStatus !== '已驳回' &&
    opportunity.convertApprovalStatus === '审批通过'
  ) {
    throw new Error('该商机已完成转招投标审批')
  }
  if (!canSubmit(opportunity))
    throw new Error(`仅商机负责人「${opportunity.ownerName || '-'}」或超级管理员可提交转招投标审批`)
  const before = { ...opportunity }
  const request = createRequest(
    opportunity,
    getAuditOperator(),
    nowDateTime(),
    getAuditOperatorId()
  )
  opportunity.convertApprovalStatus = '审批中'
  opportunity.updateTime = nowDateTime()
  recordAudit({
    entityType: 'opportunity',
    entityId: opportunity.id,
    entityName: opportunity.name,
    action: 'action',
    summary: `${RESUBMIT_PREFIX[before.convertApprovalStatus] || '提交'}转招投标审批（申请单 ${request.serialNo}，审批人：${request.approverName}）`,
    before,
    after: opportunity
  })
  return { requestId: request.id }
}

/**
 * 处理转招投标审批（通过 / 驳回）
 * 指定审批人（或超管）处理时不受商机负责人数据范围限制，其余人仍走数据范围校验
 */
export function handleOpportunityConvertRequestMock(requestId, body = {}) {
  const pending = requests.find((r) => r.id === Number(requestId) && r.status === '审批中')
  return runAsApproverOf([pending?.approverId], () =>
    handleOpportunityConvertRequest(requestId, body)
  )
}

/** 转招投标审批处理本体：审批人校验、商机回写与日志 */
function handleOpportunityConvertRequest(requestId, body = {}) {
  const request = requests.find((r) => r.id === Number(requestId))
  if (!request) throw new Error('商机转招投标审批单不存在')
  if (request.status !== '审批中') throw new Error('该审批单已处理')
  let handler
  try {
    handler = assertApprover({ id: request.approverId, name: request.approverName })
  } catch {
    throw new Error(`当前节点「${NODE_NAME}」仅指定审批人可处理`)
  }
  if (body.result !== '通过' && body.result !== '驳回') throw new Error('审批结果无效')
  const comment = String(body.comment ?? '').trim()
  if (body.result === '驳回' && !comment) throw new Error('驳回时请填写审批意见')
  const opportunity = adapter?.find(request.opportunityId)
  if (!opportunity) throw new Error('商机已不存在，无法审批')
  assertCurrentUserCanAccessData(opportunity.ownerId, '商机')
  const before = { ...opportunity }
  let tail = ''
  if (body.result === '通过') {
    adapter.finalize(opportunity)
    request.status = '审批通过'
    opportunity.convertApprovalStatus = null
    tail = '，进入招投标待分配列表'
  } else {
    request.status = '已驳回'
    opportunity.convertApprovalStatus = '已驳回'
  }
  request.comment = comment
  request.handler = handler
  // 处理人人员档案编号：「我已审批」只按它认人（超管代审即超管本人编号）
  request.handlerId = currentUser().id
  request.handleTime = nowDateTime()
  opportunity.updateTime = request.handleTime
  recordAudit({
    entityType: 'opportunity',
    entityId: opportunity.id,
    entityName: opportunity.name,
    action: 'action',
    operator: handler,
    summary: `转招投标审批「${NODE_NAME}」${body.result}${comment ? `，审批意见：${comment}` : ''}${tail}`,
    before,
    after: opportunity
  })
  return true
}

/** 申请人撤回仍在途的转招投标申请并解除商机锁定。 */
export function withdrawOpportunityConvertRequestMock(requestId, _operatorId) {
  const request = requests.find((r) => r.id === Number(requestId))
  if (!request) throw new Error('商机转招投标审批单不存在')
  if (request.status !== '审批中') throw new Error('仅审批中的申请可撤回')
  // 本人按 mock 侧登录人认定，不采信 operatorId 形参：调用方若透传请求体编号，任何人都能冒充申请人撤回
  const me = currentUser()
  if (
    request.submitterId == null ||
    me.id == null ||
    Number(request.submitterId) !== Number(me.id)
  ) {
    throw new Error('仅申请人本人可撤回')
  }
  const opportunity = adapter?.find(request.opportunityId)
  if (!opportunity) throw new Error('商机已不存在，无法撤回')
  assertCurrentUserCanAccessData(opportunity.ownerId, '商机')
  const before = { ...opportunity }
  const time = nowDateTime()
  request.status = '已撤回'
  request.comment = '申请人主动撤回审批申请'
  request.handler = request.submitter
  request.handlerId = request.submitterId ?? null
  request.handleTime = time
  opportunity.convertApprovalStatus = '已撤回'
  opportunity.updateTime = time
  recordAudit({
    entityType: 'opportunity',
    entityId: opportunity.id,
    entityName: opportunity.name,
    action: 'action',
    operator: request.submitter,
    summary: `申请人撤回转招投标审批（申请单 ${request.serialNo}）`,
    before,
    after: opportunity
  })
  return true
}

/**
 * 某商机最近一次转招投标审批通过的时刻（种子补齐「转化时间」用），没有通过记录返回空串
 * 只读申请单、不做数据范围过滤：调用方是模块内种子初始化，不经接口暴露
 */
export function getConvertApprovedTimeMock(opportunityId) {
  return requests
    .filter(
      (r) =>
        String(r.opportunityId) === String(opportunityId) && r.status === '审批通过' && r.handleTime
    )
    .reduce((latest, r) => (r.handleTime > latest ? r.handleTime : latest), '')
}

/** 某商机全部转招投标申请单的审批人编号 */
function approverIdsOfOpportunity(opportunityId) {
  return requests
    .filter((r) => String(r.opportunityId) === String(opportunityId))
    .map((r) => r.approverId)
}

/** 全部申请单浅拷贝（工作台只读汇总）；可见范围：能访问所属商机，或当前用户是该单审批人 */
export function listOpportunityConvertRequests() {
  return requests
    .filter(
      (r) =>
        currentUserCanAccessData(adapter?.find(r.opportunityId)?.ownerId) ||
        currentUserIsApproverOf([r.approverId])
    )
    .map((r) => ({ ...r }))
}

/** 按商机 id 取商机本体浅拷贝（审批详情回显用）；该商机任一转招投标申请单的审批人可查看 */
export function getOpportunityConvertTargetMock(id) {
  const opportunity = adapter?.find(Number(id))
  if (opportunity && !currentUserIsApproverOf(approverIdsOfOpportunity(id))) {
    assertCurrentUserCanAccessData(opportunity.ownerId, '商机')
  }
  return opportunity ? { ...opportunity } : null
}

function toFlow(request, entityType = 'opportunity', entityId = request.opportunityId) {
  const flowId = OPPORTUNITY_CONVERT_APPROVAL_ID_BASE + request.id
  const handled = request.status !== '审批中'
  return {
    id: flowId,
    entityType,
    entityId,
    category: '商机转招投标',
    serialNo: request.serialNo,
    flowName: '商机转招投标审批',
    status: STATUS_TO_FLOW[request.status],
    initiator: request.submitter,
    initiateTime: request.submitTime,
    subject: getOpportunityConvertTargetMock(request.opportunityId)?.name || '',
    approverId: request.approverId,
    handleable: request.status === '审批中',
    nodes: [
      {
        id: flowId * 100,
        seq: 0,
        nodeName: '提交申请',
        approver: request.submitter,
        result: '通过',
        comment: '提交转招投标审批',
        time: request.submitTime
      },
      {
        id: flowId * 100 + 1,
        seq: 1,
        nodeName: NODE_NAME,
        approver: (handled && request.handler) || request.approverName,
        result: STATUS_TO_RESULT[request.status],
        comment: request.comment,
        time: request.handleTime
      }
    ]
  }
}

export function getOpportunityConvertApprovalFlows(opportunityId) {
  const sourceOpportunity = adapter?.find(Number(opportunityId))
  if (sourceOpportunity && !currentUserIsApproverOf(approverIdsOfOpportunity(opportunityId))) {
    assertCurrentUserCanAccessData(sourceOpportunity.ownerId, '商机')
  }
  const matched = requests.filter((r) => String(r.opportunityId) === String(opportunityId))
  if (matched.length) return matched.map((r) => toFlow(r))

  // 历史数据在审批申请单引入前可能已经完成转招投标，详情仍需展示可追溯的只读记录。
  const opportunity = getOpportunityConvertTargetMock(opportunityId)
  if (!opportunity || opportunity.stage !== 4) return []
  const submitTime = opportunity.updateTime || opportunity.createTime || ''
  return [
    toFlow({
      id: -Number(opportunity.id),
      serialNo: `SJZB-HISTORY-${opportunity.id}`,
      opportunityId: opportunity.id,
      submitter: opportunity.creatorName || opportunity.ownerName || '系统',
      submitTime,
      status: '审批通过',
      approverId: 0,
      approverName: '系统',
      handler: '系统',
      comment: '历史数据已完成转招投标',
      handleTime: submitTime
    })
  ]
}

export function handleOpportunityConvertFlowMock(flowId, body) {
  return handleOpportunityConvertRequestMock(
    Number(flowId) - OPPORTUNITY_CONVERT_APPROVAL_ID_BASE,
    body
  )
}
