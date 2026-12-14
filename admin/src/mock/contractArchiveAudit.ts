// @ts-nocheck
/**
 * 合同归档记录操作日志（疑点 6.3-6）：字段标签、读取守卫、基线派生与埋点封装
 *
 * 归档记录本身仍归 contractFlow 所有；这里经 bindContractArchiveAudit 注入取数函数，
 * 不反向 import contractFlow，避免两模块顶层互引撞 TDZ。
 * 合同日志照常记录（合同侧仍能看到归档动作），归档记录另记一份，供记录级「操作日志」查看。
 */

import { recordAudit, registerAuditReadGuard } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields, snapshotFields } from './auditFieldLabels'
import { findContractMock } from './contract'
import { currentUserCanAccessData } from './currentDataScope'

/** 审批/归档动作的操作人口径，与 contract.ts 的 deriveContractHistory 一致 */
const ADMIN = '超级管理员'

// 取数函数由 contractFlow 在归档种子就绪后注入；注入前按空表处理
let archiveRecords = () => []

// 种子记录注入时刻的状态快照：基线只按它反推历史。注入之后的作废/恢复/审批由运行时埋点自己记，
// 若按当前值反推，同一动作会在抽屉里出现两条（反推一条 + 埋点一条）
const seedStates = new Map()

/**
 * 注入归档记录取数函数（contractFlow 在全部归档种子补完后于模块顶层调用一次）
 * @param getRecords 返回全量归档记录的函数，惰性调用以读到运行时最新数据
 */
export function bindContractArchiveAudit(getRecords) {
  archiveRecords = getRecords
  getRecords().forEach((a) => {
    seedStates.set(Number(a.id), {
      status: a.status,
      archiveTime: a.archiveTime,
      voidApprovalStatus: a.voidApprovalStatus,
      voidedAt: a.voidedAt,
      restoreStatus: a.restoreStatus
    })
  })
}

function findArchive(id) {
  return archiveRecords().find((a) => Number(a.id) === Number(id))
}

/** 日志里归档记录的显示名：档案编号审批通过才分配，不能作名称，故取「合同名称（归档类型）」 */
export function archiveEntityName(a) {
  return `${a.contractName}（${a.archiveType}归档）`
}

/** 申请人：运行时记录有申请人；演示种子没有，回落合同经办人（与种子审批单发起人同口径） */
export function applicantOf(a) {
  return a.applicant || findContractMock(a.contractId)?.ownerName || ADMIN
}

// 字段标签：仅姓名类字段，不含手机号/邮箱/证件号等个人敏感信息
registerEntityFields('contractArchive', {
  contractCode: '合同编号',
  contractName: '合同名称',
  customerName: '所属客户',
  archiveType: '归档类型',
  archivist: '档案管理员',
  applicant: '申请人',
  paperCount: '纸质份数',
  attachments: '扫描件附件',
  applyNote: '归档说明',
  status: '审批状态',
  archiveNo: '档案编号',
  receivedCount: '实际接收份数',
  location: '存放位置',
  archiveNote: '归档备注',
  archiveTime: '归档时间',
  voidStatus: '记录有效性',
  voidApprovalStatus: '作废审批状态',
  restoreStatus: '恢复有效审批状态'
})

/**
 * 记一条归档记录自身的操作日志
 * @param archive 归档记录
 * @param input recordAudit 的其余参数（action/summary/before/after/data/createMethod 等）
 */
export function recordArchiveAudit(archive, input) {
  recordAudit({
    entityType: 'contractArchive',
    entityId: archive.id,
    entityName: archiveEntityName(archive),
    ...input
  })
}

// 审批结论、档案号、作废/恢复状态都产生在申请之后，由后续动作日志承载；
// 运行时新增与基线新增共用这一份，保证两种来源的「新增」明细长相一致
const SNAPSHOT_EXCLUDE = [
  'status',
  'archiveNo',
  'receivedCount',
  'archiveTime',
  'voidStatus',
  'voidApprovalStatus',
  'restoreStatus'
]

/**
 * 记归档记录的新增日志（单条申请与批量归档共用）
 * @param archive 新建的归档记录
 * @param createMethod 创建方式，缺省「手工新增」，批量归档传「批量归档」
 */
export function recordArchiveCreate(archive, createMethod) {
  recordArchiveAudit(archive, {
    action: 'create',
    createMethod,
    changes: snapshotFields('contractArchive', archive, 'after', SNAPSHOT_EXCLUDE)
  })
}

/**
 * 记归档类审批结束（通过/驳回）的归档记录日志
 * 动作类型与 derive 同口径：归档结论、作废/恢复通过记状态变更，作废/恢复驳回记操作
 * @param archive 归档记录
 * @param flow 流程类型：合同归档 / 归档作废 / 恢复归档有效
 * @param passed 是否通过
 * @param nodeNote 审批意见后缀，与合同日志同文
 */
export function recordArchiveApprovalEnd(archive, flow, passed, nodeNote = '') {
  recordArchiveAudit(archive, {
    action: passed || flow === '合同归档' ? 'status' : 'action',
    summary: `${flow}${passed ? '通过' : '驳回'}${nodeNote}`
  })
}

// 撤回摘要与 derive 同文
const WITHDRAW_SUMMARY = {
  合同归档: '申请人撤回合同归档申请',
  归档作废: '申请人撤回归档作废申请',
  恢复归档有效: '申请人撤回恢复归档有效申请'
}

/**
 * 记申请人撤回归档类审批的归档记录日志
 * @param archive 归档记录
 * @param flow 流程类型：合同归档 / 归档作废 / 恢复归档有效
 */
export function recordArchiveWithdraw(archive, flow) {
  recordArchiveAudit(archive, { action: 'action', summary: WITHDRAW_SUMMARY[flow] })
}

/**
 * 按归档记录的状态字段反推创建之后的历史动作（演示种子只有终态，没有过程日志）
 * 摘要与运行时埋点（contractFlow 的发起/审批结束/撤回）保持同一说法
 */
function deriveArchiveHistory(a) {
  const acts = []
  const applicant = applicantOf(a)
  // 归档申请的审批结论（存量种子的「已归档」即审批通过）
  if (a.status === '已通过' || a.status === '已归档') {
    acts.push({
      action: 'status',
      operator: ADMIN,
      at: a.archiveTime || '',
      summary: '合同归档通过'
    })
  } else if (a.status === '已驳回') {
    acts.push({ action: 'status', operator: ADMIN, summary: '合同归档驳回' })
  } else if (a.status === '已撤回') {
    acts.push({ action: 'action', operator: applicant, summary: '申请人撤回合同归档申请' })
  }
  // 归档作废：作废审批状态不为「无」即发起过
  const voidState = a.voidApprovalStatus || '无'
  if (voidState !== '无') {
    acts.push({ action: 'action', operator: applicant, summary: '发起归档作废审批' })
  }
  if (voidState === '已通过') {
    acts.push({ action: 'status', operator: ADMIN, at: a.voidedAt || '', summary: '归档作废通过' })
  } else if (voidState === '已驳回') {
    acts.push({ action: 'action', operator: ADMIN, summary: '归档作废驳回' })
  } else if (voidState === '已撤回') {
    acts.push({ action: 'action', operator: applicant, summary: '申请人撤回归档作废申请' })
  }
  // 恢复有效：恢复审批状态不为「无」即发起过
  const restoreState = a.restoreStatus || '无'
  if (restoreState !== '无') {
    acts.push({ action: 'action', operator: applicant, summary: '发起恢复归档有效审批' })
  }
  if (restoreState === '已通过') {
    acts.push({ action: 'status', operator: ADMIN, summary: '恢复归档有效通过' })
  } else if (restoreState === '已驳回') {
    acts.push({ action: 'action', operator: ADMIN, summary: '恢复归档有效驳回' })
  } else if (restoreState === '已撤回') {
    acts.push({ action: 'action', operator: applicant, summary: '申请人撤回恢复归档有效申请' })
  }
  return acts
}

registerAuditBaseline('contractArchive', {
  records: () => archiveRecords(),
  id: (a) => a.id,
  name: (a) => archiveEntityName(a),
  operator: (a) => applicantOf(a),
  time: (a) => a.applyTime,
  // 与 batchArchiveMock 同口径：批量归档生成的记录归档说明以「批量归档」开头
  createMethod: (a) => (String(a.applyNote || '').startsWith('批量归档') ? '批量归档' : '手工新增'),
  // 状态字段取注入时刻的种子快照（见 seedStates），注入后的变迁只由运行时埋点记录
  derive: (a) => deriveArchiveHistory({ ...a, ...seedStates.get(Number(a.id)) }),
  // 审批结论与作废/恢复的变迁由 derive 逐条产出，不再进创建快照
  snapshotExclude: SNAPSHOT_EXCLUDE
})

// 操作日志读取守卫：与归档列表同口径，按所属合同经办人的数据范围判定
registerAuditReadGuard('contractArchive', (id) => {
  const archive = findArchive(id)
  return !!archive && currentUserCanAccessData(findContractMock(archive.contractId)?.ownerId)
})
