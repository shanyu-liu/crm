// @ts-nocheck
/** 审批中心适配器：商机转招投标审批。 */
import {
  listOpportunityConvertRequests,
  handleOpportunityConvertRequestMock,
  withdrawOpportunityConvertRequestMock,
  getOpportunityConvertTargetMock
} from '../../opportunityConvertApproval'
import {
  makeTask,
  resultText,
  submitStep,
  stepResult,
  normalizeTime,
  isMyApplication,
  isMyHandlerId
} from '../shared'
import { getCustomerGradeByIdMock } from '../../customer'

const STATUS = { 审批中: '待审批', 审批通过: '已通过', 已驳回: '已驳回', 已撤回: '已撤回' }

export function listOpportunityConvertTasks(op) {
  return listOpportunityConvertRequests().map((r) => {
    const pending = r.status === '审批中'
    const mine = op.id != null && (op.id === r.approverId || op.isAdmin)
    const opportunity = getOpportunityConvertTargetMock(r.opportunityId)
    return {
      ...makeTask({
        sourceType: 'opportunityConvert',
        sourceId: r.id,
        typeName: '商机转招投标',
        title: opportunity?.name || '',
        applicantName: r.submitter,
        applicantId: r.submitterId,
        submitTime: r.submitTime,
        currentNode: pending ? `商机转招投标审批（${r.approverName}）` : '',
        status: STATUS[r.status] || '待审批',
        handleable: pending && mine,
        path: `/opportunity/list?detailId=${r.opportunityId}`,
        bizTarget: { type: 'opportunity', id: Number(r.opportunityId), tab: 'approval' },
        summary: '审批通过后进入招投标待分配列表',
        customerId: opportunity?.customerId,
        customerName: opportunity?.customerName,
        customerGrade: getCustomerGradeByIdMock(opportunity?.customerId)
      }),
      _pending: pending && mine,
      _handled: !pending && isMyHandlerId(r.handlerId, op),
      _initiated: isMyApplication(r.submitterId, op)
    }
  })
}

export function opportunityConvertDetail(sourceId) {
  const r = listOpportunityConvertRequests().find((x) => x.id === Number(sourceId))
  if (!r) return null
  const opportunity = getOpportunityConvertTargetMock(r.opportunityId)
  const handled = r.status !== '审批中'
  return {
    serialNo: r.serialNo,
    form: opportunity
      ? {
          kind: 'opportunityConvert',
          entity: {
            ...opportunity,
            customerGrade: getCustomerGradeByIdMock(opportunity.customerId)
          }
        }
      : null,
    related: [],
    history: [
      submitStep(r.submitter, r.submitTime, '提交转招投标审批'),
      {
        node: '商机转招投标审批',
        operator: (handled && r.handler) || r.approverName || '-',
        result: handled ? stepResult(r.status) : '待处理',
        comment: r.comment || '',
        time: handled ? normalizeTime(r.handleTime) : null
      }
    ]
  }
}

export function handleOpportunityConvertTask(sourceId, action, comment) {
  return handleOpportunityConvertRequestMock(sourceId, { result: resultText(action), comment })
}

export function withdrawOpportunityConvertTask(sourceId, op) {
  return withdrawOpportunityConvertRequestMock(sourceId, op.id)
}
