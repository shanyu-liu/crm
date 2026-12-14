// @ts-nocheck
/**
 * 审批中心适配器：投标费用（申请/延期/还款/结转/转化等） + 合同审批/作废/终止/变更
 * 费用结转（交付立项现金流审批）按审批人配置取人，其余费用审批按超管口径；合同节点审批人从审批人配置取（本人或超管可处理）
 */
import {
  listAllFeeApprovalFlowsMock,
  handleFeeExtensionFlowMock,
  withdrawFeeFlowMock,
  getFeeDetailMock,
  getFeeFlowApplicationMock
} from '../../biddingFee'
import {
  listContractApprovalTasksMock,
  handleApprovalNodeMock,
  getApprovalHistoryMock
} from '../../contractFlow'
import { withdrawContractApprovalMock, nodeApproverOf } from '../../contractFlow'
import {
  findContractMock,
  getContractDetailMock,
  getContractChangePreviewMock
} from '../../contract'
import {
  makeTask,
  assertAdmin,
  resultText,
  submitStep,
  stepResult,
  normalizeTime,
  isMyApplication,
  isMyHandlerId
} from '../shared'
import { runAsApproverOf } from '../../currentDataScope'
import { feeRelated, biddingRelated, customerRelated } from '../related'
import { getDepartmentNameByIdMock, getUserNameByIdMock } from '../../organization'
import { getBiddingNameByIdMock } from '../../bidding'
import { mockUnitDeliveryProjects } from '../../customerBusinessUnit.seed'

const FLOW_STATUS = { 审批中: '待审批', 审批通过: '已通过', 已退回: '已驳回', 已撤回: '已撤回' }
const CONTRACT_STATUS = { 审批中: '待审批', 已通过: '已通过', 已驳回: '已驳回', 已撤回: '已撤回' }

/**
 * 费用延期、超期反馈在工作台单列审批类型（3.5.5.6-5），其余费用审批仍归「投标费用」；
 * 三类共用同一套详情、处理、撤回函数，只是来源类型不同
 */
const FEE_SOURCE_TYPE_BY_CATEGORY = { 费用延期: 'feeExtension', 超期反馈: 'feeOverdue' }

/** 费用类审批的全部来源类型（作废拦截等按来源类型判断的地方共用） */
export const FEE_SOURCE_TYPES = ['biddingFee', 'feeExtension', 'feeOverdue']

/** 投标费用审批任务：sourceId 即派生审批流 id（号段区分申请/延期/还款/结转/转化） */
export function listFeeTasks(op) {
  return listAllFeeApprovalFlowsMock().map((f) => {
    const pending = f.status === '审批中'
    const node = f.nodes?.[1]
    // 按配置取审批人的流程（费用结转 = 交付立项现金流审批）：配置的审批人或超管可处理；其余仍按超管口径
    // 只按编号认人：缺登录态时 op.name 是默认「超级管理员」，按姓名会认错
    const mine =
      op.id != null && (op.isAdmin || (!!f.approverName && Number(f.approverId) === op.id))
    return {
      ...makeTask({
        sourceType: FEE_SOURCE_TYPE_BY_CATEGORY[f.category] || 'biddingFee',
        sourceId: f.id,
        typeName: f.category,
        title: f.biddingName || f.subject,
        applicantName: f.initiator,
        applicantId: f.initiatorId,
        submitTime: f.initiateTime,
        currentNode: pending && node ? node.nodeName : '',
        status: FLOW_STATUS[f.status] || '待审批',
        handleable: !!f.handleable && mine,
        path: '/bidding/fee',
        bizTarget: {
          type: 'biddingFee',
          id: Number(f.entityId),
          tab:
            f.category === '费用延期'
              ? 'extension'
              : f.category === '费用还款'
                ? 'repay'
                : f.category === '超期反馈'
                  ? 'overdue'
                  : 'approval'
        },
        summary: f.subject
      }),
      // handleable 已含「费用未作废」判定；审批中但不可处理的（如已作废）不进待我审批
      _pending: !!f.handleable && mine,
      _handled: !pending && isMyHandlerId(node?.handlerId, op),
      _initiated: isMyApplication(f.initiatorId, op)
    }
  })
}

/** 合同审批任务：变更单单独归「合同变更」，其余三类归「合同审批」 */
export function listContractTasks(op) {
  return listContractApprovalTasksMock().map((t) => {
    const pending = t.status === '审批中'
    const isChange = t.flowType === '合同变更'
    const isArchive = t.flowType === '合同归档'
    const isArchiveVoid = t.flowType === '归档作废'
    const isArchiveRestore = t.flowType === '恢复归档有效'
    // 节点审批人从审批人配置取：本人或超管（可代审）算待我审批。只按编号认人：
    // op.name 缺登录态时是 mock 默认操作人「超级管理员」，按姓名会把超管节点认给任意账号
    const ap = t.currentApprover
    const mine = pending && op.id != null && (op.isAdmin || (!!ap && Number(ap.id) === op.id))
    const handlerIds = t.handlerIds || []
    return {
      ...makeTask({
        sourceType: isArchive
          ? 'contractArchive'
          : isArchiveVoid
            ? 'contractArchiveVoid'
            : isArchiveRestore
              ? 'contractArchiveRestore'
              : isChange
                ? 'contractChange'
                : 'contract',
        sourceId: t.id,
        typeName: t.flowType,
        title: t.contractName,
        applicantName: t.initiator,
        applicantId: t.initiatorId,
        submitTime: t.initiateTime,
        currentNode: pending ? `${t.currentNode}${ap?.name ? `（${ap.name}）` : ''}` : '',
        status: CONTRACT_STATUS[t.status] || '待审批',
        handleable: mine,
        path: `/contract/list?detailId=${t.contractId}`,
        bizTarget: {
          type: 'contract',
          id: Number(t.contractId),
          tab: t.flowType === '合同顺延' ? 'renewal' : 'approval'
        },
        summary: t.customerName
      }),
      _pending: mine,
      // 已处理节点的处理人编号含我即算我已审批（代审记代审人本人编号）
      _handled: handlerIds.some((id) => isMyHandlerId(id, op)),
      _initiated: isMyApplication(t.initiatorId, op)
    }
  })
}

/**
 * 费用申请单 kind → 发起表单：
 * apply=FeeForm（fee_form/fee_extra）、extension=ExtensionDialog（extension_apply）、
 * conversion=FeeConvertDialog/报销/终止支付、repay=RepayDialog、transfer=TransferCostDialog、
 * overdue=OverdueFeedbackDrawer（保证金超期反馈）
 */
const FEE_FORM_KIND = {
  apply: 'feeApply',
  extension: 'feeExtension',
  conversion: 'feeConversion',
  repay: 'feeRepay',
  transfer: 'feeTransfer',
  overdue: 'feeOverdue'
}

/**
 * 报销 / 结转申请单的表单数据（expense）补齐只读回显所需名称：表单里是下拉选择存 id，
 * 回显按 id 读取时反查（部门 / 人员 / 项目 / 合同可改名，不落快照）
 */
function withExpenseNames(record) {
  const e = record?.expense
  if (!e) return record
  const contractOf = (id) => {
    const c = findContractMock(id)
    return c ? { id: c.id, code: c.code, name: c.name } : { id, code: '', name: `合同#${id}` }
  }
  return {
    ...record,
    expense: {
      ...e,
      deptName: e.deptId == null ? '' : getDepartmentNameByIdMock(e.deptId),
      reimburserName: e.reimburserId == null ? '' : getUserNameByIdMock(e.reimburserId),
      biddingName: e.biddingId == null ? '' : getBiddingNameByIdMock(e.biddingId) || '',
      applyDeptName: e.applyDeptId == null ? '' : getDepartmentNameByIdMock(e.applyDeptId),
      contracts: (Array.isArray(e.contractIds) ? e.contractIds : []).map(contractOf),
      items: (Array.isArray(e.items) ? e.items : []).map((it) => ({
        ...it,
        biddingName: it.biddingId == null ? '' : getBiddingNameByIdMock(it.biddingId) || '',
        shareDeptName: it.shareDeptId == null ? '' : getDepartmentNameByIdMock(it.shareDeptId),
        // 结转明细「项目名称」：交付项目名称，回显下拉的兜底选项（交付项目列表取不到时不显示裸 id）
        projectName:
          it.projectId == null
            ? ''
            : mockUnitDeliveryProjects.find((p) => p.id === Number(it.projectId))?.name || ''
      }))
    }
  }
}

/** 费用审批单详情：按发起表单回显申请单（含所属费用上下文） + 节点记录 */
export function feeDetail(sourceId) {
  const f = listAllFeeApprovalFlowsMock().find((x) => x.id === Number(sourceId))
  if (!f) return null
  let fee = null
  try {
    fee = getFeeDetailMock(f.entityId)
  } catch {
    fee = null
  }
  const app = getFeeFlowApplicationMock(f.id)
  const nodes = (f.nodes || []).filter((n) => n.seq > 0)
  return {
    serialNo: f.serialNo,
    form:
      app && fee
        ? {
            kind: FEE_FORM_KIND[app.kind],
            // 费用申请本身即提交内容；其余申请单附所属费用（发起弹窗顶部回显的费用信息）
            entity:
              app.kind === 'apply'
                ? fee
                : { ...withExpenseNames(app.record), fee, subject: f.subject }
          }
        : null,
    related: app ? [...feeRelated(app.kind, fee), ...biddingRelated(fee?.biddingId)] : [],
    history: [
      submitStep(f.initiator, f.initiateTime),
      ...nodes.map((n) => ({
        node: n.nodeName,
        operator: n.approver || '超级管理员',
        result: stepResult(n.result, n.result === '审批中'),
        comment: n.comment,
        time: normalizeTime(n.time)
      }))
    ]
  }
}

/** 合同流程 → 发起表单：起拟表单（basic_info）/ 作废抽屉 / 终止抽屉 / 变更（起拟表单回显改后值） */
const CONTRACT_FORM_KIND = {
  合同审批: 'contract',
  合同变更: 'contract',
  合同作废: 'contractVoid',
  合同终止: 'contractTerminate',
  合同顺延: 'contractExtend'
}

/** 合同表单实体：带编号等派生字段；变更单叠加申请改动（审批人看到的是提交的改后表单） */
function contractEntity(task, contract) {
  try {
    // 变更单：按改后的关联 id 重算派生名称/编号，否则部门/项目/上级合同等仍显示改前值
    if (task.flowType === '合同变更' && task.changeInput) {
      return getContractChangePreviewMock(Number(contract.id), task.changeInput)
    }
    const detail = getContractDetailMock(Number(contract.id))
    // 作废/终止单：原因读发起时定格在任务上的快照（驳回会清空合同上的原因字段）
    return task.reasonSnapshot ? { ...detail, ...task.reasonSnapshot } : { ...detail }
  } catch {
    return { ...contract }
  }
}

/** 合同审批单详情：按发起表单回显（变更单附改动明细） + 岗位节点记录（未到达节点补「未开始」） */
export function contractDetail(sourceId) {
  const t = listContractApprovalTasksMock().find((x) => x.id === Number(sourceId))
  if (!t) return null
  // 审批人查看合同表单、审批历史、所属客户与关联项目不受合同负责人数据范围限制
  return runAsApproverOf(t.approverIds || [], () => contractDetailOf(t))
}

/** 合同审批单详情本体 */
function contractDetailOf(t) {
  const contract = findContractMock(t.contractId)
  const records = getApprovalHistoryMock(Number(t.contractId)).filter((h) => h.taskId === t.id)
  const done = new Set(records.map((h) => h.node))
  // 待处理节点显示当前配置的审批人
  const pendingName = t.currentApprover?.name
  const steps = records.map((h) => ({
    node: h.node,
    // 已处理取处理人；未处理取该节点配置的审批人（待审批节点优先取单据上的当前审批人）
    operator:
      h.approver ||
      (h.result === '待审批' ? pendingName : '') ||
      nodeApproverOf(t.flowType, h.node)?.name ||
      '-',
    result: stepResult(h.result, h.result === '待审批'),
    comment: h.comment,
    time: normalizeTime(h.approveTime)
  }))
  // 种子只铺到当前节点为止，后续节点补成「未开始」让整条链路可见
  if (t.status === '审批中' || t.status === '已撤回') {
    ;(t.nodes || [])
      .filter((n) => !done.has(n))
      // 未开始节点显示该节点配置的审批人（与审批时校验同一口径）
      .forEach((n) =>
        steps.push({
          node: n,
          operator: nodeApproverOf(t.flowType, n)?.name || '-',
          result: '未开始',
          time: null
        })
      )
  }
  const archiveFlow =
    t.flowType === '合同归档' || t.flowType === '归档作废' || t.flowType === '恢复归档有效'
  const archive = archiveFlow ? t.archiveSnapshot || {} : null
  return {
    form: contract
      ? {
          kind: archiveFlow ? 'contractArchive' : CONTRACT_FORM_KIND[t.flowType],
          entity: archiveFlow
            ? {
                ...archive,
                contractId: `${archive.contractCode || contract.code} ${archive.contractName || contract.name}`,
                contractSnapshot: contractEntity(t, contract)
              }
            : contractEntity(t, contract)
        }
      : null,
    changes: (t.changes || []).map(({ label, before, after }) => ({ label, before, after })),
    // 所属客户 + 关联招投标项目（中标签约的合同）
    related: contract
      ? [...customerRelated(contract.customerId), ...biddingRelated(contract.biddingId)]
      : [],
    history: [submitStep(t.initiator, t.initiateTime, `发起${t.flowType}`), ...steps]
  }
}

/** 处理费用审批：先确认该审批流仍可处理，再按号段分发（业务侧不校验操作人，此处兜底） */
export function handleFeeTask(sourceId, action, comment, op) {
  const flow = listAllFeeApprovalFlowsMock().find((f) => f.id === Number(sourceId))
  if (!flow) throw new Error('费用审批不存在')
  // 按配置取审批人的流程：配置人或超管；业务侧再按登录人 assertApprover。其余来源仍是超管口径
  if (!flow.approverName) assertAdmin(op)
  else if (!op.isAdmin && Number(flow.approverId) !== op.id)
    throw new Error('仅指定审批人可处理该审批')
  if (!flow.handleable) throw new Error('该审批已被处理')
  return handleFeeExtensionFlowMock(flow.id, { result: resultText(action), comment })
}

/**
 * 处理合同审批当前节点：请求操作人须是本节点审批人或超管（前置拦截），
 * 业务侧再按当前登录人 assertApprover 认定处理人（与合同详情就地处理同一处理函数）
 */
export function handleContractTask(sourceId, action, comment, op) {
  const task = listContractApprovalTasksMock().find((t) => t.id === Number(sourceId))
  if (!task) throw new Error('审批单不存在')
  const ap = task.currentApprover
  if (!op.isAdmin && !(ap && Number(ap.id) === op.id)) {
    throw new Error('仅指定审批人可处理该审批')
  }
  return handleApprovalNodeMock(Number(sourceId), { result: resultText(action), comment })
}

export function withdrawFeeTask(sourceId, op) {
  return withdrawFeeFlowMock(Number(sourceId), op.id)
}

export function withdrawContractTask(sourceId, op) {
  return withdrawContractApprovalMock(Number(sourceId), op.id)
}
