// @ts-nocheck
/**
 * 审批中心适配器：客户 / 关键人 / 经营单元 的新增与变更审批
 * 判定：待我审批按申请单 approverId（超管可代审）；我已审批按 handlerId 编号；我发起的按 submitterId 编号
 */
import {
  listCustomerApprovalRequests,
  handleCustomerApprovalRequestMock,
  withdrawCustomerApprovalRequestMock,
  withApprovalMeta,
  getCustomerApprovalTargetMock
} from '../../customerApproval'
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

const SOURCE_OF = {
  customer: 'customer',
  customerKeyPerson: 'keyPerson',
  customerBusinessUnit: 'businessUnit'
}
const TARGET_LABEL = {
  customer: '客户',
  customerKeyPerson: '关键人',
  customerBusinessUnit: '经营单元'
}
const ACTION_LABEL = { create: '新增', update: '变更' }
// 申请单状态 → 统一状态（作废无人作结论，归「已撤回」）
const STATUS = {
  审批中: '待审批',
  审批通过: '已通过',
  已驳回: '已驳回',
  已作废: '已撤回',
  已撤回: '已撤回'
}

/** 列出全部客户类审批任务并标注三视角归属 */
export function listCustomerTasks(op) {
  return listCustomerApprovalRequests().map((r) => {
    const pending = r.status === '审批中'
    const mine = op.id != null && (op.id === r.approverId || op.isAdmin)
    return {
      ...makeTask({
        sourceType: SOURCE_OF[r.targetType],
        sourceId: r.id,
        typeName: `${TARGET_LABEL[r.targetType]}${ACTION_LABEL[r.action]}`,
        title: r.targetName,
        applicantName: r.submitter,
        applicantId: r.submitterId,
        submitTime: r.submitTime,
        currentNode: pending ? `审批（${r.approverName}）` : '',
        status: STATUS[r.status] || '待审批',
        handleable: pending && mine,
        path: '/customer/archive',
        bizTarget: {
          type: 'customer',
          id: Number(r.customerId),
          tab:
            r.targetType === 'customerKeyPerson'
              ? 'keyPerson'
              : r.targetType === 'customerBusinessUnit'
                ? 'businessUnit'
                : 'approval'
        },
        summary: r.changes?.length ? `变更 ${r.changes.length} 项字段` : ''
      }),
      _pending: pending && mine,
      _handled: !pending && isMyHandlerId(r.handlerId, op),
      _initiated: isMyApplication(r.submitterId, op)
    }
  })
}

/**
 * 审批单详情：按发起表单回显提交内容（新增=入库记录，变更=改后值）；变更单另附改动前后对比
 */
export function customerDetail(sourceId) {
  const r = listCustomerApprovalRequests().find((x) => x.id === Number(sourceId))
  if (!r) return null
  const record = getCustomerApprovalTargetMock(r.id)
  const isUpdate = r.action === 'update'
  const handled = r.status !== '审批中'
  const what = `${TARGET_LABEL[r.targetType]}${ACTION_LABEL[r.action]}`
  const entity =
    record && r.targetType === 'customer' ? withApprovalMeta('customer', record) : record
  const changes = (r.changes || []).map(({ label, before, after }) => ({ label, before, after }))
  return {
    serialNo: r.serialNo,
    // 表单类型与来源同口径（keyPerson / businessUnit），不能直接用 targetType，否则前端分不到回显组件
    form: entity ? { kind: SOURCE_OF[r.targetType], entity } : null,
    changes: isUpdate ? changes : [],
    // 关键人 / 经营单元：附所属客户摘要（客户审批的申请内容本身就是客户档案，不重复）
    // 审批人查看所属客户摘要不受客户负责人数据范围限制
    related:
      r.targetType === 'customer'
        ? []
        : runAsApproverOf([r.approverId], () => customerRelated(r.customerId)),
    history: [
      submitStep(r.submitter, r.submitTime, `提交${what}`),
      {
        node: '审批',
        operator: (handled && r.handler) || r.approverName || '-',
        result: handled ? stepResult(r.status) : '待处理',
        comment: r.comment || '',
        time: handled ? normalizeTime(r.handleTime) : null
      }
    ]
  }
}

/** 处理客户类审批（校验审批人/状态/意见由业务侧 handleRequest 负责） */
export function handleCustomerTask(sourceId, action, comment, op) {
  return handleCustomerApprovalRequestMock(sourceId, {
    result: resultText(action),
    comment,
    operatorId: op.id
  })
}

export function withdrawCustomerTask(sourceId, op) {
  return withdrawCustomerApprovalRequestMock(sourceId, op.id)
}
