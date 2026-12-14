// @ts-nocheck
/**
 * 工作台审批中心 Mock：汇总全系统审批来源，统一列表与就地处理
 *
 * 只被 src/mock/index.ts 在末尾注册时 import；各来源适配器在请求时才读业务数据（函数体内调用不撞 TDZ）。
 * 本层不存业务审批数据：审批与撤回均委托各来源处理，撤回映射只用于统一列表状态和操作轨迹。
 */
import { getMockRequestSource, setMockRequestSource } from '@/utils/http/mockRegistry'
import { operatorOf, assertAction } from './shared'
import {
  listBiddingCostTasks,
  handleBiddingCostTask,
  biddingCostDetail,
  withdrawBiddingCostTask
} from './adapters/biddingCost'

/** 审批日志来源标记 */
const APPROVAL_CENTER_SOURCE = '工作台审批中心'
import { getPersonDepartmentNameMock } from '../organization'
import { getCustomerGradeByIdMock, getCustomerNameByIdMock } from '../customer'
import {
  approvalWithdrawalKey,
  getApprovalWithdrawalMock,
  markApprovalWithdrawnMock
} from './withdrawState'
import {
  listCustomerTasks,
  handleCustomerTask,
  customerDetail,
  withdrawCustomerTask
} from './adapters/customer'
import {
  listClueConvertTasks,
  handleClueConvertTask,
  clueConvertDetail,
  withdrawClueConvertTask
} from './adapters/clue'
import {
  listOpportunityConvertTasks,
  handleOpportunityConvertTask,
  opportunityConvertDetail,
  withdrawOpportunityConvertTask
} from './adapters/opportunity'
import {
  listOpportunityCreateTasks,
  handleOpportunityCreateTask,
  opportunityCreateDetail,
  withdrawOpportunityCreateTask
} from './adapters/opportunityCreate'
import {
  listBiddingInitTasks,
  listBidDocReviewTasks,
  listBiddingVoidTasks,
  listBiddingResultSubmitTasks,
  handleBiddingInitTask,
  withdrawBiddingInitTask,
  handleBiddingVoidTask,
  handleBiddingResultSubmitTask,
  biddingInitDetail,
  bidDocReviewDetail,
  biddingVoidDetail,
  biddingResultSubmitDetail,
  withdrawBiddingVoidTask,
  withdrawBiddingResultSubmitTask,
  withdrawBidDocReviewTask
} from './adapters/bidding'
import {
  FEE_SOURCE_TYPES,
  listFeeTasks,
  listContractTasks,
  handleFeeTask,
  handleContractTask,
  feeDetail,
  contractDetail,
  withdrawFeeTask,
  withdrawContractTask
} from './adapters/finance'
import {
  listMaterialAuditTasks,
  listMaterialBorrowTasks,
  listBlankDraftTasks,
  handleMaterialAuditTask,
  handleMaterialBorrowTask,
  handleBlankDraftTask,
  materialAuditDetail,
  materialBorrowDetail,
  blankDraftDetail,
  withdrawMaterialAuditTask,
  withdrawMaterialBorrowTask,
  withdrawBlankDraftTask
} from './adapters/misc'

/** 来源类型 → 中文名（顺序即左侧类型导航顺序） */
const SOURCE_TYPES = [
  ['customer', '客户'],
  ['keyPerson', '关键人'],
  ['businessUnit', '经营单元'],
  ['clueConvert', '线索转商机'],
  ['opportunityCreate', '重复商机创建'],
  ['opportunityConvert', '商机转招投标'],
  ['contract', '合同审批'],
  ['contractChange', '合同变更'],
  ['contractArchive', '合同归档'],
  ['contractArchiveVoid', '归档作废'],
  ['contractArchiveRestore', '恢复归档有效'],
  ['biddingInit', '立项审批'],
  ['biddingCost', '成本测算审批'],
  ['bidDocReview', '标书审核'],
  ['blankDraft', '无合同报备'],
  ['biddingFee', '投标费用'],
  // 费用延期、超期反馈单列类型（3.5.5.6-5）；导航名与列表行类型名一致
  ['feeExtension', '费用延期'],
  ['feeOverdue', '超期反馈'],
  ['biddingResultSubmit', '开标结果'],
  ['biddingVoid', '作废审批'],
  ['materialAudit', '材料上传审核'],
  // 证照借阅：仅资质证照（标书材料不设借阅）；导航名与列表行类型名一致
  ['materialBorrow', '证照借阅']
]

/** 列表来源（一个函数可产出多个 sourceType，如客户适配器产出客户/关键人/经营单元） */
const LISTERS = [
  listCustomerTasks,
  listClueConvertTasks,
  listOpportunityCreateTasks,
  listOpportunityConvertTasks,
  listContractTasks,
  listBiddingInitTasks,
  listBiddingCostTasks,
  listBidDocReviewTasks,
  listBlankDraftTasks,
  listFeeTasks,
  listBiddingVoidTasks,
  listBiddingResultSubmitTasks,
  listMaterialAuditTasks,
  listMaterialBorrowTasks
]

/** 处理分发表：标书审核不在此列（需录入校验结论，只能去标书审核页处理） */
const HANDLERS = {
  customer: handleCustomerTask,
  keyPerson: handleCustomerTask,
  businessUnit: handleCustomerTask,
  clueConvert: handleClueConvertTask,
  opportunityCreate: handleOpportunityCreateTask,
  opportunityConvert: handleOpportunityConvertTask,
  contract: handleContractTask,
  contractChange: handleContractTask,
  contractArchive: handleContractTask,
  contractArchiveVoid: handleContractTask,
  contractArchiveRestore: handleContractTask,
  biddingInit: handleBiddingInitTask,
  biddingCost: handleBiddingCostTask,
  blankDraft: handleBlankDraftTask,
  biddingFee: handleFeeTask,
  feeExtension: handleFeeTask,
  feeOverdue: handleFeeTask,
  biddingVoid: handleBiddingVoidTask,
  biddingResultSubmit: handleBiddingResultSubmitTask,
  materialAudit: handleMaterialAuditTask,
  materialBorrow: handleMaterialBorrowTask
}

/** 审批单详情：[任务列表函数, 详情函数]；任务列表用于取同一口径的概要与 handleable */
const DETAILS = {
  customer: [listCustomerTasks, customerDetail],
  keyPerson: [listCustomerTasks, customerDetail],
  businessUnit: [listCustomerTasks, customerDetail],
  clueConvert: [listClueConvertTasks, clueConvertDetail],
  opportunityCreate: [listOpportunityCreateTasks, opportunityCreateDetail],
  opportunityConvert: [listOpportunityConvertTasks, opportunityConvertDetail],
  contract: [listContractTasks, contractDetail],
  contractChange: [listContractTasks, contractDetail],
  contractArchive: [listContractTasks, contractDetail],
  contractArchiveVoid: [listContractTasks, contractDetail],
  contractArchiveRestore: [listContractTasks, contractDetail],
  biddingInit: [listBiddingInitTasks, biddingInitDetail],
  biddingCost: [listBiddingCostTasks, biddingCostDetail],
  bidDocReview: [listBidDocReviewTasks, bidDocReviewDetail],
  blankDraft: [listBlankDraftTasks, blankDraftDetail],
  biddingFee: [listFeeTasks, feeDetail],
  feeExtension: [listFeeTasks, feeDetail],
  feeOverdue: [listFeeTasks, feeDetail],
  biddingVoid: [listBiddingVoidTasks, biddingVoidDetail],
  biddingResultSubmit: [listBiddingResultSubmitTasks, biddingResultSubmitDetail],
  materialAudit: [listMaterialAuditTasks, materialAuditDetail],
  materialBorrow: [listMaterialBorrowTasks, materialBorrowDetail]
}

const VIEW_FLAG = { pending: '_pending', handled: '_handled', initiated: '_initiated' }

/** 去掉视角标记，返回对外的任务结构 */
function strip(task) {
  const { _pending, _handled, _initiated, ...rest } = task
  return rest
}

/**
 * 多节点来源：「我已审批」按各节点的真实通过/驳回结论认人，撤回不会抹掉已处理的前序节点。
 * 其余来源只有一个审批节点，撤回只能发生在该节点处理之前，撤回单上记的处理人是撤回人而非审批人
 */
const MULTI_NODE_SOURCES = new Set([
  'biddingInit',
  'biddingCost',
  'bidDocReview',
  'contract',
  'contractChange',
  'contractArchive',
  'contractArchiveVoid',
  'contractArchiveRestore'
])

/**
 * 将统一撤回记录叠加到来源任务，确保各来源以一致的终态展示与拦截。
 * 已撤回的单仍留在处理过前序节点的审批人的「我已审批」中，状态显示「已撤回」
 */
function applyWithdrawal(task) {
  const record = getApprovalWithdrawalMock(approvalWithdrawalKey(task.sourceType, task.sourceId))
  const withdrawn = !!record || task.status === '已撤回'
  if (!withdrawn) return task
  const handled = MULTI_NODE_SOURCES.has(task.sourceType) && !!task._handled
  if (!record) return { ...task, _handled: handled }
  return {
    ...task,
    status: '已撤回',
    currentNode: '',
    handleable: false,
    _pending: false,
    _handled: handled,
    _initiated: task._initiated
  }
}

function withdrawalRecordOf(task) {
  return getApprovalWithdrawalMock(approvalWithdrawalKey(task.sourceType, task.sourceId))
}

function isApplicant(task, op) {
  // 只认各适配器按来源的人员档案编号算出的 _initiated（isMyApplication）。不再拿 task.applicantId 直接比：
  // 无合同报备的 applicantId 是登录账号编号，账号 3（市场专员）会撞上档案 3（李四）
  return op.id != null && !!task._initiated
}

const WITHDRAWERS = {
  customer: withdrawCustomerTask,
  keyPerson: withdrawCustomerTask,
  businessUnit: withdrawCustomerTask,
  clueConvert: withdrawClueConvertTask,
  opportunityCreate: withdrawOpportunityCreateTask,
  opportunityConvert: withdrawOpportunityConvertTask,
  contract: withdrawContractTask,
  contractChange: withdrawContractTask,
  contractArchive: withdrawContractTask,
  contractArchiveVoid: withdrawContractTask,
  contractArchiveRestore: withdrawContractTask,
  biddingInit: withdrawBiddingInitTask,
  biddingCost: withdrawBiddingCostTask,
  bidDocReview: withdrawBidDocReviewTask,
  blankDraft: withdrawBlankDraftTask,
  biddingFee: withdrawFeeTask,
  feeExtension: withdrawFeeTask,
  feeOverdue: withdrawFeeTask,
  biddingVoid: withdrawBiddingVoidTask,
  biddingResultSubmit: withdrawBiddingResultSubmitTask,
  materialAudit: withdrawMaterialAuditTask,
  materialBorrow: withdrawMaterialBorrowTask
}

/**
 * 补申请部门：按申请人 ID 取各自所在部门（同名人员不串用）；部门可改名，读取时派生不落快照。
 * 只记了姓名的演示种子按初始档案定位到人，不受运行时新增同名用户影响
 */
function withApplicantDept(task) {
  const detail = task.customerId != null ? null : DETAILS[task.sourceType]?.[1](task.sourceId)
  const entities = [
    detail?.form?.entity,
    ...(detail?.related || []).map((b) =>
      b.kind === 'customerBrief' && b.entity ? { ...b.entity, customerId: b.entity.id } : b.entity
    )
  ]
  const customerId =
    task.customerId ?? entities.find((e) => e?.customerId != null)?.customerId ?? null
  return {
    ...task,
    customerId,
    customerName: getCustomerNameByIdMock(customerId),
    customerGrade: getCustomerGradeByIdMock(customerId),
    applicantDeptName: getPersonDepartmentNameMock(task.applicantId, task.applicantName)
  }
}

/**
 * GET /admin/crm/approval-center/list
 * @param params view / sourceType / sourceTypes(逗号分隔) / keyword / current / size / operatorId
 * @returns { records, total, typeCounts } typeCounts 不受 sourceType 筛选影响
 */
export function listApprovalCenterMock(params = {}) {
  const op = operatorOf(params)
  const flag = VIEW_FLAG[params.view] || VIEW_FLAG.pending
  const keyword = String(params.keyword || '').trim()
  const current = Math.max(1, Number(params.current) || 1)
  const size = Math.min(1000, Math.max(1, Number(params.size) || 15))

  let tasks = LISTERS.flatMap((fn) => fn(op))
    .map(applyWithdrawal)
    .filter((t) => t[flag])
  if (keyword) {
    tasks = tasks.filter(
      (t) =>
        t.title?.includes(keyword) ||
        t.applicantName?.includes(keyword) ||
        t.summary?.includes(keyword)
    )
  }
  const typeCounts = SOURCE_TYPES.map(([sourceType, typeName]) => ({
    sourceType,
    typeName,
    count: tasks.filter((t) => t.sourceType === sourceType).length
  }))
  if (params.sourceType) tasks = tasks.filter((t) => t.sourceType === params.sourceType)
  else if (params.sourceTypes) {
    const types = String(params.sourceTypes).split(',').filter(Boolean)
    tasks = tasks.filter((t) => types.includes(t.sourceType))
  }
  // 待我审批按提交时间升序（先到先审），其余视角按时间倒序
  tasks.sort((a, b) =>
    flag === '_pending'
      ? a.submitTime.localeCompare(b.submitTime)
      : b.submitTime.localeCompare(a.submitTime)
  )
  const start = (current - 1) * size
  return {
    records: tasks
      .slice(start, start + size)
      .map(strip)
      .map(withApplicantDept),
    total: tasks.length,
    typeCounts
  }
}

/**
 * GET /admin/crm/approval-center/detail
 * @param params sourceType / sourceId / operatorId
 * @returns { task, serialNo, form, changes, related, history }
 */
export function getApprovalCenterDetailMock(params = {}) {
  const entry = DETAILS[params.sourceType]
  if (!entry) throw new Error('审批类型不存在')
  const [lister, detailOf] = entry
  const op = operatorOf(params)
  const task = lister(op)
    .map(applyWithdrawal)
    .find(
      (t) => t.sourceType === params.sourceType && String(t.sourceId) === String(params.sourceId)
    )
  if (!task) throw new Error('审批单不存在或已删除')
  // 只有申请人、经手/待处理的节点审批人与管理员可查看审批单
  if (!op.isAdmin && !task._pending && !task._handled && !task._initiated) {
    throw new Error('无权查看该审批单')
  }
  const detail = detailOf(task.sourceId, task)
  if (!detail) throw new Error('审批单不存在或已删除')
  const withdrawal = withdrawalRecordOf(task)
  const history = (detail.history || []).map((step) =>
    withdrawal && step.result === '待处理' ? { ...step, result: '未开始' } : step
  )
  if (withdrawal) {
    history.push({
      node: '申请人撤回',
      operator: withdrawal.operator.name || '-',
      result: '撤回',
      comment: '申请人主动撤回审批申请',
      time: withdrawal.time
    })
  }
  return {
    task: withApplicantDept(strip(task)),
    changes: [],
    related: [],
    ...detail,
    history
  }
}

/**
 * POST /admin/crm/approval-center/handle action=withdraw
 * 统一处理申请人撤回：按来源读取当前任务，校验本人和在途状态后记录撤回状态。
 */
export function withdrawApprovalCenterMock(data = {}) {
  const op = operatorOf(data)
  if (op.id == null) throw new Error('未获取到当前登录人')
  const tasks = LISTERS.flatMap((fn) => fn(op))
  const task = tasks.find(
    (item) => item.sourceType === data.sourceType && String(item.sourceId) === String(data.sourceId)
  )
  if (!task) throw new Error('审批单不存在或已删除')
  // 材料上传审核的申请人即上传人，提示与上传审核列表撤回同口径（D28）；其余来源仍按申请人
  if (!isApplicant(task, op)) {
    throw new Error(
      task.sourceType === 'materialAudit' ? '仅上传人本人可撤回' : '仅申请人本人可撤回'
    )
  }
  if (withdrawalRecordOf(task)) throw new Error('该审批已撤回')
  if (task.status !== '待审批') throw new Error('仅审批中的申请可撤回')
  const withdrawer = WITHDRAWERS[task.sourceType]
  if (!withdrawer) throw new Error('该类型审批暂不支持撤回')
  withdrawer(task.sourceId, op)
  markApprovalWithdrawnMock(approvalWithdrawalKey(task.sourceType, task.sourceId), op)
  return true
}

/**
 * 已作废单据的拦截提示：费用作废后其审批流仍为审批中但不可处理，
 * 业务侧只会报「已被处理」，此处先给出准确文案
 */
function assertNotVoided(data, op) {
  if (!FEE_SOURCE_TYPES.includes(data.sourceType) || !op.isAdmin) return
  const task = listFeeTasks(op).find((t) => String(t.sourceId) === String(data.sourceId))
  if (task && task.status === '待审批' && !task.handleable) {
    throw new Error('该单据已作废，无需处理')
  }
}

/**
 * POST /admin/crm/approval-center/handle
 * @param data sourceType / sourceId / action / comment / operatorId
 */
export function handleApprovalCenterMock(data = {}) {
  const op = operatorOf(data)
  if (op.id == null) throw new Error('未获取到当前登录人')
  if (data.action === 'withdraw') return withdrawApprovalCenterMock(data)
  const withdrawn = getApprovalWithdrawalMock(approvalWithdrawalKey(data.sourceType, data.sourceId))
  if (withdrawn) throw new Error('该审批已撤回')
  const handler = HANDLERS[data.sourceType]
  if (!handler) throw new Error('该类审批请前往业务页面处理')
  const comment = String(data.comment ?? '').trim()
  assertAction(data.action, comment)
  assertNotVoided(data, op)
  // 处理期间标注请求来源：各业务处理函数写的审批日志摘要前自动带「【工作台审批中心】」
  // （引擎按 getMockRequestSource 加前缀），日志仍挂被审批的业务实体
  // 结束时恢复原值而非清空：批量导入等外层标记在异步提交期间仍需保留
  const prevSource = getMockRequestSource()
  setMockRequestSource(APPROVAL_CENTER_SOURCE)
  try {
    handler(data.sourceId, data.action, comment, op, data)
  } finally {
    setMockRequestSource(prevSource)
  }
  return true
}
