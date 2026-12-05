// @ts-nocheck
/** 成本测算按文件版本审批；业务数据由适配器读取，避免反向依赖项目模块。 */
import { recordAudit } from './auditLog'
import { currentUser, assertApprover } from './currentUser'
import { getNodeApprover } from './approverConfig'
import { nowDateTime } from '@/utils/dataprocess/format'
import {
  currentUserCanAccessData,
  assertCurrentUserCanAccessData,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'

const NODE_NAMES = ['商务负责人审批', '分管副总审批']
const requests = []
let nextId = 1
let adapter = null
let seeded = false

/** 项目模块注册查找、版本读取和可写校验回调。 */
export function registerBiddingCostTarget(target) {
  adapter = target
}

function createRequest(bidding, file, submitter, submitterId) {
  const id = nextId++
  const request = {
    id,
    serialNo: `CBSPSQ-${String(id).padStart(5, '0')}`,
    biddingId: bidding.id,
    costFileId: file.id,
    file: { ...file },
    fileName: file.fileName,
    version: file.version,
    submitter,
    submitterId,
    submitTime: file.uploadTime,
    status: '审批中',
    currentNodeIndex: 0,
    finishTime: null,
    nodes: NODE_NAMES.map((nodeName, index) => {
      const approver = getNodeApprover('biddingCost', nodeName)
      return {
        seq: index + 1,
        nodeName,
        approverId: approver.id,
        approverName: approver.name,
        result: index === 0 ? '审批中' : '待审批',
        comment: '',
        handler: '',
        handlerId: null,
        time: null
      }
    })
  }
  requests.unshift(request)
  syncFile(request, file)
  return request
}

function syncFile(request, file) {
  file.approvalStatus = request.status
  file.approvalRequestId = request.id
  file.currentNode =
    request.status === '审批中' ? request.nodes[request.currentNodeIndex].nodeName : ''
}

function applyResult(request, file, result, comment, handler, handlerId, time) {
  const node = request.nodes[request.currentNodeIndex]
  Object.assign(node, {
    result: result === '通过' ? '通过' : '退回',
    comment,
    handler,
    handlerId,
    time
  })
  if (result === '驳回') {
    request.status = '已驳回'
    request.finishTime = time
  } else if (request.currentNodeIndex === request.nodes.length - 1) {
    request.status = '审批通过'
    request.finishTime = time
  } else {
    request.currentNodeIndex++
    request.nodes[request.currentNodeIndex].result = '审批中'
  }
  syncFile(request, file)
}

/** 同一项目已有在途申请时不能重复上传，保留当前审批文件快照。 */
export function assertBiddingCostSubmittable(biddingId) {
  ensureBiddingCostSeeds()
  if (requests.some((r) => r.biddingId === Number(biddingId) && r.status === '审批中')) {
    throw new Error('该项目成本测算审批中，请完成审批后再上传新版本')
  }
}

/** 上传新版本后自动发起两节点审批。 */
export function submitBiddingCostApproval(bidding, file) {
  assertCurrentUserCanAccessData(bidding?.ownerId, '招投标项目')
  assertBiddingCostSubmittable(bidding.id)
  const user = currentUser()
  const request = createRequest(bidding, file, user.name, user.id)
  recordAudit({
    entityType: 'biddingCost',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'action',
    summary: `提交成本测算 V${file.version} 审批（${request.serialNo}）`,
    data: { ...file }
  })
  return request.id
}

/** 申请单全部节点的审批人编号（审批人查看不受项目负责人数据范围限制） */
function approverIdsOf(request) {
  return request.nodes.map((n) => n.approverId)
}

/**
 * 工作台统一处理成本审批；只信任登录人身份和当前激活节点。
 * 当前节点审批人（或超管）处理时不受项目负责人数据范围限制，其余人仍走数据范围校验
 */
export function handleBiddingCostApprovalMock(requestId, data) {
  ensureBiddingCostSeeds()
  const request = requests.find((r) => r.id === Number(requestId))
  const node = request?.status === '审批中' ? request.nodes[request.currentNodeIndex] : null
  return runAsApproverOf([node?.approverId], () => handleBiddingCostApproval(requestId, data))
}

/** 成本审批处理本体：审批人校验、结论落库与日志 */
function handleBiddingCostApproval(requestId, data) {
  const request = requests.find((r) => r.id === Number(requestId))
  if (!request) throw new Error('成本测算审批单不存在')
  if (request.status !== '审批中') throw new Error('该成本测算审批单已处理完毕')
  const node = request.nodes[request.currentNodeIndex]
  const handler = assertApprover({ id: node.approverId, name: node.approverName })
  const result = data?.result
  const comment = String(data?.comment || '').trim()
  if (!['通过', '驳回'].includes(result)) throw new Error('审批结果无效')
  if (result === '驳回' && !comment) throw new Error('驳回时请填写审批意见')
  const bidding = adapter?.find(request.biddingId)
  if (!bidding) throw new Error('招投标项目不存在')
  assertCurrentUserCanAccessData(bidding.ownerId, '招投标项目')
  adapter.assertWritable(bidding.id)
  const file = adapter.files(bidding).find((f) => f.id === request.costFileId)
  if (!file) throw new Error('成本测算文件不存在')
  const before = { ...file }
  const time = nowDateTime()
  applyResult(request, file, result, comment, handler, currentUser().id, time)
  bidding.updateTime = time
  recordAudit({
    entityType: 'biddingCost',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'action',
    operator: handler,
    summary: `成本测算 V${file.version}「${node.nodeName}」${result}${comment ? `：${comment}` : ''}`,
    before,
    after: { ...file }
  })
  return true
}

/** 撤回成本测算申请：已完成节点保留，其余节点结束为未开始，并释放版本审批锁。 */
export function withdrawBiddingCostApprovalMock(requestId, _operatorId) {
  ensureBiddingCostSeeds()
  const request = requests.find((r) => r.id === Number(requestId))
  if (!request) throw new Error('成本测算审批单不存在')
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
  const bidding = adapter?.find(request.biddingId)
  if (!bidding) throw new Error('招投标项目不存在')
  assertCurrentUserCanAccessData(bidding.ownerId, '招投标项目')
  const file = adapter.files(bidding).find((f) => f.id === request.costFileId)
  if (!file) throw new Error('成本测算文件不存在')
  const before = { ...file }
  const time = nowDateTime()
  for (const node of request.nodes) {
    if (node.result === '审批中' || node.result === '待审批') node.result = '未开始'
  }
  request.status = '已撤回'
  request.finishTime = time
  syncFile(request, file)
  bidding.updateTime = time
  recordAudit({
    entityType: 'biddingCost',
    entityId: bidding.id,
    entityName: bidding.name,
    action: 'action',
    operator: request.submitter,
    summary: `申请人撤回成本测算 V${file.version} 审批（${request.serialNo}）`,
    before,
    after: { ...file }
  })
  return true
}

/**
 * 返回申请快照，文件与节点均复制，防止工作台调用方改写存储。
 * 可见范围：能访问所属项目，或当前用户是该单任一节点审批人
 */
export function listBiddingCostApprovalRequests() {
  ensureBiddingCostSeeds()
  return requests
    .filter(
      (request) =>
        currentUserCanAccessData(adapter?.find(request.biddingId)?.ownerId) ||
        currentUserIsApproverOf(approverIdsOf(request))
    )
    .map((request) => {
      const bidding = adapter?.find(request.biddingId) || {}
      const node = request.status === '审批中' ? request.nodes[request.currentNodeIndex] : null
      return {
        ...request,
        file: { ...request.file },
        nodes: request.nodes.map((n) => ({ ...n })),
        biddingName: bidding.name || '',
        biddingCode: bidding.code || '',
        customerId: bidding.customerId ?? null,
        currentNode: node?.nodeName || '',
        currentApproverId: node?.approverId ?? null,
        currentApprover: node?.approverName || ''
      }
    })
}

/** 项目详情和工作台使用同一申请单派生审批流程。 */
export function getBiddingCostApprovalFlows(biddingId) {
  return listBiddingCostApprovalRequests()
    .filter((r) => r.biddingId === Number(biddingId))
    .map((r) => {
      const id = 1600000 + r.id
      return {
        id,
        entityType: 'bidding',
        entityId: r.biddingId,
        category: '成本测算',
        serialNo: r.serialNo,
        flowName: `成本测算 V${r.version} 审批`,
        status: r.status === '已驳回' ? '已退回' : r.status,
        initiator: r.submitter,
        initiateTime: r.submitTime,
        sourceModule: '成本测算审批',
        sourceId: r.id,
        nodes: [
          {
            id: id * 100,
            seq: 0,
            nodeName: '提交申请',
            approver: r.submitter,
            result: '通过',
            comment: r.fileName,
            time: r.submitTime
          },
          ...r.nodes.map((n) => ({
            id: id * 100 + n.seq,
            seq: n.seq,
            nodeName: n.nodeName,
            approver: n.handler || n.approverName,
            result: n.result,
            comment: n.comment,
            time: n.time
          }))
        ]
      }
    })
}

/** 演示版本均带完整审批单；首屏及独立新建项目也能查看数据。 */
export function ensureBiddingCostSeeds() {
  if (seeded || !adapter) return
  seeded = true
  const projects = adapter
    .list()
    .filter(
      (b) =>
        !b.merged && b.status !== '项目作废' && !['已提交', '审批中'].includes(b.approvalStatus)
    )
    .slice(0, 24)
  projects.forEach((bidding, index) => {
    const files = adapter.files(bidding)
    // 无审批依据的历史迁入文件保留未发起状态，不凭空补造通过记录。
    const count = 2 + (index % 3)
    for (let versionIndex = 0; versionIndex < count; versionIndex++) {
      const version = files.reduce((max, f) => Math.max(max, Number(f.version) || 0), 0) + 1
      const file = {
        id: files.reduce((max, f) => Math.max(max, Number(f.id) || 0), 0) + 1,
        version,
        fileName: `${bidding.name}-成本测算V${version}.xlsx`,
        fileSize: 368 + index * 23 + version * 42,
        remark:
          versionIndex === 0
            ? '人工、设备、税费及履约成本初步测算'
            : '根据采购报价与项目范围调整，补充成本依据',
        uploader: index % 3 === 0 ? '超级管理员' : bidding.ownerName || '超级管理员',
        uploadTime: `2026-11-${String(3 + versionIndex).padStart(2, '0')} 09:${String(10 + index).padStart(2, '0')}:00`
      }
      files.unshift(file)
      const request = createRequest(
        bidding,
        file,
        file.uploader,
        index % 3 === 0 ? 1 : bidding.ownerId || 1
      )
      const last = versionIndex === count - 1
      if (!last) finishSeed(request, file, index % 2 === 0 ? '驳回' : '通过')
      else if (index % 4 === 1) {
        const node = request.nodes[0]
        applyResult(
          request,
          file,
          '通过',
          '成本构成完整，提交分管副总复核',
          node.approverName,
          node.approverId,
          file.uploadTime
        )
      } else if (index % 4 >= 2) finishSeed(request, file, index % 4 === 2 ? '通过' : '驳回')
      adapter.rememberSeed?.(bidding, file)
    }
  })
}

function finishSeed(request, file, result) {
  do {
    const node = request.nodes[request.currentNodeIndex]
    applyResult(
      request,
      file,
      result,
      result === '通过' ? '测算依据充分，同意本版本' : '请补充人工费用与供应商报价依据后重新测算',
      node.approverName,
      node.approverId,
      file.uploadTime
    )
  } while (result === '通过' && request.status === '审批中')
}
