// @ts-nocheck
/**
 * 合同归档记录操作日志：字段标签、读取守卫、基线派生与埋点封装
 *
 * 归档记录本身仍归 contractFlow 所有；这里经 bindContractArchiveAudit 注入取数函数与可见性判断，
 * 不反向 import contractFlow，避免两模块顶层互引撞 TDZ。
 * 归档提交即生效（不走审批），记录级日志只有：新增（归档）、重新归档、删除。
 * 合同日志照常记录（合同侧仍能看到归档动作），归档记录另记一份，供记录级「操作日志」查看。
 */

import { getDeletedAuditRecord, recordAudit, registerAuditReadGuard } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields, snapshotFields } from './auditFieldLabels'
import { findContractMock } from './contract'
import { getUserNameByIdMock } from './organization'

/** 种子记录缺操作人时的兜底操作人 */
const ADMIN = '超级管理员'

// 取数函数由 contractFlow 在归档种子就绪后注入；注入前按空表处理
let archiveRecords = () => []
// 归档记录可见性判断由 contractFlow 注入（即列表用的 canViewArchive）；注入前一律不可见
let canViewArchiveRecord = () => false

/**
 * 注入归档记录取数函数与可见性判断（contractFlow 在全部归档种子补完后于模块顶层调用一次）
 * @param getRecords 返回全量归档记录的函数，惰性调用以读到运行时最新数据
 * @param canView 归档记录可见性判断，与归档列表同口径（按记录上保存的归档人算）
 */
export function bindContractArchiveAudit(getRecords, canView) {
  archiveRecords = getRecords
  canViewArchiveRecord = canView
}

function findArchive(id) {
  return archiveRecords().find((a) => Number(a.id) === Number(id))
}

/** 日志里归档记录的显示名：取「合同名称（归档类型）」，同一合同两类归档可区分 */
export function archiveEntityName(a) {
  return `${a.contractName}（${a.archiveType}归档）`
}

/**
 * 日志摘要里的归档编号片段：有归档编号时为「，归档编号 X」；扫描件或原件未填写时为空
 * @param archiveNo 归档记录上的归档编号（手工填写的文本）
 */
export function archiveNoSuffix(archiveNo) {
  const no = String(archiveNo || '').trim()
  return no ? `，归档编号 ${no}` : ''
}

/** 操作人：运行时记录有操作人；演示种子没有，回落合同经办人 */
export function applicantOf(a) {
  return a.applicant || findContractMock(a.contractId)?.ownerName || ADMIN
}

// 字段标签：仅姓名类字段，不含手机号/邮箱/证件号等个人敏感信息
registerEntityFields('contractArchive', {
  contractCode: '合同编号',
  contractName: '合同名称',
  customerName: '所属客户',
  archiveType: '归档类型',
  archivistName: '归档人',
  applicant: '操作人',
  archiveNo: '归档编号',
  location: '存放位置',
  paperCount: '原件数量',
  copyFlag: '是否复印件',
  copyReason: '未复印原因',
  remark: '备注',
  attachments: '扫描件附件',
  archiveTime: '归档时间'
})

/** 日志用视图：记录只存归档人编号，按编号反查姓名后再摊平/比对，日志里显示姓名而非编号 */
function auditView(a) {
  return {
    ...a,
    archivistName: a.archivistId != null ? getUserNameByIdMock(a.archivistId) : '',
    applicant: applicantOf(a)
  }
}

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

/**
 * 记归档记录的新增日志（单条归档与批量归档共用）
 * @param archive 新建的归档记录
 * @param createMethod 创建方式，缺省「手工新增」，批量归档传「批量归档」
 */
export function recordArchiveCreate(archive, createMethod) {
  recordArchiveAudit(archive, {
    action: 'create',
    createMethod,
    changes: snapshotFields('contractArchive', auditView(archive), 'after')
  })
}

/**
 * 记重新归档日志：按前后登记信息算字段差异
 * @param before 重新归档前的记录拷贝
 * @param after 重新归档后的记录
 */
export function recordArchiveReArchive(before, after) {
  recordArchiveAudit(after, {
    action: 'action',
    summary: `重新归档${archiveNoSuffix(after.archiveNo)}`,
    before: auditView(before),
    after: auditView(after)
  })
}

/**
 * 记删除归档记录日志：留存删除前快照，读取守卫凭它判定记录删掉后还能不能看日志
 * @param archive 删除前的归档记录
 */
export function recordArchiveDelete(archive) {
  recordArchiveAudit(archive, {
    action: 'delete',
    summary: `删除归档记录${archiveNoSuffix(archive.archiveNo)}`,
    data: auditView(archive)
  })
}

registerAuditBaseline('contractArchive', {
  // 基线快照按首次归档的值摊平：重新归档后，明细里的操作人、归档时间仍与日志顶部一致
  records: () =>
    archiveRecords().map((a) => ({
      ...a,
      applicant: a.createdApplicant || applicantOf(a),
      archiveTime: a.createdTime || a.archiveTime
    })),
  id: (a) => a.id,
  name: (a) => archiveEntityName(a),
  // 重新归档会改操作人和归档时间，新增日志取首次归档时留存的值
  operator: (a) => a.createdApplicant || applicantOf(a),
  // 提交即归档：新增时刻就是首次归档时间
  time: (a) => a.createdTime || a.archiveTime
})

// 操作日志读取守卫：与归档列表同口径（经办人数据范围或记录上保存的归档人本人）；
// 记录已删除时按删除前快照判定
registerAuditReadGuard('contractArchive', (id) => {
  const archive = findArchive(id) || getDeletedAuditRecord('contractArchive', id)
  return !!archive && canViewArchiveRecord(archive)
})
