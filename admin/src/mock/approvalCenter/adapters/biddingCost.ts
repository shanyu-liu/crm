// @ts-nocheck
/** 成本测算审批：工作台与项目版本共用一张审批申请单。 */
import {
  listBiddingCostApprovalRequests,
  handleBiddingCostApprovalMock,
  withdrawBiddingCostApprovalMock
} from '../../biddingCostApproval'
import { getBiddingDetailMock } from '../../bidding'
import { runAsApproverOf } from '../../currentDataScope'
import {
  makeTask,
  submitStep,
  stepResult,
  normalizeTime,
  isMyApplication,
  isMyHandlerId
} from '../shared'
import { biddingRelated, customerRelated } from '../related'

/** 按当前节点审批人、实际处理人和申请人派生工作台三种视角。 */
export function listBiddingCostTasks(op) {
  return listBiddingCostApprovalRequests().map((request) => {
    const pending = request.status === '审批中'
    const mine = op.id != null && (op.isAdmin || Number(request.currentApproverId) === op.id)
    // 列表里的单是审批人可见的（含不在其数据范围内的项目），取项目状态按审批人放行
    const bidding = runAsApproverOf(
      request.nodes.map((n) => n.approverId),
      () => getBiddingDetailMock(Number(request.biddingId))
    )
    const writable =
      bidding.status !== '项目作废' && !['已提交', '审批中'].includes(bidding.approvalStatus)
    return {
      ...makeTask({
        sourceType: 'biddingCost',
        sourceId: request.id,
        typeName: '成本测算审批',
        title: `${request.biddingName} · V${request.version}`,
        applicantName: request.submitter,
        applicantId: request.submitterId,
        submitTime: request.submitTime,
        currentNode: pending ? `${request.currentNode}（${request.currentApprover}）` : '',
        status: pending
          ? '待审批'
          : request.status === '审批通过'
            ? '已通过'
            : request.status === '已撤回'
              ? '已撤回'
              : '已驳回',
        handleable: pending && mine && writable,
        path: `/bidding/list?detailId=${request.biddingId}`,
        bizTarget: { type: 'bidding', id: Number(request.biddingId), tab: 'cost' },
        summary: request.fileName,
        customerId: request.customerId
      }),
      _pending: pending && mine,
      _handled: request.nodes.some(
        (node) =>
          ['通过', '驳回', '退回'].includes(node.result) && isMyHandlerId(node.handlerId, op)
      ),
      _initiated: isMyApplication(request.submitterId, op)
    }
  })
}

/** 申请单回显提交版本的文件快照，历史版本不受后来重新测算影响。 */
export function biddingCostDetail(sourceId) {
  const request = listBiddingCostApprovalRequests().find((item) => item.id === Number(sourceId))
  if (!request) return null
  // 审批人查看所属项目与客户不受项目负责人数据范围限制
  const ids = request.nodes.map((n) => n.approverId)
  const bidding = runAsApproverOf(ids, () => getBiddingDetailMock(Number(request.biddingId)))
  const related = runAsApproverOf(ids, () => [
    ...biddingRelated(request.biddingId),
    ...customerRelated(bidding.customerId)
  ])
  return {
    serialNo: request.serialNo,
    form: {
      kind: 'biddingCost',
      entity: {
        ...request.file,
        version: request.version,
        fileName: request.fileName,
        biddingName: request.biddingName,
        biddingCode: request.biddingCode,
        approvalStatus: request.status
      }
    },
    related,
    history: [
      submitStep(request.submitter, request.submitTime, `提交成本测算 V${request.version}`),
      ...request.nodes.map((node) => ({
        node: node.nodeName,
        operator: node.handler || node.approverName,
        result: stepResult(node.result, node.result === '审批中'),
        comment: node.comment,
        time: normalizeTime(node.time)
      }))
    ]
  }
}

/** 统一审批动作委托领域处理，权限及驳回意见由领域再次校验。 */
export function handleBiddingCostTask(sourceId, action, comment) {
  return handleBiddingCostApprovalMock(Number(sourceId), {
    result: action === 'approve' ? '通过' : '驳回',
    comment
  })
}

export function withdrawBiddingCostTask(sourceId, op) {
  return withdrawBiddingCostApprovalMock(Number(sourceId), op.id)
}
