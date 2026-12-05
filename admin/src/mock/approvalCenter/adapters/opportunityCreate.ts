// @ts-nocheck
/** 审批中心适配器：重复商机创建审批。 */
import {
  listOpportunityDuplicateRequestsMock,
  handleOpportunityDuplicateApprovalMock,
  withdrawOpportunityDuplicateApprovalMock,
  getOpportunityDuplicateApprovalRequestMock
} from '../../opportunityDuplicateApproval'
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
import { runAsApproverOf } from '../../currentDataScope'

const STATUS = { 审批中: '待审批', 审批通过: '已通过', 已驳回: '已驳回', 已撤回: '已撤回' }

export function listOpportunityCreateTasks(op) {
  return listOpportunityDuplicateRequestsMock().map((r) => {
    const pending = r.status === '审批中'
    const mine = op.id != null && (op.id === r.approverId || op.isAdmin)
    const fields = r.opportunityFields || {}
    return {
      ...makeTask({
        sourceType: 'opportunityCreate',
        sourceId: r.id,
        typeName: '重复商机创建',
        title: fields.name || fields.customerName || '',
        applicantName: r.submitter,
        applicantId: r.submitterId,
        submitTime: r.submitTime,
        currentNode: pending ? `${r.approverName}审批` : '',
        status: STATUS[r.status] || '待审批',
        handleable: pending && mine,
        path: '/opportunity/list',
        // 重复创建审批发生在商机建档前，尚无商机详情；有客户档案时打开所属客户详情。
        bizTarget:
          fields.customerId == null
            ? undefined
            : { type: 'customer', id: Number(fields.customerId) },
        summary: `客户单位：${fields.customerName || '-'}；联系人：${fields.contactName || '-'}；重复商机：${
          (r.duplicateMatches || [])
            .map((item) => item.name || item.code || `#${item.id}`)
            .join('、') || '-'
        }`,
        customerId: fields.customerId ?? null,
        customerName: fields.customerName || ''
      }),
      _pending: pending && mine,
      _handled: !pending && isMyHandlerId(r.handlerId, op),
      _initiated: isMyApplication(r.submitterId, op)
    }
  })
}

export function opportunityCreateDetail(sourceId) {
  const r = getOpportunityDuplicateApprovalRequestMock(sourceId)
  if (!r) return null
  const fields = r.opportunityFields || {}
  const handled = r.status !== '审批中'
  return {
    serialNo: r.serialNo,
    form: {
      kind: 'opportunityCreate',
      entity: { ...fields, duplicateMatches: r.duplicateMatches || [] }
    },
    // 审批人查看所属客户摘要不受客户负责人数据范围限制
    related:
      fields.customerId != null
        ? runAsApproverOf([r.approverId], () => customerRelated(fields.customerId))
        : [],
    history: [
      submitStep(r.submitter, r.submitTime, '提交重复商机创建审批'),
      {
        node: '重复商机创建审批',
        operator: (handled && r.handler) || r.approverName || '-',
        result: handled ? stepResult(r.status) : '待处理',
        comment: r.comment || '',
        time: handled ? normalizeTime(r.handleTime) : null
      }
    ]
  }
}

export function handleOpportunityCreateTask(sourceId, action, comment) {
  return handleOpportunityDuplicateApprovalMock(sourceId, {
    result: resultText(action),
    comment
  })
}

export function withdrawOpportunityCreateTask(sourceId, op) {
  return withdrawOpportunityDuplicateApprovalMock(sourceId, op.id)
}
