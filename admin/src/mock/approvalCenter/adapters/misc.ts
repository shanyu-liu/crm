// @ts-nocheck
/**
 * 审批中心适配器：标书材料上传审核 / 证照借阅审批 / 无合同报备审批
 * - 材料与证照借阅：审批按钮权限由角色菜单树配置；状态、驳回理由由业务处理函数统一校验
 * - 无合同报备：审批人只按编号匹配，超管可代审；审批人校验在业务处理函数内（与报备页共用）
 */
import {
  listMaterialAuditRecordsMock,
  auditMaterialMock,
  getBorrowListMock,
  approveBorrowMock,
  getMaterialCurrentUserMock,
  withdrawMaterialAuditMock,
  withdrawBorrowMock
} from '../../biddingMaterial'
import {
  getBlankDraftApprovalListMock,
  handleBlankDraftApprovalMock,
  withdrawBlankDraftApprovalMock
} from '../../blankDraftApproval'
import {
  makeTask,
  resultText,
  submitStep,
  singleStep,
  isMyApplication,
  isMyHandlerId
} from '../shared'
import { borrowRelated } from '../related'
import { currentUser } from '../../currentUser'

const AUDIT_STATUS = { 待审核: '待审批', 已通过: '已通过', 已驳回: '已驳回', 已撤回: '已撤回' }
const BORROW_STATUS = { 待审批: '待审批', 已借出: '已通过', 已驳回: '已驳回', 已撤回: '已撤回' }
const BLANK_STATUS = { 审批中: '待审批', 审批通过: '已通过', 已驳回: '已驳回', 已撤回: '已撤回' }
// 审批中心汇总全部审批单，不受借阅记录页的组织数据范围限制（各视角再按审批人/申请人划分）
const ALL = { page: 1, pageSize: 100000, scope: 'all' }

/**
 * 材料审核 / 借阅审批的操作人前置校验：须取得当前登录人
 * op 已由 operatorOf 按当前登录人生成（不采信请求 operatorId），原先「op.id 须等于登录人」的比较恒成立，已去掉；
 * 具体审批权限由业务处理函数按登录人判定
 */
function assertMaterialOperator(op) {
  if (op?.id == null) throw new Error('未获取到当前登录人')
}

/** 材料上传审核任务 */
export function listMaterialAuditTasks(op) {
  return listMaterialAuditRecordsMock().map((m) => {
    const pending = m.auditStatus === '待审核'
    return {
      ...makeTask({
        sourceType: 'materialAudit',
        sourceId: m.id,
        typeName: '材料上传审核',
        title: m.materialName,
        // 上传人编号（种子加载期按唯一姓名回填，运行时上传取登录人档案编号）：撤回与申请部门按编号认人
        applicantName: m.uploader,
        applicantId: m.uploaderId,
        // 重新提交后按最近一次提交时间显示；首次提交即上传时间
        submitTime: m.submitTime || m.uploadTime,
        currentNode: pending ? '材料审核' : '',
        status: AUDIT_STATUS[m.auditStatus] || '待审批',
        handleable: pending && !!getMaterialCurrentUserMock().canAudit,
        path: '/bidding/material',
        summary: m.description
      }),
      // 由按钮权限控制：有材料审核按钮权限的登录人即可在待我审批中看到（超管天然具备）
      _pending: pending && !!getMaterialCurrentUserMock().canAudit && op.id != null,
      _handled: !pending && isMyHandlerId(m.auditorId, op),
      _initiated: isMyApplication(m.uploaderId, op)
    }
  })
}

/** 证照借阅审批任务（统一在工作台处理；企业资信库只保留借阅记录查看；标书材料不设借阅） */
export function listMaterialBorrowTasks(op) {
  return getBorrowListMock(ALL).list.map((b) => {
    const pending = b.status === '待审批'
    return {
      ...makeTask({
        sourceType: 'materialBorrow',
        sourceId: b.id,
        typeName: '证照借阅',
        title: b.licenseName,
        applicantName: b.applicant,
        applicantId: b.applicantId,
        submitTime: b.applyTime,
        currentNode: pending ? '借阅审批' : '',
        status: BORROW_STATUS[b.status] || '待审批',
        handleable: pending && !!getMaterialCurrentUserMock().canBorrowApprove,
        path: '/bidding/credit',
        bizTarget: { type: 'creditLicense', id: Number(b.materialId) },
        summary: `${b.startDate} 至 ${b.endDate}｜${b.purpose}`
      }),
      // 由按钮权限控制：有借阅审批按钮权限的登录人即可在待我审批中看到（超管天然具备）
      _pending: pending && !!getMaterialCurrentUserMock().canBorrowApprove && op.id != null,
      _handled: !pending && isMyHandlerId(b.handlerId, op),
      // 只按人员档案编号匹配本人申请，同名人员互不串；编号缺失的不算我发起的（不按姓名兜底）
      _initiated: isMyApplication(b.applicantId, op)
    }
  })
}

/**
 * 报备是否指派给当前操作人：只按审批人编号认人；必须同时有登录人 id
 * （缺 id 时 op.name 是 mock 默认操作人，不能据此认领）
 */
function isBlankDraftMine(a, op) {
  // 审批人编号为空一律不认领：存量种子已在加载期按唯一姓名回填，按姓名兜底会让同名的另一个人认领
  if (op.id == null || a.approverId == null) return false
  return Number(a.approverId) === op.id
}

/** 无合同报备审批任务：指定审批人本人，或超管（可代审） */
export function listBlankDraftTasks(op) {
  return getBlankDraftApprovalListMock(ALL).list.map((a) => {
    const pending = a.status === '审批中'
    const assigned = isBlankDraftMine(a, op)
    const mine = assigned || (op.id != null && op.isAdmin)
    return {
      ...makeTask({
        sourceType: 'blankDraft',
        sourceId: a.id,
        typeName: '无合同报备',
        title: a.applyContent,
        applicantName: a.applicant,
        // 申请人一律给人员档案编号（与其它来源同口径）：申请部门按档案取，认人走下方 _initiated
        applicantId: a.applicantPersonId,
        submitTime: a.applyTime,
        currentNode: pending ? `审批（${a.approver}）` : '',
        status: BLANK_STATUS[a.status] || '待审批',
        handleable: pending && mine,
        path: '/contract/blank-draft-approval',
        bizTarget: { type: 'blankDraft', id: Number(a.id) },
        summary: a.applyItem
      }),
      _pending: pending && mine,
      // 处理人编号是我算我已审批（代审记代审人本人编号）；存量无处理人的按审批人编号是我
      _handled: !pending && (a.handlerName ? isMyHandlerId(a.handlerId, op) : assigned),
      _initiated: isMyApplication(a.applicantPersonId, op)
    }
  })
}

/** 材料上传审核单详情 */
export function materialAuditDetail(sourceId) {
  const m = listMaterialAuditRecordsMock().find((x) => x.id === Number(sourceId))
  if (!m) return null
  return {
    // 上传材料表（UploadDialog）：材料名称 / 所属分类 / 文件 / 材料说明
    form: { kind: 'material', entity: { ...m } },
    history: [
      // 重新提交后取最近一次提交时间，与审批中心列表的提交时间同口径
      submitStep(m.uploader, m.submitTime || m.uploadTime, '上传材料'),
      singleStep(
        '材料审核',
        m.auditStatus,
        '待审核',
        m.auditor || '超级管理员',
        m.auditRemark,
        m.auditTime
      )
    ]
  }
}

/** 证照借阅审批单详情 */
export function materialBorrowDetail(sourceId) {
  const b = getBorrowListMock(ALL).list.find((x) => x.id === Number(sourceId))
  if (!b) return null
  return {
    // 借阅申请表（BorrowApplyDialog）：借阅证照 / 使用时间 / 借阅用途
    form: { kind: 'materialBorrow', entity: { ...b } },
    related: borrowRelated(b),
    history: [
      submitStep(b.applicant, b.applyTime, '申请借阅'),
      singleStep(
        '借阅审批',
        b.status,
        '待审批',
        b.approver || '超级管理员',
        b.approveRemark,
        b.approveTime
      )
    ]
  }
}

/** 无合同报备审批单详情：审批意见与实际处理人读业务侧落库值（存量种子无此字段时回落审批人） */
export function blankDraftDetail(sourceId) {
  const a = getBlankDraftApprovalListMock(ALL).list.find((x) => x.id === Number(sourceId))
  if (!a) return null
  return {
    serialNo: a.code,
    // 报备申请表（blank-draft-approval · apply_form 编排）
    form: { kind: 'blankDraft', entity: { ...a } },
    history: [
      submitStep(a.applicant, a.applyTime, '发起报备'),
      singleStep(
        '审批',
        a.status,
        '审批中',
        a.handlerName || a.approver,
        a.approveComment || '',
        a.handleTime || null
      )
    ]
  }
}

/**
 * 处理材料审核：与页面调用同一个业务函数，待审核状态、驳回理由和当前人的按钮权限由 auditMaterialMock 校验
 */
export function handleMaterialAuditTask(sourceId, action, comment, op) {
  assertMaterialOperator(op)
  return auditMaterialMock(Number(sourceId), { pass: action === 'approve', auditRemark: comment })
}

/**
 * 处理借阅审批：与页面调用同一个业务函数，待审批状态、驳回理由和当前人的按钮权限由 approveBorrowMock 校验
 */
export function handleMaterialBorrowTask(sourceId, action, comment, op) {
  assertMaterialOperator(op)
  return approveBorrowMock(Number(sourceId), { pass: action === 'approve', approveRemark: comment })
}

/**
 * 处理无合同报备：校验审批人姓名（超管可代审，记录写「XX（代 审批人）」），驳回原因必填；
 * 审批意见与实际处理人传给业务侧落库。业务侧 id 用严格相等，必须传数字
 */
export function handleBlankDraftTask(sourceId, action, comment, op) {
  const record = getBlankDraftApprovalListMock(ALL).list.find((a) => a.id === Number(sourceId))
  if (!record) throw new Error('审批记录不存在')
  if (record.status !== '审批中') throw new Error('该审批已被处理')
  const text = String(comment ?? '').trim()
  if (action === 'reject' && !text) throw new Error('驳回时请填写审批意见')
  // 请求操作人前置拦截（与列表 mine 同口径）；审批人校验与处理人认定在业务处理函数内，
  // 报备页与工作台共用 handleBlankDraftApprovalMock 同一套校验
  if (!isBlankDraftMine(record, op) && !op.isAdmin) throw new Error('仅指定审批人可处理该审批')
  return handleBlankDraftApprovalMock(Number(sourceId), {
    result: resultText(action),
    comment: text
  })
}

export function withdrawMaterialAuditTask(sourceId, op) {
  // 身份由 mock 侧取登录人，不再传操作人编号
  return withdrawMaterialAuditMock(Number(sourceId))
}

export function withdrawMaterialBorrowTask(sourceId, op) {
  return withdrawBorrowMock(Number(sourceId), currentUser().id)
}

export function withdrawBlankDraftTask(sourceId, op) {
  return withdrawBlankDraftApprovalMock(Number(sourceId), op.id)
}
