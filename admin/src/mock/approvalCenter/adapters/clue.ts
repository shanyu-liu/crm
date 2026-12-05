// @ts-nocheck
/**
 * 审批中心适配器：线索转商机审批
 * 判定：待我审批按申请单 approverId（超管可代审，处理时业务侧 assertApprover 再校验一次）；
 * 我已审批按处理人编号 handlerId（代审记代审人本人编号）；我发起的按提交人
 */
import {
  listClueConvertRequests,
  handleClueConvertRequestMock,
  withdrawClueConvertRequestMock,
  getClueConvertTargetMock
} from '../../clueConvertApproval'
import {
  makeTask,
  resultText,
  submitStep,
  stepResult,
  normalizeTime,
  isMyApplication,
  isMyHandlerId
} from '../shared'
import { customerRelated } from '../related'
import { getCustomerGradeByIdMock } from '../../customer'
import { runAsApproverOf } from '../../currentDataScope'

const STATUS = { 审批中: '待审批', 审批通过: '已通过', 已驳回: '已驳回' }

/** 列出全部转商机审批任务并标注三视角归属 */
export function listClueConvertTasks(op) {
  return listClueConvertRequests().map((r) => {
    const pending = r.status === '审批中'
    const mine = op.id != null && (op.id === r.approverId || op.isAdmin)
    const clue = getClueConvertTargetMock(r.clueId)
    return {
      ...makeTask({
        sourceType: 'clueConvert',
        sourceId: r.id,
        typeName: '线索转商机',
        title: clue?.customerUnitName || clue?.customerName || '',
        applicantName: r.submitter,
        applicantId: r.submitterId,
        submitTime: r.submitTime,
        currentNode: pending ? `线索转化审批（${r.approverName}）` : '',
        status: STATUS[r.status] || '待审批',
        handleable: pending && mine,
        path: '/clue/list',
        bizTarget: { type: 'clue', id: Number(r.clueId), tab: 'approval' },
        summary: r.customerUnitName
          ? `客户单位：${r.customerUnitName}${r.duplicateMatches?.length ? `；命中 ${r.duplicateMatches.length} 条重复商机` : ''}`
          : '',
        customerId: r.customerId,
        customerName: r.customerUnitName,
        customerGrade: getCustomerGradeByIdMock(r.customerId)
      }),
      _pending: pending && mine,
      _handled: !pending && isMyHandlerId(r.handlerId, op),
      _initiated: isMyApplication(r.submitterId, op)
    }
  })
}

/**
 * 审批单详情：申请内容=线索信息 + 申请单定格的客户单位（通过前线索上的客户单位尚未回写）；
 * 关联业务信息附所选客户单位档案
 */
export function clueConvertDetail(sourceId) {
  const r = listClueConvertRequests().find((x) => x.id === Number(sourceId))
  if (!r) return null
  const clue = getClueConvertTargetMock(r.clueId)
  const handled = r.status !== '审批中'
  return {
    serialNo: r.serialNo,
    form: clue
      ? {
          kind: 'clueConvert',
          entity: {
            ...clue,
            customerId: r.customerId,
            customerUnitName: r.customerUnitName,
            customerGrade: getCustomerGradeByIdMock(r.customerId),
            opportunityFields: r.opportunityFields,
            duplicateMatches: r.duplicateMatches || []
          }
        }
      : null,
    // 审批人查看所选客户单位档案不受客户负责人数据范围限制
    related: runAsApproverOf([r.approverId], () => customerRelated(r.customerId)),
    history: [
      submitStep(r.submitter, r.submitTime, '提交转商机审批'),
      {
        node: '线索转化审批',
        operator: (handled && r.handler) || r.approverName || '-',
        result: handled ? stepResult(r.status) : '待处理',
        comment: r.comment || '',
        time: handled ? normalizeTime(r.handleTime) : null
      }
    ]
  }
}

/** 处理转商机审批（审批人/状态/意见校验由业务侧 handleClueConvertRequestMock 负责） */
export function handleClueConvertTask(sourceId, action, comment) {
  return handleClueConvertRequestMock(sourceId, { result: resultText(action), comment })
}

export function withdrawClueConvertTask(sourceId, op) {
  return withdrawClueConvertRequestMock(sourceId, op.id)
}
