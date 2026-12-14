/**
 * 商机操作条件与展示文本（与后台商机列表 / 详情同口径）
 * 按钮可见性只做体验优化，最终以服务端校验为准
 */
import { formatRegion } from '@/utils/format'
import { isOverdue } from '@/utils/date'

/** 转招投标审批中（与后台 isOpportunityConvertLocked、服务端拦截同口径：只看 convertApprovalStatus） */
export const isConvertPending = (o) => o?.convertApprovalStatus === '审批中'

/** 能否编辑：非转招投标(4)、非作废(8)、不在转招投标审批中（审批中服务端拒绝编辑） */
export const canEdit = (o) => !!o && o.stage !== 4 && o.stage !== 8 && !isConvertPending(o)

/** 能否调整状态：非转招投标(4)、非作废(8)、不在转招投标审批中（审批中服务端拒绝调整） */
export const canAdjustStage = (o) => !!o && o.stage !== 4 && o.stage !== 8 && !isConvertPending(o)

/** 能否作废：与调整状态同口径（转招投标、已作废、转招投标审批中不可作废） */
export const canVoid = canAdjustStage

/** 能否写跟进：仅待跟进/跟进中/谈判中(1/2/3)且不在转招投标审批中；转招投标、结果态、作废不再跟进（与服务端跟进提醒同口径） */
export const canWriteFollow = (o) => !!o && [1, 2, 3].includes(o.stage) && !isConvertPending(o)

/** 能否提交转招投标：谈判中(3) */
export const canConvertBidding = (o) => !!o && o.stage === 3

/** 转招投标按钮文案 */
export function convertBiddingText(o) {
  if (isConvertPending(o)) return '审批中'
  if (['rejected', 'withdrawn'].includes(o?.convertStatus)) return '重新提交审批'
  return '提交转招投标审批'
}

/** 负责人文本：为空时待分配 / 公海池 */
export const ownerText = (o) => o?.ownerName || (o?.assignStatus === 1 ? '待分配' : '公海池')

/** 列表卡片底栏右侧文字：已作废不显示；有下次跟进时显示时间，逾期标红（商机列表与客户详情关联商机共用） */
export function oppFollowFoot(o, isVoid) {
  if (isVoid) return {}
  if (!o.nextFollowTime) return { text: '未安排下次跟进' }
  const overdue = isOverdue(o.nextFollowTime)
  const time = String(o.nextFollowTime).slice(5, 16)
  return overdue ? { text: `跟进已逾期 ${time}`, tone: 'danger' } : { text: `下次跟进 ${time}` }
}

/** 名称（编号）：两者都有时拼接，缺一个就取另一个，都没有用兜底文本 */
export const nameWithCode = (name, code, fallback = '') => (name && code ? `${name}（${code}）` : name || code || fallback)

/** 关联来源标签：3 合同，其余为招投标项目 */
export const sourceRefLabel = (o) => (o?.sourceRefType === 3 ? '关联合同' : '关联招投标项目')

/** 关联来源展示文本：名称（编号） */
export const sourceRefText = (o) => nameWithCode(o?.sourceRefName, o?.sourceRefCode, `${o?.sourceRefType === 3 ? '合同' : '项目'} #${o?.sourceRefId}`)

/**
 * 商机公海状态范围（D59）：待跟进(1)、跟进中(2)、谈判中(3)
 * mobile 不能引用 admin 文件，须与 admin/src/utils/opportunitySeaPool.ts 的 OPPORTUNITY_SEA_POOL_STAGES 保持一致
 */
export const OPPORTUNITY_SEA_POOL_STAGES = [1, 2, 3]

/** 能否认领：在公海（审核有效、无负责人、待跟进/跟进中/谈判中，与 Web 端 isOpportunityInSeaPool 同口径）且不在转招投标审批中 */
export const canClaim = (o) =>
  !!o && !o.ownerId && OPPORTUNITY_SEA_POOL_STAGES.includes(Number(o.stage)) && o.auditStatus !== 1 && o.auditStatus !== 3 && !isConvertPending(o)

/** 无负责人且非超管时只读（公海商机，与线索 ownerlessReadonly 同口径） */
export const ownerlessReadonly = (o, profile) => o?.ownerId == null && !profile?.isAdmin

/** 业务区域文本 */
export const regionText = (o) => formatRegion(o?.businessRegion)

/**
 * 项目类型字段校验（文案与后台一致），只校验已勾选的类型
 * @returns {{support:object, compact:object}}
 */
export function validateProjectFields(types, support, compact) {
  const s = {}
  const c = {}
  if (types.includes(1)) {
    if (!support.laborServiceTypes?.length) s.laborServiceTypes = '请选择业务类型'
    if (!support.servicePostTypes?.length) s.servicePostTypes = '请选择服务岗位类型'
    if (support.staffScale == null || support.staffScale === '') s.staffScale = '请输入需求人员总规模'
  }
  if (types.includes(2)) {
    if (!compact.subcontractTypes?.length) c.subcontractTypes = '请选择业务类型'
    if (compact.economicResponsibility == null) c.economicResponsibility = '请选择经济责任承担方'
  }
  return { support: s, compact: c }
}

/**
 * 查重命中提示文案（与后台一致）
 * @param {object[]} matches 命中的商机
 * @param {string} tail 结尾说明
 */
export function duplicateMessage(matches, tail) {
  const lines = matches.map((m) => `「${m.name || m.code || '-'}」：${m.ownerName || '公海池'}（${m.deptName || '未分配部门'}）`)
  return `检测到相同所属客户和联系人姓名的商机：\n${lines.join('\n')}\n\n${tail}`
}
