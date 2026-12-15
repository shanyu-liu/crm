// @ts-nocheck
/**
 * 合同流程 Mock 数据（提交审批 + 审批待办/历史 + 档案归档 + 续签顺延）
 * - 列表统一返回 { list, pagination: { page, pageSize, total } }
 */

import { recordAudit } from './auditLog'
// 归档记录自身的操作日志：该模块不反向 import 本文件，取数函数与可见性判断经 bindContractArchiveAudit 注入
import {
  applicantOf,
  archiveNoSuffix,
  bindContractArchiveAudit,
  recordArchiveCreate,
  recordArchiveDelete,
  recordArchiveReArchive
} from './contractArchiveAudit'
import {
  mockContracts,
  getContractCustomerIdByIdMock,
  findContractMock,
  transitionContractMock,
  assertCanSubmitMock,
  assertCanApplyVoidMock,
  assertCanApplyTerminateMock,
  previewContractChangeMock,
  applyContractChangeMock,
  validateContractChangeMock,
  getContractDetailMock,
  canViewContractMock,
  VOID_REASON_NAMES
} from './contract'
import { assertContractComplete } from './contractCompleteness'
import { closeContractExpiryCluesMock } from './clue'
import { getAuditOperator } from './auditLog'
import {
  ARCHIVABLE_STATUSES,
  ARCHIVE_SCAN_MAX_COUNT,
  ARCHIVE_SCAN_EXCEED_MESSAGE,
  EFFECTIVE_STATUSES,
  canApplyChange
} from '@/config/contractRules'
import {
  getCustomerCodeByIdMock,
  getCustomerNameByIdMock,
  registerCustomerRefChecker
} from './customer'
import { matchBizCode } from './bizCode'
// 零依赖模块：日期归一（纯函数）与当前时间格式化，不改求值顺序
import { toDateKey } from './contractFilter'
import { parsePersonIdParam, samePersonId } from './personFilter'
import { nowDateTime } from '@/utils/dataprocess/format'
// 审批人配置 / 当前登录人 / 人员校验 / 待办：只在函数体内调用，模块顶层不求值，不会撞 TDZ
import { getNodeApprover } from './approverConfig'
import { assertApprover, currentUser } from './currentUser'
import { backfillPersonIdsByUniqueName, getUserNameByIdMock } from './organization'
import {
  assertCurrentUserCanAccessData,
  currentUserCanAccessData,
  currentUserIsApproverOf,
  runAsApproverOf
} from './currentDataScope'

function assertContractDataAccess(contractId) {
  const contract = findContractMock(contractId)
  if (!contract) throw new Error('合同不存在')
  assertCurrentUserCanAccessData(contract.ownerId, '合同')
  return contract
}

// ==================== 审批单与审批历史 ====================
// 审批单（mockApprovals）与节点历史（mockHistories）由合同主表状态派生生成，不手写字面量：
// 手写种子与合同状态是两份真相，状态九态重做后极易出现「合同已审批通过、审批单还挂在法务」的矛盾。
// 合同状态是唯一真相，此处按状态反推出一条与之自洽的审批轨迹。

/** 节点序列：合同审批走 部门经理 → 法务 → 总经理；作废/终止走 部门经理 → 总经理 */
export const FLOW_NODES = {
  合同审批: ['部门经理', '法务', '总经理'],
  合同作废: ['部门经理', '总经理'],
  合同终止: ['部门经理', '总经理'],
  // 已生效合同改基本信息：与合同审批同链路，法务须复核条款变化
  合同变更: ['部门经理', '法务', '总经理'],
  // 顺延：节点暂同作废/终止，后续接入公司 BPM 后由其配置
  合同顺延: ['部门经理', '总经理']
}
/**
 * 流程类型 → 审批人配置流程键（approverConfig）：
 * 合同审批/变更走 contract（部门经理/法务/总经理），作废/终止/顺延走 contractChange（部门经理/总经理）
 */
const FLOW_APPROVER_KEY = {
  合同审批: 'contract',
  合同变更: 'contract',
  合同作废: 'contractChange',
  合同终止: 'contractChange',
  合同顺延: 'contractChange'
}

/** 取某流程某节点当前配置的审批人 { id, name }（读取时实时取，配置换人后在途单随之换人） */
export function nodeApproverOf(flowType, nodeName) {
  return getNodeApprover(FLOW_APPROVER_KEY[flowType] || 'contract', nodeName)
}

/**
 * 演示种子已处理节点的处理人：取该流程该节点配置的审批人，姓名与编号成对写入。
 * 审批人配置及其依赖链不反向 import 本模块，种子在模块顶层调用不会撞 TDZ
 */
function seedHandlerOf(flowType, nodeName) {
  const a = nodeApproverOf(flowType, nodeName)
  return { approver: a.name, handlerId: a.id }
}

/** 在途审批单当前节点的审批人；已结束的单返回 null */
export function contractNodeApprover(task) {
  if (!task || task.status !== '审批中' || !task.currentNode) return null
  return nodeApproverOf(task.flowType, task.currentNode)
}

/** 审批单全部节点的审批人编号（按配置实时取，与节点处理同一口径） */
function taskApproverIds(task) {
  return (task.nodes || []).map((n) => nodeApproverOf(task.flowType, n).id)
}

/**
 * 查看某合同审批流程/审批历史的数据范围校验：该合同任一审批单任一节点的审批人可查看，
 * 不受合同负责人数据范围限制；其余人按合同数据范围校验
 */
function assertContractApprovalViewable(contractId) {
  const ids = mockApprovals
    .filter((a) => a.contractId === Number(contractId))
    .flatMap(taskApproverIds)
  if (!currentUserIsApproverOf(ids)) assertContractDataAccess(contractId)
}

const mockApprovals = []
const mockHistories = []
let nextApprovalId = 1
let nextHistoryId = 1

/** 种子时间：合同创建时间 + N 天，固定 10:00，保证历史时间轴单调 */
function seedTime(base, days) {
  const d = new Date(String(base || '2026-06-01').replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return '2026-06-01 10:00:00'
  d.setDate(d.getDate() + days)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} 10:00:00`
}

/**
 * 生成一张审批单及其节点历史
 * @param c 合同
 * @param flowType 流程类型
 * @param passed 已通过的节点数
 * @param end 'pending' 在途（当前节点 = passed 位）| 'pass' 全部通过 | 'reject' 在 passed 位驳回
 * @param dayOffset 起始天数偏移
 */
function seedTask(c, flowType, passed, end, dayOffset) {
  const nodes = FLOW_NODES[flowType]
  const task = {
    id: nextApprovalId++,
    contractId: c.id,
    contractName: c.name,
    customerName: c.customerName,
    amount: c.amount,
    flowType,
    nodes,
    currentNode: end === 'pending' ? nodes[passed] : '',
    status: end === 'pending' ? '审批中' : end === 'pass' ? '已通过' : '已驳回',
    initiator: c.ownerName || '超级管理员',
    // 发起人 ID 与姓名成对：负责人 ownerId 已按姓名对齐到人员档案（alignPersonIdsByName）
    initiatorId: c.ownerName ? (c.ownerId ?? null) : 1,
    previousContractSnapshot: {
      status: c.status === '已提交' ? '未提交' : c.status === '审批中' ? '已驳回' : c.status,
      pendingAction: null,
      voidReason: null,
      voidReasonDesc: '',
      terminateReason: ''
    },
    initiateTime: seedTime(c.createTime, dayOffset)
  }
  // 作废/终止单定格发起时的原因（同 applyVoid/applyTerminate），回显读快照而非合同当前字段
  if (flowType === '合同作废') {
    task.reasonSnapshot = {
      voidReason: c.voidReason ?? null,
      voidReasonDesc: c.voidReasonDesc || ''
    }
  } else if (flowType === '合同终止') {
    task.reasonSnapshot = { terminateReason: c.terminateReason || '' }
  }
  mockApprovals.push(task)
  const push = (seq, node, result, comment, time) =>
    mockHistories.push({
      id: nextHistoryId++,
      contractId: c.id,
      taskId: task.id,
      flowType,
      seq,
      node,
      ...(result === '待审批' ? { approver: '', handlerId: null } : seedHandlerOf(flowType, node)),
      result,
      comment,
      approveTime: time
    })
  const total = end === 'pass' ? nodes.length : passed
  for (let i = 0; i < total; i++) {
    push(i + 1, nodes[i], '通过', '同意', seedTime(c.createTime, dayOffset + i + 1))
  }
  if (end === 'pending') push(passed + 1, nodes[passed], '待审批', '', null)
  if (end === 'reject') {
    push(
      passed + 1,
      nodes[passed],
      '退回',
      '条款不完整，请补充后重新提交',
      seedTime(c.createTime, dayOffset + passed + 1)
    )
  }
  return task
}

// 合同状态 → 合同审批轨迹（已通过节点数, 结束方式）
const APPROVAL_TRACK = {
  已提交: [0, 'pending'],
  // 审批中：部门经理已处理，奇偶交替停在法务/总经理，两种在途形态都有样本
  审批中: null,
  审批通过: [3, 'pass'],
  扫描件已归档: [3, 'pass'],
  合同作废: [3, 'pass'],
  合同终止: [3, 'pass'],
  已驳回: [1, 'reject']
}
mockContracts.forEach((c) => {
  const track = c.status === '审批中' ? [c.id % 2 ? 1 : 2, 'pending'] : APPROVAL_TRACK[c.status]
  if (track) seedTask(c, '合同审批', track[0], track[1], 1)
  // 作废/终止流程：已结束的补一张通过单，在审标记的补一张在途单
  if (c.status === '合同作废') seedTask(c, '合同作废', 2, 'pass', 10)
  if (c.status === '合同终止') seedTask(c, '合同终止', 2, 'pass', 30)
  if (c.pendingAction === '作废审批中') seedTask(c, '合同作废', 0, 'pending', 10)
  if (c.pendingAction === '终止审批中') seedTask(c, '合同终止', 1, 'pending', 30)
})

// 归档记录：提交即归档，记录与合同归档标记一一对应（合同上的 archiveOriginal / archiveScan 是唯一真相）
// 标记为「是」的类型各铺一条已归档记录；原件样本的登记信息按合同 id 覆盖，其余取默认值
// 归档编号为手工填写的文本（格式不限、可为空、不判重），样本里 12 与 24 故意填了相同编号
const ORIGINAL_ARCHIVE_SEEDS = {
  1: { archiveNo: 'A03-15', location: 'A区档案柜03-15', paperCount: 2, remark: '框架合同正本归档' },
  3: {
    archiveNo: 'A03-16',
    location: 'A区档案柜03-16',
    paperCount: 3,
    remark: '框架合同及附件正本归档'
  },
  4: { archiveNo: 'A04-01', location: 'A区档案柜04-01', paperCount: 2, remark: '采购合同正本归档' },
  9: { location: 'B区档案柜01-08', paperCount: 2, remark: '到期合同归档' },
  12: {
    archiveNo: '2025-框架-002',
    location: 'A区档案柜05-02',
    paperCount: 2,
    remark: '续签框架合同正本归档'
  },
  19: {
    archiveNo: '涉密-003',
    location: 'C区涉密柜01-03',
    paperCount: 2,
    remark: '涉密合同专柜归档'
  },
  24: {
    archiveNo: '2025-框架-002',
    location: 'A区档案柜06-04',
    paperCount: 2,
    remark: '运营托管合同归档'
  }
}
// 未复印原因样本：原件「是否复印件」为否时必填
const NO_COPY_REASONS = ['客户仅提供一份正本', '涉密合同不允许复印', '原件已移交客户留存']

const mockArchives = []
mockContracts.forEach((c) => {
  ;[
    ['原件', c.archiveOriginal],
    ['扫描件', c.archiveScan]
  ].forEach(([type, flag]) => {
    if (flag !== '是') return
    const isOriginal = type === '原件'
    const seed = (isOriginal && ORIGINAL_ARCHIVE_SEEDS[c.id]) || {}
    // 每三份原件有一份未复印，覆盖「是否复印件=否 + 未复印原因」样本
    const copied = c.id % 3 !== 0
    mockArchives.push({
      id: mockArchives.length + 1,
      contractId: c.id,
      contractCode: c.code,
      contractName: c.name,
      customerName: c.customerName,
      // 归档人取合同上的归档人
      archivistId: c.archivistId ?? null,
      archiveType: type,
      // 归档编号只有原件有，取手工填写的文本；扫描件没有归档编号
      archiveNo: isOriginal ? seed.archiveNo || '' : '',
      location: isOriginal ? seed.location || 'B区档案柜01-01' : '',
      paperCount: isOriginal ? seed.paperCount || 2 : null,
      copyFlag: isOriginal ? (copied ? '是' : '否') : '',
      copyReason: isOriginal && !copied ? NO_COPY_REASONS[c.id % NO_COPY_REASONS.length] : '',
      remark: seed.remark || '',
      attachments: isOriginal ? [] : [`${c.code}-扫描件.pdf`],
      applicant: c.ownerName || '',
      applicantId: c.ownerId ?? null,
      archiveTime: seedTime(c.createTime, isOriginal ? 21 : 22)
    })
  })
})

// 合同顺延记录（续签改为起拟一份关联原合同的新合同，不在此表；见 getRenewalListMock 派生）
// 种子只铺记录本身，审批单与顺延到期日期由 alignExtensionsWithContracts 按记录状态补齐
const mockRenewals = [
  {
    id: 2,
    contractId: 3,
    contractName: '南方电网广东配网自动化建设框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2028-11-30',
    contractFile: '',
    note: '项目进度延后，顺延到期日期6个月',
    status: '审批通过',
    applicant: '王建国',
    applyTime: '2026-06-10 10:00:00'
  },
  {
    id: 5,
    contractId: 19,
    contractName: '中广核广西核电站信息化服务外包框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2027-10-19',
    contractFile: '',
    note: '因客户预算审批延后，顺延到期日期6个月',
    status: '审批中',
    applicant: '王建国',
    applyTime: '2026-07-07 10:00:00'
  },
  {
    id: 8,
    contractId: 1,
    contractName: '中石化华东智慧管网数字化服务框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2027-12-31',
    contractFile: '',
    note: '二期建设需要，顺延原合同到期日期6个月',
    status: '审批通过',
    applicant: '超级管理员',
    applyTime: '2026-06-28 10:00:00'
  },
  {
    id: 9,
    contractId: 29,
    contractName: '国网安徽电力老旧计量装置改造框架合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2025-11-30',
    contractFile: '',
    note: '改造范围扩大，顺延申请被驳回',
    status: '已驳回',
    applicant: '王建国',
    applyTime: '2025-04-20 10:00:00'
  },
  {
    id: 11,
    contractId: 23,
    contractName: '国网上海电力储能电站接入订单合同',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '2027-12-27',
    contractFile: '',
    note: '并网调试延后，顺延到期日期',
    status: '审批通过',
    applicant: '王建国',
    applyTime: '2026-06-30 10:00:00'
  }
]

// 场景补量：再铺 6 条顺延（审批中/审批通过/已驳回轮转），对齐时按合同现状过滤与修正
mockRenewals.push(
  ...Array.from({ length: 6 }, (_, index) => ({
    id: index + 12,
    contractId: (index % 15) + 31,
    contractName: '',
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate: '',
    contractFile: '',
    note: ['项目验收延后，申请顺延到期日期', '客户预算调整，申请顺延', '交付范围增加，申请顺延'][
      index % 3
    ],
    status: ['审批中', '审批通过', '已驳回'][index % 3],
    applicant: ['张伟', '李娜', '王强'][index % 3],
    applyTime: `2026-07-${String(index + 3).padStart(2, '0')} 10:00:00`
  }))
)

{
  let nextId = Math.max(0, ...mockRenewals.map((renewal) => renewal.id)) + 1
  const existingByStatus = (status) =>
    mockRenewals.filter((renewal) => renewal.status === status).length
  const occupiedContracts = new Set(mockRenewals.map((renewal) => renewal.contractId))
  const eligibleContracts = mockContracts.filter(
    (contract) =>
      ['审批通过', '扫描件已归档'].includes(contract.status) &&
      contract.expiryDate &&
      !occupiedContracts.has(contract.id)
  )
  let contractIndex = 0
  for (const status of ['审批中', '审批通过', '已驳回']) {
    for (let index = existingByStatus(status); index < 10; index++) {
      const contract = eligibleContracts[contractIndex++]
      if (!contract) break
      occupiedContracts.add(contract.id)
      mockRenewals.push({
        id: nextId++,
        contractId: contract.id,
        contractCode: contract.code,
        contractName: contract.name,
        renewType: '顺延',
        newName: '',
        newAmount: null,
        newExpiryDate: '',
        contractFile: '',
        note: `项目履约计划调整，申请顺延合同期限（${index + 1}）`,
        status,
        applicant: contract.ownerName || '超级管理员',
        applyTime: `2026-10-${String((index % 20) + 1).padStart(2, '0')} 13:30:00`
      })
    }
  }
}

/** 日期加月（YYYY-MM-DD），月末溢出按 JS Date 规则顺延 */
function addMonths(dateStr, months) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setMonth(d.getMonth() + months)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * 顺延记录与合同对齐（合同状态是唯一真相）：
 * - 只保留生效中合同（审批通过/扫描件已归档）的记录；同一合同至多一条审批中（多余的改为已驳回）
 * - 按申请时间先后，顺延到期日期须晚于当时的有效到期日（原到期日或上次顺延日），否则按 +6 个月修正
 * - 每条记录补一张「合同顺延」审批单；审批通过的回写合同 extendedExpiryDate（原到期日期不动），
 *   审批中的给合同挂「顺延审批中」；已有其他在途审批单（作废/终止等）的合同不再铺审批中顺延
 */
/**
 * 种子审批单发起人：取合同负责人，编号与姓名成对；负责人缺失或不在档案里时回落超级管理员
 * @returns {{ initiator: string, initiatorId: number }}
 */
function seedInitiatorOf(contract) {
  const name = contract?.ownerId != null ? getUserNameByIdMock(contract.ownerId) : ''
  return name
    ? { initiator: name, initiatorId: Number(contract.ownerId) }
    : { initiator: '超级管理员', initiatorId: 1 }
}

function alignExtensionsWithContracts() {
  const kept = []
  const sorted = [...mockRenewals].sort((a, b) => a.applyTime.localeCompare(b.applyTime))
  for (const r of sorted) {
    const c = mockContracts.find((x) => x.id === r.contractId)
    if (!c || !EFFECTIVE_STATUSES.includes(c.status) || !c.expiryDate) continue
    const busy = mockApprovals.some((t) => t.contractId === c.id && t.status === '审批中')
    if (r.status === '审批中' && busy) r.status = '已驳回'
    const current = c.extendedExpiryDate || c.expiryDate
    if (!r.newExpiryDate || r.newExpiryDate <= current) r.newExpiryDate = addMonths(current, 6)
    r.contractName = c.name
    const end = r.status === '审批中' ? 'pending' : r.status === '审批通过' ? 'pass' : 'reject'
    const task = seedTask(c, '合同顺延', end === 'pass' ? 2 : 0, end, 0)
    // 审批单时间跟随顺延记录；发起人取合同负责人（编号与姓名成对），顺延记录申请人同步改，
    // 否则申请人不在合同数据范围内、撤回不了自己的顺延单
    Object.assign(task, seedInitiatorOf(c))
    r.applicant = task.initiator
    task.initiateTime = r.applyTime
    task.renewalId = r.id
    task.reasonSnapshot = { newExpiryDate: r.newExpiryDate, note: r.note }
    mockHistories
      .filter((h) => h.taskId === task.id)
      .forEach((h) => {
        if (h.approveTime) h.approveTime = seedTime(r.applyTime, h.seq)
      })
    if (end === 'pass') c.extendedExpiryDate = r.newExpiryDate
    if (end === 'pending') c.pendingAction = '顺延审批中'
    kept.push(r)
  }
  mockRenewals.splice(0, mockRenewals.length, ...kept.reverse())
}
alignExtensionsWithContracts()

/** 合同变更演示种子：通过真实申请入口创建，确保审批单、合同在审标记和详情快照同源。 */
function seedContractChangeRequests() {
  const candidates = mockContracts.filter(
    (contract) =>
      canApplyChange(contract) &&
      !mockApprovals.some((task) => task.contractId === contract.id && task.status === '审批中')
  )
  const scenarios = [
    ['pending', 0],
    ['pending', 1],
    ['pending', 2],
    ['pass', 3],
    ['reject', 4],
    ['pass', 5],
    ['pending', 6],
    ['pending', 7],
    ['pass', 8],
    ['reject', 9]
  ]
  scenarios.forEach(([outcome, index]) => {
    const contract = candidates[index]
    if (!contract) return
    const task = applyContractChangeRequestMock(contract.id, {
      amount: Number(contract.amount || 0) + (index + 1) * 10000,
      remark: `合同变更演示申请${index + 1}`
    })
    // 发起人取合同负责人（编号与姓名成对）：撤回要过合同数据范围，发起人须能访问该合同
    Object.assign(task, seedInitiatorOf(contract))
    task.initiateTime = `2026-07-${String(index + 11).padStart(2, '0')} 10:00:00`
    if (outcome === 'pending') return

    const history = mockHistories.filter((item) => item.taskId === task.id)
    task.status = outcome === 'pass' ? '已通过' : '已驳回'
    task.currentNode = ''
    if (outcome === 'pass') {
      for (const [nodeIndex, node] of task.nodes.entries()) {
        if (history.some((item) => item.node === node)) continue
        history.push({
          id: nextHistoryId++,
          contractId: contract.id,
          taskId: task.id,
          flowType: task.flowType,
          seq: nodeIndex + 1,
          node,
          ...seedHandlerOf(task.flowType, node),
          result: '通过',
          comment: '变更内容确认，同意执行',
          approveTime: seedTime(task.initiateTime, nodeIndex + 1)
        })
      }
    }
    history.forEach((item) => {
      if (item.result === '待审批') {
        item.result = outcome === 'pass' ? '通过' : '退回'
        Object.assign(item, seedHandlerOf(task.flowType, item.node))
        item.comment = outcome === 'pass' ? '变更内容确认，同意执行' : '请补充变更依据后重新提交'
        item.approveTime = seedTime(task.initiateTime, 2)
      }
    })
    if (outcome === 'pass') {
      contract.pendingAction = null
      // 演示审批通过只呈现历史结果，不回写合同字段，避免与业务数据产生重复变更。
    } else {
      contract.pendingAction = null
    }
  })
}
seedContractChangeRequests()

// 合同编号快照回源：审批/变更/归档/续签四类记录各自存了一份 contractCode，
// 统一按 contractId 从合同主表取当前编号，避免主表升级编号格式后这里仍显示历史短编号
;[mockApprovals, mockHistories, mockArchives, mockRenewals].forEach((list) => {
  list.forEach((row) => {
    const contract = mockContracts.find((c) => c.id === row.contractId)
    if (contract) row.contractCode = contract.code
  })
})

let nextArchiveId = Math.max(0, ...mockArchives.map((a) => a.id)) + 1
let nextRenewalId = 19

// 归档种子到此全部补完，注入取数函数与可见性判断供日志基线与读取守卫使用
// （canViewArchive 为函数声明，已提升，此处可直接引用）
bindContractArchiveAudit(() => mockArchives, canViewArchive)

// 顺延/变更等种子把发起人编号置空、只留姓名：全部补种之后按唯一姓名回填发起人编号，
// 撤回只按编号认人；重名或档案里没有此人的保持 null
backfillPersonIdsByUniqueName(mockApprovals, [['initiatorId', 'initiator']])
// 已处理节点的处理人编号由种子按节点配置的审批人直接写入（seedHandlerOf），无需按姓名回填

function paginate(list, page = 1, pageSize = 20) {
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

// ==================== 审批单创建与节点处理 ====================

/** 新建一张在途审批单并推入首节点待审批历史 */
function createTask(contract, flowType) {
  const nodes = FLOW_NODES[flowType]
  const task = {
    id: nextApprovalId++,
    contractId: contract.id,
    contractCode: contract.code,
    contractName: contract.name,
    customerName: contract.customerName,
    amount: contract.amount,
    flowType,
    nodes,
    currentNode: nodes[0],
    status: '审批中',
    initiator: getAuditOperator(),
    // 取人员档案编号（撤回按 currentUser().id 认人）：登录账号编号与档案不同源，混用会认错人
    initiatorId: currentUser().id,
    previousContractSnapshot: {
      status: contract.status,
      pendingAction: contract.pendingAction ?? null,
      voidReason: contract.voidReason ?? null,
      voidReasonDesc: contract.voidReasonDesc || '',
      terminateReason: contract.terminateReason || ''
    },
    initiateTime: nowDateTime()
  }
  mockApprovals.unshift(task)
  mockHistories.push({
    id: nextHistoryId++,
    contractId: contract.id,
    taskId: task.id,
    flowType,
    seq: 1,
    node: nodes[0],
    approver: '',
    result: '待审批',
    comment: '',
    approveTime: null
  })
  return task
}

/** 合同当前在途审批单（合同审批/作废/终止任一），无则 null */
export function getCurrentApprovalMock(contractId) {
  assertContractDataAccess(contractId)
  return (
    mockApprovals.find((a) => a.contractId === Number(contractId) && a.status === '审批中') || null
  )
}

/**
 * 全部合同审批单（工作台审批中心只读汇总用）
 * 合同名读取时取合同现值：合同可改名，任务上的 contractName 是创建时快照会过期
 */
export function listContractApprovalTasksMock() {
  // 可见范围：能访问所属合同，或当前用户是该单任一节点审批人
  return mockApprovals
    .filter(
      (a) =>
        currentUserCanAccessData(findContractMock(a.contractId)?.ownerId) ||
        currentUserIsApproverOf(taskApproverIds(a))
    )
    .map((a) => ({
      ...a,
      // 全部节点审批人编号：审批中心按此放行审批人查看关联业务
      approverIds: taskApproverIds(a),
      contractName: findContractMock(a.contractId)?.name || a.contractName,
      // 当前节点审批人（配置实时取）与已处理节点的处理人编号，供工作台判定「待我审批 / 我已审批」
      currentApprover: contractNodeApprover(a),
      handlerIds: mockHistories
        // 撤回记录的处理人是申请人本人，不算审批过：否则撤回后会出现在申请人的「我已审批」里
        .filter(
          (h) =>
            h.taskId === a.id && h.result !== '待审批' && h.result !== '撤回' && h.handlerId != null
        )
        .map((h) => h.handlerId)
    }))
}

/**
 * 处理当前审批节点
 * - 通过：非末节点推进到下一节点；末节点通过则结束并回写合同
 * - 驳回：直接结束并回写合同
 * 回写口径：
 *   合同审批：首节点处理后 已提交→审批中；末节点通过 → 审批通过；驳回 → 已驳回
 *   合同作废：通过 → 合同作废 并清标记；驳回 → 仅清标记
 *   合同终止：通过 → 合同终止 并清标记；驳回 → 仅清标记
 */
export function handleApprovalNodeMock(taskId, data = {}) {
  // 当前节点审批人（或超管）处理时不受合同负责人数据范围限制（含通过后回写合同），其余人仍走数据范围校验
  const pending = mockApprovals.find((a) => a.id === Number(taskId))
  return runAsApproverOf([contractNodeApprover(pending)?.id], () =>
    handleApprovalNode(taskId, data)
  )
}

/** 合同审批节点处理本体：审批人校验、节点推进与合同回写 */
function handleApprovalNode(taskId, data = {}) {
  const task = mockApprovals.find((a) => a.id === Number(taskId))
  if (!task) throw new Error('审批单不存在')
  if (task.status !== '审批中') throw new Error('该审批单已结束')
  const contract = assertContractDataAccess(task.contractId)
  // 校验当前人是本节点审批人（通用方案 F）：处理人取当前登录人，超管可代审并记「代 XX」
  let handler
  try {
    handler = assertApprover(contractNodeApprover(task) || {})
  } catch {
    throw new Error(`当前节点「${task.currentNode}」仅指定审批人可处理`)
  }
  const result = data.result
  if (result !== '通过' && result !== '驳回') throw new Error('请选择审批结果')
  if (result === '驳回' && !String(data.comment || '').trim())
    throw new Error('驳回时请填写审批意见')
  // 已归档合同只能终止：作废末节点通过前复核归档标记，须在任何回写之前拦截以免留下半改状态
  const isLastNode = task.nodes.indexOf(task.currentNode) === task.nodes.length - 1
  const isFinalVoidPass = task.flowType === '合同作废' && result === '通过' && isLastNode
  if (isFinalVoidPass && (contract.archiveOriginal === '是' || contract.archiveScan === '是')) {
    throw new Error('合同已归档，不能作废，请走合同终止')
  }
  // 变更末节点通过前复跑编辑校验（挂靠关系可能在审批期间被其他合同变化影响）
  if (task.flowType === '合同变更' && result === '通过' && isLastNode) {
    validateContractChangeMock(contract.id, task.changeInput)
  }
  const now = nowDateTime()
  const pending = mockHistories.find(
    (h) => h.taskId === task.id && h.node === task.currentNode && h.result === '待审批'
  )
  const node = task.currentNode
  if (pending) {
    Object.assign(pending, {
      // 审批记录写实际处理人（超管代审为「超级管理员（代 XX）」）
      approver: handler,
      // 处理人人员档案编号：「我已审批」只按它认人（代审即代审人本人编号）
      handlerId: currentUser().id,
      result: result === '通过' ? '通过' : '退回',
      comment: data.comment || '',
      approveTime: now
    })
  }
  const idx = task.nodes.indexOf(node)
  const isLast = idx === task.nodes.length - 1
  const flow = task.flowType
  // 日志摘要统一带「节点名 + 结果 + 审批意见」，追加在原有结论摘要之后
  const comment = String(data.comment || '').trim()
  const nodeNote = `（${flow}「${node}」节点${result}${comment ? `，审批意见：${comment}` : ''}）`
  if (result === '通过' && !isLast) {
    // 推进到下一节点
    task.currentNode = task.nodes[idx + 1]
    mockHistories.push({
      id: nextHistoryId++,
      contractId: task.contractId,
      taskId: task.id,
      flowType: flow,
      seq: (pending?.seq || idx + 1) + 1,
      node: task.currentNode,
      approver: '',
      result: '待审批',
      comment: '',
      approveTime: null
    })
    if (flow === '合同审批' && contract.status === '已提交') {
      // 首个节点处理后：合同由「已提交」进入「审批中」（摘要与 deriveContractHistory 一致）
      transitionContractMock(
        contract.id,
        { status: '审批中' },
        `合同状态由「已提交」变更为「审批中」${nodeNote}`
      )
    } else {
      // 中间节点流转不改合同状态，只记一条动作日志；明细给出当前节点的流转与审批意见
      recordAudit({
        entityType: 'contract',
        entityId: contract.id,
        entityName: contract.name,
        action: 'action',
        summary: `${flow}「${node}」节点通过，流转至「${task.currentNode}」${comment ? `，审批意见：${comment}` : ''}`,
        changes: [
          { field: 'currentNode', label: '当前审批节点', before: node, after: task.currentNode },
          { field: 'nodeResult', label: `「${node}」审批结果`, before: '待审批', after: '通过' },
          { field: 'nodeApprover', label: '审批人', before: '', after: handler },
          ...(comment
            ? [{ field: 'nodeComment', label: '审批意见', before: '', after: comment }]
            : [])
        ]
      })
    }
    return task
  }
  // 流程结束
  task.status = result === '通过' ? '已通过' : '已驳回'
  task.currentNode = ''
  // 结束摘要前半句与 deriveContractHistory 一致，后缀 nodeNote 补节点名、结果与审批意见
  if (flow === '合同审批') {
    if (result === '通过') {
      transitionContractMock(
        contract.id,
        { status: '审批通过' },
        `合同审批通过，状态变更为「审批通过」${nodeNote}`
      )
    } else {
      transitionContractMock(
        contract.id,
        { status: '已驳回' },
        `合同审批驳回，状态变更为「已驳回」${nodeNote}`
      )
    }
  } else if (flow === '合同变更') {
    // 通过：回放改动（字段级日志由回放产出）；驳回：丢弃改动。两者合同状态都不变，只清在审标记
    if (result === '通过') applyContractChangeMock(contract.id, task.changeInput)
    transitionContractMock(
      contract.id,
      { pendingAction: null },
      `${result === '通过' ? '合同变更审批通过，变更内容已生效' : '合同变更审批驳回，合同保持原内容'}${nodeNote}`,
      undefined,
      'action'
    )
  } else if (flow === '合同顺延') {
    // 通过：回写顺延到期日期（原结束日期不动）；驳回：合同不变。两者都清在审标记并回写顺延记录状态
    const record = mockRenewals.find((r) => r.id === task.renewalId)
    if (record) record.status = result === '通过' ? '审批通过' : '已驳回'
    const newExpiryDate = task.reasonSnapshot?.newExpiryDate || record?.newExpiryDate || ''
    // 通过时关闭该合同未转化的旧到期线索，并复位 clueGenerated，按新到期日重新进入扫描
    if (result === '通过') closeContractExpiryCluesMock(contract.id, '合同已顺延')
    const patch =
      result === '通过'
        ? { pendingAction: null, extendedExpiryDate: newExpiryDate, clueGenerated: false }
        : { pendingAction: null }
    transitionContractMock(
      contract.id,
      patch,
      `${
        result === '通过'
          ? `合同顺延审批通过，到期日期顺延至 ${newExpiryDate}`
          : '合同顺延审批驳回，到期日期保持不变'
      }${nodeNote}`,
      undefined,
      'action'
    )
  } else if (result === '通过') {
    if (flow === '合同作废') {
      const reason = VOID_REASON_NAMES[contract.voidReason] || ''
      transitionContractMock(
        contract.id,
        { status: '合同作废', pendingAction: null },
        `合同作废审批通过，状态变更为「合同作废」${reason ? `（${reason}）` : ''}${nodeNote}`
      )
    } else {
      transitionContractMock(
        contract.id,
        { status: '合同终止', pendingAction: null },
        `合同终止审批通过，状态变更为「合同终止」${nodeNote}`
      )
    }
  } else {
    // 作废/终止被驳回：合同保持原状态，清除在审标记与申请原因
    const patch =
      flow === '合同作废'
        ? { pendingAction: null, voidReason: null, voidReasonDesc: '' }
        : { pendingAction: null, terminateReason: '' }
    transitionContractMock(
      contract.id,
      patch,
      `${flow}审批驳回，合同保持「${contract.status}」${nodeNote}`,
      undefined,
      'action'
    )
  }
  return task
}

/** 申请人撤回在途合同审批，保留已完成节点并清除合同上的流程锁定。 */
export function withdrawContractApprovalMock(taskId, _operatorId) {
  const task = mockApprovals.find((a) => a.id === Number(taskId))
  if (!task) throw new Error('审批单不存在')
  if (task.status !== '审批中') throw new Error('仅审批中的申请可撤回')
  const contract = assertContractDataAccess(task.contractId)
  const me = currentUser()
  // me 已是 mock 侧登录人，不再比对 operatorId 形参：身份只认登录人，形参比对徒增被透传请求体编号的入口
  // 只按编号认人：审批单缺发起人编号时一律拒绝，按姓名比较在重名时会让同名的另一个人撤回
  if (task.initiatorId == null || me.id == null || Number(task.initiatorId) !== Number(me.id)) {
    throw new Error('仅申请人本人可撤回')
  }
  const now = nowDateTime()
  const pending = mockHistories.find((h) => h.taskId === task.id && h.result === '待审批')
  if (pending) {
    Object.assign(pending, {
      approver: me.name,
      handlerId: me.id,
      result: '撤回',
      comment: '申请人主动撤回审批申请',
      approveTime: now
    })
  }
  task.status = '已撤回'
  task.currentNode = ''
  const snapshot = task.previousContractSnapshot || {}
  if (task.flowType === '合同审批') {
    transitionContractMock(
      contract.id,
      { status: snapshot.status || '未提交' },
      `申请人撤回合同审批，恢复合同状态为「${snapshot.status || '未提交'}」`,
      me.name,
      'action'
    )
  } else {
    const patch = {
      pendingAction: snapshot.pendingAction ?? null,
      ...(task.flowType === '合同作废'
        ? { voidReason: snapshot.voidReason ?? null, voidReasonDesc: snapshot.voidReasonDesc || '' }
        : {}),
      ...(task.flowType === '合同终止' ? { terminateReason: snapshot.terminateReason || '' } : {})
    }
    transitionContractMock(
      contract.id,
      patch,
      `申请人撤回${task.flowType}申请，解除合同流程锁定`,
      me.name,
      'action'
    )
    if (task.flowType === '合同顺延') {
      const renewal = mockRenewals.find((r) => r.id === task.renewalId)
      if (renewal) renewal.status = '已撤回'
    }
  }
  return true
}

/** 发起合同作废审批：审批通过且原件/扫描件均未归档；审批期间状态不变，挂「作废审批中」 */
export function applyVoidContractMock(contractId, data = {}) {
  if (data.voidReason == null) throw new Error('请选择作废原因')
  if (getCurrentApprovalMock(contractId)) throw new Error('该合同已有在途审批流程')
  const contract = assertCanApplyVoidMock(contractId)
  const task = createTask(contract, '合同作废')
  // 原因定格到审批单：驳回会清空合同上的原因字段，历史单回显须读快照（同 changeInput 做法）
  task.reasonSnapshot = { voidReason: data.voidReason, voidReasonDesc: data.voidReasonDesc || '' }
  transitionContractMock(
    contractId,
    {
      pendingAction: '作废审批中',
      voidReason: data.voidReason,
      voidReasonDesc: data.voidReasonDesc || ''
    },
    '发起合同作废审批',
    undefined,
    'action'
  )
  return true
}

/** 发起合同终止审批：已生效合同（已归档的只能走此流程）；审批期间状态不变，挂「终止审批中」 */
export function applyTerminateContractMock(contractId, data = {}) {
  const reason = String(data.terminateReason || '').trim()
  if (!reason) throw new Error('请填写终止原因')
  if (getCurrentApprovalMock(contractId)) throw new Error('该合同已有在途审批流程')
  const contract = assertCanApplyTerminateMock(contractId)
  const task = createTask(contract, '合同终止')
  task.reasonSnapshot = { terminateReason: reason }
  transitionContractMock(
    contractId,
    { pendingAction: '终止审批中', terminateReason: reason },
    '发起合同终止审批',
    undefined,
    'action'
  )
  return true
}

// ==================== 提交审批 ====================

/** 提交合同审批：创建审批待办与首个审批节点 */
export function submitApprovalMock(contractId) {
  const exists = mockApprovals.find((a) => a.contractId === contractId && a.status === '审批中')
  if (exists) throw new Error('该合同已在审批流程中')
  // 仅未提交/已驳回可提交（驳回后修改再提交即重新走一遍审批）
  const contract = assertCanSubmitMock(contractId)
  // 必填完整性：批量起拟等入口不经表单校验，送审前按编排+联动规则统一核对（取派生详情，含客户带出项）
  assertContractComplete(getContractDetailMock(contract.id))
  const newTask = createTask(contract, '合同审批')
  transitionContractMock(
    contractId,
    { status: '已提交' },
    `合同状态由「${contract.status}」变更为「已提交」`
  )
  return newTask
}

// ==================== 合同变更（已生效合同改基本信息） ====================

/**
 * 发起合同变更审批：改动只存审批单，合同状态不变、挂「变更审批中」，通过才回放改动、驳回丢弃
 * @param contractId 合同 ID
 * @param data 编辑表单整行数据（与直接编辑同口径，由 previewContractChangeMock 过滤出实际改动）
 */
export function applyContractChangeRequestMock(contractId, data = {}) {
  const contract = findContractMock(contractId)
  if (!contract) throw new Error('合同不存在')
  if (getCurrentApprovalMock(contractId)) throw new Error('该合同已有在途审批流程')
  if (!canApplyChange(contract)) {
    throw new Error(`合同当前为「${contract.status}」，仅已生效且无在审流程的合同可发起变更`)
  }
  // 提交时就跑全部编辑校验：只在审批通过时才校验，挂靠/顺延等错误会先进审批、审批人点通过才报错
  const { input, changes } = previewContractChangeMock(contract.id, data)
  const task = createTask(contract, '合同变更')
  task.changeInput = input
  // 明细在提交时定格：审批人看到的是「申请那一刻」的原值 → 新值
  task.changes = changes
  transitionContractMock(
    contract.id,
    { pendingAction: '变更审批中' },
    '发起合同变更审批',
    undefined,
    'action'
  )
  return task
}

/**
 * 合同审批流实例号段：700000 + 审批单 id（五类共用；客户 800000、标书审核 900000、作废 950000）。
 * 招投标立项审批也取 700000 基址，但只挂 bidding 实体、不走就地处理端点，按 entityType 隔离不串
 */
export const CONTRACT_CHANGE_ID_BASE = 700000
const TASK_TO_FLOW = { 审批中: '审批中', 已通过: '审批通过', 已驳回: '已退回', 已撤回: '已撤回' }
const HISTORY_TO_RESULT = { 通过: '通过', 退回: '退回', 待审批: '审批中', 撤回: '撤回' }
// 节点审批人从审批人配置取（approverConfig 的 contract / contractChange），超级管理员可代审
const SUPER_ADMIN_ID = 1

// 各类审批单的流水号前缀
const SERIAL_PREFIX = {
  合同审批: 'SP',
  合同变更: 'BG',
  合同作废: 'ZF',
  合同终止: 'ZZ',
  合同顺延: 'SY'
}

/** 审批流摘要：变更列改动项，作废/终止取发起时原因快照，顺延取新到期日期 */
function taskSubject(task) {
  const snap = task.reasonSnapshot || {}
  if (task.flowType === '合同变更') return (task.changes || []).map((c) => c.label).join('、')
  if (task.flowType === '合同作废') {
    return [VOID_REASON_NAMES[snap.voidReason], snap.voidReasonDesc].filter(Boolean).join('：')
  }
  if (task.flowType === '合同终止') return snap.terminateReason || ''
  if (task.flowType === '合同顺延') return snap.newExpiryDate ? `顺延至 ${snap.newExpiryDate}` : ''
  return task.contractName || ''
}

/** 把合同审批单（审批/变更/作废/终止/顺延）映射成通用审批流实例（供合同详情「审批流程」Tab） */
function taskToFlow(task) {
  const flowId = CONTRACT_CHANGE_ID_BASE + task.id
  // 待处理节点显示当前配置的审批人；已处理节点显示处理人
  const pendingApprover = contractNodeApprover(task)
  const nodes = mockHistories
    .filter((h) => h.taskId === task.id)
    .sort((a, b) => a.seq - b.seq)
    .map((h) => ({
      id: flowId * 100 + h.seq,
      seq: h.seq,
      nodeName: h.node,
      // 已处理取处理人；未处理取该节点配置的审批人
      approver:
        h.approver ||
        (h.result === '待审批' && pendingApprover?.name) ||
        nodeApproverOf(task.flowType, h.node)?.name ||
        '-',
      result: HISTORY_TO_RESULT[h.result] || '待审批',
      comment: h.comment,
      time: h.approveTime
    }))
  return {
    id: flowId,
    entityType: 'contract',
    entityId: task.contractId,
    category: task.flowType,
    serialNo: `${SERIAL_PREFIX[task.flowType] || 'HT'}-${String(task.id).padStart(6, '0')}`,
    flowName: `${task.flowType}流程`,
    status: TASK_TO_FLOW[task.status],
    initiator: task.initiator,
    initiateTime: task.initiateTime,
    subject: taskSubject(task),
    changes: task.changes || [],
    // 当前节点审批人（超管可代审，前端处理条按「本人或超管」显示）；已结束的单回落超管
    approverId: pendingApprover?.id ?? SUPER_ADMIN_ID,
    handleable: task.status === '审批中',
    nodes
  }
}

/**
 * 取某合同的全部审批流实例（审批/变更/作废/终止/顺延），与工作台同读 mockApprovals，单一真相。
 * 合同名取合同现值（合同可改名，审批单上是创建时快照）
 */
export function getContractApprovalFlows(contractId) {
  assertContractApprovalViewable(contractId)
  const name = findContractMock(contractId)?.name
  return mockApprovals
    .filter((a) => a.contractId === Number(contractId))
    .map((a) => taskToFlow(name ? { ...a, contractName: name } : a))
}

/** 通用审批流端点的合同分支：按实例 id 反查审批单并处理当前节点 */
export function handleContractChangeFlowMock(flowId, body = {}) {
  const task = mockApprovals.find((a) => a.id === Number(flowId) - CONTRACT_CHANGE_ID_BASE)
  if (!task) throw new Error('审批单不存在')
  // 操作人一律按当前登录人认定（handleApprovalNodeMock 内 assertApprover），不采信请求体 operatorId：
  // 原先据 operatorId 做前置拦截，既可被伪造，前端漏传时（NaN）还会把真正的审批人拒掉
  return handleApprovalNodeMock(task.id, { result: body.result, comment: body.comment })
}

// ==================== 审批流转历史 ====================
/** 审批流转历史（合同审批页已移除，仅供合同/归档导出随附子表读取） */
export function getApprovalHistoryMock(contractId) {
  assertContractApprovalViewable(contractId)
  return mockHistories.filter((h) => h.contractId === contractId).sort((a, b) => a.seq - b.seq)
}

// ==================== 档案归档 ====================

/** 归档记录可见性：所属合同的经办人在当前用户数据范围内，或记录上保存的归档人是当前用户 */
function canViewArchive(a) {
  const contract = findContractMock(a.contractId)
  if (contract && currentUserCanAccessData(contract.ownerId)) return true
  return a.archivistId != null && samePersonId(a.archivistId, currentUser().id)
}

/** 按 id 取归档记录并校验可见性 */
function assertArchiveViewable(id) {
  const archive = mockArchives.find((item) => Number(item.id) === Number(id))
  if (!archive) throw new Error('归档记录不存在')
  if (!canViewArchive(archive)) throw new Error('无权访问该归档记录')
  return archive
}

/** 归档记录列表（提交即归档，无审批状态；contractId 供合同详情「档案归档」Tab 使用） */
export function getArchiveListMock(params = {}) {
  const {
    archiveNo,
    contractId,
    contractCode,
    contractName,
    customerName,
    archivistId,
    archiveType,
    startTime,
    endTime,
    page = 1,
    pageSize = 20
  } = params || {}
  let list = mockArchives.filter(canViewArchive)
  if (contractId) list = list.filter((a) => a.contractId === Number(contractId))
  // 归档编号模糊匹配（忽略大小写与首尾空格）；编号允许重复，可能命中多条
  const archiveNoKw = String(archiveNo || '')
    .trim()
    .toLowerCase()
  if (archiveNoKw) {
    list = list.filter((a) =>
      String(a.archiveNo || '')
        .toLowerCase()
        .includes(archiveNoKw)
    )
  }
  if (contractCode) list = list.filter((a) => matchBizCode(a.contractCode, contractCode))
  if (contractName) list = list.filter((a) => a.contractName.includes(contractName))
  if (customerName) list = list.filter((a) => a.customerName.includes(customerName))
  // 归档人按人员档案编号精确匹配（取记录上保存的归档人，与列表展示同口径），非法编号视为未筛选
  const wantedArchivist = parsePersonIdParam(archivistId)
  if (wantedArchivist != null) {
    list = list.filter((a) => samePersonId(savedArchivistIdOf(a), wantedArchivist))
  }
  if (archiveType) list = list.filter((a) => a.archiveType === archiveType)
  // 归档时间范围过滤：含起止当日；存量值可能是斜杠格式，先归一为 YYYY-MM-DD 再比
  if (startTime) list = list.filter((a) => toDateKey(a.archiveTime) >= toDateKey(startTime))
  if (endTime) list = list.filter((a) => toDateKey(a.archiveTime) <= toDateKey(endTime))
  // 客户编号只对当页记录派生：归档记录不存 customerId，须经 contractId 到合同表二次关联
  const paged = paginate(list, page, pageSize)
  paged.list = paged.list.map(archiveRowOf)
  return paged
}

/**
 * 归档人固定为提交时的人：取记录上保存的归档人，合同改了归档人不影响旧记录
 * （与 canViewArchive 的可见性判断同口径）
 */
function savedArchivistIdOf(a) {
  return a.archivistId ?? null
}

/** 归档记录对外形态（列表与详情共用）：客户编号经合同二次关联派生，归档人取记录保存值并按编号实时反查姓名 */
function archiveRowOf(a) {
  const archivistId = savedArchivistIdOf(a)
  // 首次归档的操作人与时间只供基线新增日志使用，不对外返回
  const { createdApplicant, createdTime, ...rest } = a
  return {
    ...rest,
    customerCode: getCustomerCodeByIdMock(getContractCustomerIdByIdMock(a.contractId)),
    archivistId,
    archivistName: archivistId != null ? getUserNameByIdMock(archivistId) : '',
    // 操作人：与操作日志同口径，种子缺操作人时回落合同经办人
    applicant: applicantOf(a)
  }
}

/** 归档记录详情：与列表同口径（经办人数据范围或归档人本人） */
export function getArchiveDetailMock(id) {
  return archiveRowOf(assertArchiveViewable(id))
}

// 扫描件附件格式白名单，与页面上传控件同口径（文件名可能带查询串，先去掉再判断）
const ARCHIVE_SCAN_EXT_RE = /\.(pdf|jpe?g|png)$/i
/** 原件登记文本字段的长度上限：[字段, 名称, 最大字符数]，与 archive_apply 字段配置的 maxLength 同口径 */
const ARCHIVE_TEXT_LIMITS = [
  ['archiveNo', '归档编号', 50],
  ['location', '存放位置', 100],
  ['copyReason', '未复印原因', 500],
  ['remark', '备注', 500]
]

/**
 * 归档表单校验与归一：原件取登记信息，扫描件取附件；不属于该类型的字段一律清空
 * @returns 可直接写入归档记录的字段
 */
function normalizeArchiveForm(archiveType, data = {}) {
  if (archiveType === '扫描件') {
    const list = Array.isArray(data.attachments) ? data.attachments : []
    const attachments = list.map((f) => String(f || '').trim()).filter(Boolean)
    if (!attachments.length) throw new Error('请上传扫描件附件')
    if (attachments.length > ARCHIVE_SCAN_MAX_COUNT) throw new Error(ARCHIVE_SCAN_EXCEED_MESSAGE)
    const bad = attachments.find((f) => !ARCHIVE_SCAN_EXT_RE.test(f.split('?')[0]))
    if (bad) throw new Error(`「${bad}」格式不支持，仅限 PDF/JPG/JPEG/PNG`)
    const blank = { archiveNo: '', location: '', paperCount: null, copyFlag: '', copyReason: '' }
    return { ...blank, remark: '', attachments }
  }
  const rawCount = data.paperCount
  const paperCount = rawCount == null || rawCount === '' ? null : Number(rawCount)
  if (paperCount != null && (!Number.isInteger(paperCount) || paperCount < 1 || paperCount > 99)) {
    throw new Error('原件数量须为 1-99 的整数')
  }
  if (data.copyFlag && !['是', '否'].includes(data.copyFlag))
    throw new Error('是否复印件只能为是或否')
  const copyFlag = data.copyFlag || ''
  const copyReason = copyFlag === '否' ? String(data.copyReason || '').trim() : ''
  if (copyFlag === '否' && !copyReason) throw new Error('是否复印件为「否」时请填写未复印原因')
  const form = {
    archiveNo: String(data.archiveNo || '').trim(),
    location: String(data.location || '').trim(),
    paperCount,
    copyFlag,
    copyReason,
    remark: String(data.remark || '').trim(),
    attachments: []
  }
  // 系统边界校验：长度上限与申请弹窗、原件导入模板一致
  for (const [key, label, max] of ARCHIVE_TEXT_LIMITS) {
    if (form[key].length > max) throw new Error(`${label}不能超过${max}个字符`)
  }
  return form
}

/**
 * 按现存归档记录回写合同归档标记（提交、删除共用）：原件/扫描件各有记录即「是」，
 * 扫描件标记同步合同「扫描件已归档」状态。归档人可能不在经办人数据范围内，权限已在入口校验，
 * 这里不走 transitionContractMock（它按经办人数据范围校验），直接改写并记合同日志
 */
function syncContractArchiveFlags(contract, summary) {
  const has = (type) =>
    mockArchives.some((a) => a.contractId === contract.id && a.archiveType === type)
  const patch = {
    archiveOriginal: has('原件') ? '是' : '否',
    archiveScan: has('扫描件') ? '是' : '否'
  }
  patch.archiveStatus =
    patch.archiveOriginal === '是' || patch.archiveScan === '是' ? '已归档' : '待归档'
  if (patch.archiveScan === '是' && contract.status === '审批通过') patch.status = '扫描件已归档'
  if (patch.archiveScan === '否' && contract.status === '扫描件已归档') patch.status = '审批通过'
  const before = { ...contract }
  Object.assign(contract, patch, { updateTime: nowDateTime() })
  recordAudit({
    entityType: 'contract',
    entityId: contract.id,
    entityName: contract.name,
    action: contract.status !== before.status ? 'status' : 'action',
    summary,
    before,
    // 传快照而非引用，避免后续改动合同对象污染这条日志
    after: { ...contract }
  })
}

/** 发起归档：提交即归档（不走审批），归档人取合同上的归档人；原件/扫描件各自独立，同类已归档时拦截 */
export function applyArchiveMock(data = {}) {
  const archiveType = data.archiveType === '扫描件' ? '扫描件' : '原件'
  const contract = assertCanArchive(data.contractId, archiveType)
  // 归档编号允许重复，不做唯一校验
  const form = normalizeArchiveForm(archiveType, data)
  return archiveRowOf(createArchiveRecord(contract, archiveType, form))
}

/**
 * 归档前置校验：经办人数据范围内或归档人本人；仅已生效合同；须已设归档人；
 * 同类已归档、任一审批在途均拦截；返回合同
 */
function assertCanArchive(contractId, archiveType) {
  const contract = findContractMock(contractId)
  if (!contract) throw new Error('合同不存在')
  if (!canViewContractMock(contract)) throw new Error('无权访问该合同')
  if (!ARCHIVABLE_STATUSES.includes(contract.status)) {
    throw new Error(
      `合同当前为「${contract.status}」，仅审批通过、扫描件已归档或合同终止的合同可发起归档`
    )
  }
  if (contract.archivistId == null) throw new Error('该合同未设置归档人，请先在合同中指定归档人')
  const flag = archiveType === '原件' ? contract.archiveOriginal : contract.archiveScan
  if (flag === '是') throw new Error(`该合同${archiveType}已归档`)
  // 任一审批在途都禁止归档，与发起归档弹窗、批量归档、合同详情 Tab 的可选合同同口径；
  // 作废/终止通过后会出现「已归档 + 合同作废/终止」的矛盾状态，变更/顺延在途时也不应改写合同状态
  if (contract.pendingAction) {
    throw new Error(`合同${contract.pendingAction}，不能发起归档`)
  }
  return contract
}

/**
 * 生成一条已归档记录（提交即归档，单条与批量共用）：分配记录 ID、记归档时间、回写合同归档标记并记日志；
 * 归档编号不由系统生成，取表单填写值
 * @param form normalizeArchiveForm 归一后的字段
 * @param createMethod 创建方式，缺省「手工新增」，批量归档传「批量归档」
 */
function createArchiveRecord(contract, archiveType, form, createMethod) {
  const me = currentUser()
  const id = nextArchiveId++
  const archiveTime = nowDateTime()
  const newRecord = {
    id,
    contractId: contract.id,
    // 编号/名称/客户以合同主表为准，不信任调用方传值
    contractCode: contract.code,
    contractName: contract.name,
    customerName: contract.customerName,
    // 归档人取合同上的归档人，不由提交方指定
    archivistId: contract.archivistId ?? null,
    archiveType,
    // 归档编号随 form 带入：原件为手工填写的文本（可为空），扫描件为空，系统不生成
    ...form,
    // 操作人取当前登录人，ID 与姓名成对；applicantId 统一存人员档案编号（与种子的 ownerId 同源），
    // 不存登录账号编号：两套编号不同源，账号 3 是「市场专员」、档案 3 是「李四」
    applicant: me.name,
    applicantId: me.id,
    archiveTime
  }
  mockArchives.unshift(newRecord)
  syncContractArchiveFlags(contract, `${archiveType}归档${archiveNoSuffix(newRecord.archiveNo)}`)
  recordArchiveCreate(newRecord, createMethod)
  return newRecord
}

/**
 * 重新归档、删除归档记录前校验所属合同无在途审批（与发起归档同口径）：
 * 作废/终止/变更/顺延在途期间不改写归档登记，也不回写合同归档标记与状态
 * @param archive 归档记录
 * @param action 操作名，拼进提示文案
 */
function assertArchiveContractNotPending(archive, action) {
  const contract = findContractMock(archive.contractId)
  if (contract?.pendingAction) throw new Error(`合同${contract.pendingAction}，不能${action}`)
}

/**
 * 重新归档：按新提交的内容覆盖登记信息并刷新归档时间，只记操作日志，不走审批。
 * 归档类型不可改（改类型应删除后重新发起归档）。
 * 权限口径：与发起归档一致，经办人数据范围内或合同归档人本人均可操作（含合同只读的归档人）；
 * 所属合同有任一审批在途时拦截
 */
export function reArchiveMock(id, data = {}) {
  const archive = assertArchiveViewable(id)
  assertArchiveContractNotPending(archive, '重新归档')
  if (data.archiveType && data.archiveType !== archive.archiveType) {
    throw new Error('重新归档不能修改归档类型')
  }
  // 归档编号为手工填写的文本，按本次提交的内容保存（扫描件始终为空）
  const form = normalizeArchiveForm(archive.archiveType, data)
  const before = { ...archive }
  const me = currentUser()
  Object.assign(archive, form, {
    archiveTime: nowDateTime(),
    // 操作人记本次重新归档的人；此前的操作人留在操作日志（重新归档日志的字段差异）里
    applicant: me.name,
    // 与发起归档同口径：存人员档案编号
    applicantId: me.id,
    // 首次归档的操作人与时间只留存一次，基线新增日志用它，不随重新归档变化
    createdApplicant: archive.createdApplicant ?? applicantOf(archive),
    createdTime: archive.createdTime ?? archive.archiveTime
  })
  recordArchiveReArchive(before, archive)
  const contract = findContractMock(archive.contractId)
  if (contract) {
    recordAudit({
      entityType: 'contract',
      entityId: contract.id,
      entityName: contract.name,
      action: 'action',
      summary: `重新归档${archive.archiveType}${archiveNoSuffix(archive.archiveNo)}`
    })
  }
  return archiveRowOf(archive)
}

/**
 * 删除归档记录：按剩余记录回写合同归档标记（该类型无记录即回到未归档），合同与归档记录各记一条日志。
 * 权限口径：与发起归档一致，经办人数据范围内或合同归档人本人均可删除（含合同只读的归档人）；
 * 删除扫描件会把合同状态从「扫描件已归档」回写为「审批通过」，属产品确认过的口径；
 * 所属合同有任一审批在途时拦截，避免在途期间改写合同状态
 */
export function deleteArchiveMock(id) {
  const archive = assertArchiveViewable(id)
  assertArchiveContractNotPending(archive, '删除归档记录')
  mockArchives.splice(mockArchives.indexOf(archive), 1)
  recordArchiveDelete(archive)
  const contract = findContractMock(archive.contractId)
  if (contract) {
    syncContractArchiveFlags(
      contract,
      `删除${archive.archiveType}归档记录${archiveNoSuffix(archive.archiveNo)}`
    )
  }
  return true
}

// 文件名里的合同编号（HT-年月-4位流水-校验位）
const CONTRACT_CODE_RE = /HT-\d{6}-\d{4}-\d/i

/**
 * 批量识别匹配：按文件名识别合同编号并匹配电子合同，只返回结果不落库
 * 匹配成功 = 编号对应合同存在且可发起扫描件归档；其余进失败明细并附原因
 * @returns { recognized, matched, failed: 文件名[], items: [{ fileName, contractId, contractCode, contractName }], failures: [{ fileName, reason }] }
 */
export function batchRecognizeMock(data) {
  const fileNames = [...new Set((data?.fileNames || []).map((f) => String(f).trim()))].filter(
    Boolean
  )
  const items = []
  const failures = []
  const seen = new Set()
  fileNames.forEach((fileName) => {
    const code = fileName.match(CONTRACT_CODE_RE)?.[0]?.toUpperCase()
    const contract = code && mockContracts.find((c) => c.code === code)
    let reason = !code ? '未识别到合同编号' : !contract ? `未找到合同 ${code}` : ''
    if (!reason && seen.has(contract.id)) reason = '同批已有该合同的扫描件'
    if (!reason) {
      try {
        assertCanArchive(contract.id, '扫描件')
      } catch (e) {
        reason = e.message
      }
    }
    if (reason) return failures.push({ fileName, reason })
    seen.add(contract.id)
    items.push({
      fileName,
      contractId: contract.id,
      contractCode: contract.code,
      contractName: contract.name
    })
  })
  const recognized = fileNames.filter((f) => CONTRACT_CODE_RE.test(f)).length
  return {
    recognized,
    matched: items.length,
    failed: failures.map((f) => f.fileName),
    items,
    failures
  }
}

/**
 * 批量归档：用户确认匹配结果后逐条提交即归档，归档人取各合同自己的归档人
 * 全部先校验再落库：任一条不可归档（含未设归档人、表单不合法），则整批不改；归档编号允许重复
 * @param data { archiveType, items: [{ contractId, fileName?, ...原件登记字段 }] }
 * @returns 新建的归档记录 id 列表
 */
export function batchArchiveMock(data) {
  const items = Array.isArray(data?.items) ? data.items : []
  if (!items.length) throw new Error('没有可归档的合同')
  const archiveType = data?.archiveType === '原件' ? '原件' : '扫描件'
  const ids = items.map((i) => Number(i.contractId))
  if (new Set(ids).size !== ids.length) throw new Error('同一合同不能重复归档')
  // 报错带上合同编号，便于在批量结果里定位是哪一行
  const withCode = (contractId, fn) => {
    try {
      return fn()
    } catch (e) {
      const code = findContractMock(contractId)?.code || contractId
      throw new Error(`${code}：${e.message}`)
    }
  }
  const contracts = ids.map((id) => withCode(id, () => assertCanArchive(id, archiveType)))
  const forms = items.map((item, idx) => {
    // 扫描件批量按文件名识别：未单独传附件时，该文件即此合同的扫描件附件
    const attachments = item.attachments?.length
      ? item.attachments
      : [item.fileName].filter(Boolean)
    return withCode(ids[idx], () => normalizeArchiveForm(archiveType, { ...item, attachments }))
  })
  // 归档编号允许重复（同批内、与已有记录之间均不校验）
  return contracts.map(
    (contract, idx) => createArchiveRecord(contract, archiveType, forms[idx], '批量归档').id
  )
}

// ==================== 续签/顺延 ====================

/** 续签合同 → 「续签/顺延」Tab 行：续签即起拟一份关联原合同的新合同，行状态取新合同状态 */
function renewalRowOf(c) {
  return {
    id: `R${c.id}`,
    contractId: c.renewSourceId,
    renewContractId: c.id,
    renewType: '续签',
    newName: `${c.code} ${c.name}`,
    newAmount: c.amount ?? null,
    newExpiryDate: c.expiryDate || '',
    note: '',
    status: c.status,
    applicant: c.ownerName || '',
    applyTime: c.createTime || ''
  }
}

/** 合同续签/顺延记录：顺延取顺延记录表，续签从合同主表按 renewSourceId 派生（单一真相） */
export function getRenewalListMock(params = {}) {
  const { contractId, contractName, renewType, page = 1, pageSize = 20 } = params || {}
  const renewals = mockContracts.filter((c) => c.renewSourceId != null).map(renewalRowOf)
  let list = [...mockRenewals, ...renewals]
    // 与合同详情同口径：经办人数据范围内的合同，加上当前用户被指定为归档人的合同
    .filter((r) => canViewContractMock(findContractMock(r.contractId)))
    .sort((a, b) => String(b.applyTime).localeCompare(String(a.applyTime)))
  if (contractId) list = list.filter((r) => r.contractId === Number(contractId))
  if (contractName) {
    list = list.filter((r) => (findContractMock(r.contractId)?.name || '').includes(contractName))
  }
  if (renewType) list = list.filter((r) => r.renewType === renewType)
  return paginate(list, page, pageSize)
}

/**
 * 发起顺延守卫：仅生效类合同；合同有任一在途审批（含审批中的顺延）时不可发起，
 * 审批结束（通过/驳回）后可再次发起，支持多次顺延
 */
function assertCanExtendMock(contractId) {
  const contract = findContractMock(contractId)
  if (!contract) throw new Error('合同不存在')
  assertCurrentUserCanAccessData(contract.ownerId, '合同')
  if (!EFFECTIVE_STATUSES.includes(contract.status)) {
    throw new Error(`合同当前为「${contract.status}」，仅审批通过的合同可发起顺延`)
  }
  const pending = getCurrentApprovalMock(contract.id)
  if (pending) throw new Error(`该合同有审批中的${pending.flowType}，审批结束后才能发起顺延`)
  return contract
}

/**
 * 发起顺延：生成顺延记录 + 「合同顺延」审批单，合同挂「顺延审批中」；
 * 审批通过才回写合同的顺延到期日期（原结束日期不动），驳回不改合同
 */
export function extendContractMock(data) {
  const contract = assertCanExtendMock(data?.contractId)
  const newExpiryDate = String(data?.newExpiryDate || '')
  if (!newExpiryDate) throw new Error('请选择顺延到期日期')
  const current = contract.extendedExpiryDate || contract.expiryDate || ''
  if (current && newExpiryDate <= current) {
    throw new Error(`顺延到期日期须晚于当前到期日期 ${current}`)
  }
  const me = currentUser()
  const newRecord = {
    id: nextRenewalId++,
    contractId: contract.id,
    contractCode: contract.code,
    contractName: contract.name,
    renewType: '顺延',
    newName: '',
    newAmount: null,
    newExpiryDate,
    contractFile: '',
    note: data.note || '',
    status: '审批中',
    // 申请人姓名与 ID 成对取当前登录人；applicantId 存人员档案编号，与审批单 initiatorId 同源
    applicant: me.name,
    applicantId: me.id,
    applyTime: nowDateTime()
  }
  mockRenewals.unshift(newRecord)
  const task = createTask(contract, '合同顺延')
  task.renewalId = newRecord.id
  task.reasonSnapshot = { newExpiryDate, note: newRecord.note }
  transitionContractMock(
    contract.id,
    { pendingAction: '顺延审批中' },
    `发起顺延，顺延到期日期 ${newExpiryDate}`,
    undefined,
    'action'
  )
  return newRecord
}

// 删除客户守卫：在途合同变更要把合同改挂到该客户名下时不可删，否则审批通过回放会挂上已删客户/单元。
// 合同当前就属于该客户的情形已由 isCustomerReferenced 的合同查询覆盖，这里只补「改挂进来」的在途申请
registerCustomerRefChecker(
  (customerId) =>
    mockApprovals.filter(
      (t) =>
        t.flowType === '合同变更' &&
        t.status === '审批中' &&
        Number(t.changeInput?.customerId) === Number(customerId)
    ).length
)
