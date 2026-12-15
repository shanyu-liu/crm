// 收入合同业务规则单一真相源：类型、挂靠关系、状态与状态动作守卫
// 页面（表单/列表/详情）与 mock（服务端最终防线）共用，零 import，避免循环依赖

/** 合同类型（字符串枚举，存储即展示文案） */
export const CONTRACT_TYPES = [
  '单项合同',
  '框架合同',
  '子合同',
  '订单',
  '备忘录',
  '附件',
  '增补'
] as const
export type ContractType = (typeof CONTRACT_TYPES)[number]

/**
 * 可挂靠的上级合同类型：空数组 = 独立签订，不关联上级合同
 * - 单项合同下可挂：备忘录、附件、增补
 * - 框架合同下可挂：子合同、订单、备忘录、附件、增补
 * - 子合同下可挂：订单、附件、增补、备忘录
 */
export const CONTRACT_PARENT_TYPES: Record<ContractType, ContractType[]> = {
  单项合同: [],
  框架合同: [],
  子合同: ['框架合同'],
  订单: ['框架合同', '子合同'],
  备忘录: ['单项合同', '框架合同', '子合同'],
  附件: ['单项合同', '框架合同', '子合同'],
  增补: ['单项合同', '框架合同', '子合同']
}

/** 是否需要上级合同 */
export function needsParentContract(type?: string | null): boolean {
  return !!type && (CONTRACT_PARENT_TYPES[type as ContractType]?.length ?? 0) > 0
}

/**
 * 流程回写字段：状态由审批/作废/终止流程、归档标记由档案归档流程回写，录入表单不展示。
 * 录入表单与审批单「申请内容」回显共用，保证两边字段集合一致（合同详情抽屉照常展示）
 */
export const FLOW_WRITEBACK_CODES = ['status', 'archiveOriginal', 'archiveScan']

/**
 * 合同基本信息的条件隐藏字段：独立签订类型不显示上级合同；仅「自动顺延一次」显示顺延月数。
 * 录入表单（ContractBasicForm）与只读详情（ContractBasicView）共用，保证两边字段集合一致
 */
export function conditionalHiddenCodes(type?: string | null, renewMode?: string | null): string[] {
  const codes: string[] = []
  if (!needsParentContract(type)) codes.push('parentId')
  if (renewMode !== '自动顺延一次') codes.push('renewMonths')
  return codes
}

/** 校验挂靠关系，返回错误文案；合法返回空串 */
export function checkContractParent(type?: string | null, parentType?: string | null): string {
  if (!type || !CONTRACT_TYPES.includes(type as ContractType)) return '请选择合同类型'
  const allowed = CONTRACT_PARENT_TYPES[type as ContractType]
  if (!allowed.length) return parentType ? `${type}为独立签订合同，不能关联上级合同` : ''
  if (!parentType) return `${type}必须关联上级合同`
  if (!allowed.includes(parentType as ContractType)) {
    return `${type}只能挂靠在${allowed.join('/')}下，不能挂靠${parentType}`
  }
  return ''
}

/** 可直接开票的合同类型（框架合同仅约定框架，按其下订单/子合同开票；备忘录/附件无金额） */
export const INVOICEABLE_TYPES: ContractType[] = ['单项合同', '子合同', '订单', '增补']
export function canInvoice(type?: string | null): boolean {
  return INVOICEABLE_TYPES.includes(type as ContractType)
}

/** 合同状态 */
export const CONTRACT_STATUSES = [
  '未提交',
  '已提交',
  '审批中',
  '审批通过',
  '扫描件已归档',
  '已驳回',
  '流程作废',
  '合同作废',
  '合同终止'
] as const
export type ContractStatus = (typeof CONTRACT_STATUSES)[number]

/** 扫描件归档表示审批已通过，归档类别在独立列展示 */
export function getContractStatusDisplay(status?: string | null): string {
  return status === '扫描件已归档' ? '审批通过' : status || ''
}

/** 审批通过筛选包含已通过扫描件归档状态流转的历史合同 */
export function matchesContractStatusFilter(status: string, filter: string): boolean {
  return status === filter || (filter === '审批通过' && status === '扫描件已归档')
}

/** 独立归档状态列展示的原件/扫描件归档标识 */
export function getContractArchiveLabels(contract: {
  status?: string | null
  archiveOriginal?: string | null
  archiveScan?: string | null
}): string[] {
  const labels: string[] = []
  if (contract.archiveScan === '是' || contract.status === '扫描件已归档') {
    labels.push('扫描件已归档')
  }
  if (contract.archiveOriginal === '是') labels.push('原件已归档')
  return labels
}

/** 状态标签配色 */
export const CONTRACT_STATUS_TAG: Record<
  string,
  'info' | 'warning' | 'success' | 'danger' | 'primary'
> = {
  未提交: 'info',
  已提交: 'primary',
  审批中: 'warning',
  审批通过: 'success',
  扫描件已归档: 'success',
  已驳回: 'danger',
  流程作废: 'info',
  合同作废: 'danger',
  合同终止: 'danger'
}

/** 合同状态的独立色值；语义色相同的状态仍可在列表中直观区分。 */
export const CONTRACT_STATUS_COLOR: Record<string, string> = {
  未提交: '#909399',
  已提交: '#409eff',
  审批中: '#e6a23c',
  审批通过: '#67c23a',
  扫描件已归档: '#00a884',
  已驳回: '#f56c6c',
  流程作废: '#606266',
  合同作废: '#f04452',
  合同终止: '#e67e22'
}

// 配色表未收录的状态兜底为中性灰，避免 color-mix 拼出 undefined 导致样式失效
const CONTRACT_STATUS_FALLBACK_COLOR = '#909399'

/**
 * 合同状态标签的内联配色（文字/边框/底色），与合同列表同口径：
 * 先按显示名取色，未收录的状态走中性灰兜底；模板里只需调用一次
 */
export function contractStatusTagStyle(status?: string | null): Record<string, string> {
  const color =
    CONTRACT_STATUS_COLOR[getContractStatusDisplay(status)] || CONTRACT_STATUS_FALLBACK_COLOR
  return {
    color,
    borderColor: `color-mix(in srgb, ${color} 28%, white)`,
    backgroundColor: `color-mix(in srgb, ${color} 10%, white)`
  }
}

/** 作废/终止/变更/顺延流程在审标记（流程审批期间合同状态不变；归档提交即生效，不挂标记） */
export const PENDING_ACTIONS = ['作废审批中', '终止审批中', '变更审批中', '顺延审批中'] as const
export type PendingAction = (typeof PENDING_ACTIONS)[number]

/** 在审标记的不可操作提示：挂着标记时作废、终止、顺延、续签、编辑、发起归档均不可用 */
export function pendingActionHint(pendingAction?: string | null): string {
  return pendingAction ? `合同${pendingAction}，审批完成前不可操作` : ''
}

/**
 * 合同有效到期日期：顺延审批通过的顺延到期日期优先，否则原结束日期。
 * 列表列、导出、筛选、到期线索同一口径（原结束日期字段本身不动）
 */
export function contractDueDate(c: {
  expiryDate?: string | null
  extendedExpiryDate?: string | null
}): string {
  return c.extendedExpiryDate || c.expiryDate || ''
}

/** 即将失效的在审标记：挂着这两个标记的合同不能再被新挂靠为上级合同（前端候选与 mock 服务端同口径） */
export const DYING_PENDING_ACTIONS: string[] = ['作废审批中', '终止审批中']

/**
 * 关联招投标项目下拉「无」的表单内取值（前后端共用，改值须同时影响两端）：
 * 必填校验要求做出选择，「无」须是非空值才能通过；提交时转回 null（存储上 biddingId=null 即不关联项目）
 */
export const NO_BIDDING_VALUE = '__no_bidding__'

/** 已生效（履约中）状态：审批通过后的有效合同 */
export const EFFECTIVE_STATUSES: string[] = ['审批通过', '扫描件已归档']
/**
 * 可归档状态：已生效合同 + 已终止合同（终止的合同已签署履约过，原件/扫描件仍需归档）
 * 作废态（流程作废、合同作废）视同合同不存在，不归档（用户 2026-12-08 确认）
 */
export const ARCHIVABLE_STATUSES: string[] = [...EFFECTIVE_STATUSES, '合同终止']
/** 发起归档扫描件附件数量上限（页面上传控件与服务端同口径） */
export const ARCHIVE_SCAN_MAX_COUNT = 20
/** 扫描件附件超过数量上限时的提示 */
export const ARCHIVE_SCAN_EXCEED_MESSAGE = `扫描件附件最多上传 ${ARCHIVE_SCAN_MAX_COUNT} 个`
/** 失效终态：不再参与汇总、到期线索、关联下拉 */
export const DEAD_STATUSES: string[] = ['流程作废', '合同作废', '合同终止']

/** 作废态（流程作废/合同作废）：合同视同不存在，不能作为续标凭据、不参与汇总 */
export const VOIDED_STATUSES: string[] = ['流程作废', '合同作废']
export function isVoidedStatus(status?: string | null): boolean {
  return VOIDED_STATUSES.includes(status || '')
}

/** 可直接编辑基本信息（未进入审批的草稿态，保存即落库） */
export function canEditContract(status?: string | null): boolean {
  return status === '未提交' || status === '已驳回'
}
/** 可发起合同变更：已生效且无在审流程，改动走变更审批，通过前原合同照常生效 */
export function canApplyChange(c: {
  status?: string | null
  pendingAction?: string | null
}): boolean {
  return EFFECTIVE_STATUSES.includes(c.status || '') && !c.pendingAction
}
/**
 * 详情内编辑基本信息的方式：direct 直接保存 / change 提交变更审批 / null 不可编辑
 * 审批在途（已提交、审批中、作废/终止/变更在审）与失效终态均不可编辑
 */
export function contractEditMode(c: {
  status?: string | null
  pendingAction?: string | null
}): 'direct' | 'change' | null {
  if (canEditContract(c.status)) return 'direct'
  if (canApplyChange(c)) return 'change'
  return null
}
/** 可提交审批 */
export function canSubmitContract(status?: string | null): boolean {
  return status === '未提交' || status === '已驳回'
}
/** 审批流在途（可处理审批节点） */
export function isApproving(status?: string | null): boolean {
  return status === '已提交' || status === '审批中'
}
/** 可流程作废：未提交或被驳回，无需审批 */
export function canProcessVoid(status?: string | null): boolean {
  return status === '未提交' || status === '已驳回'
}

type ArchiveFlags = {
  status?: string | null
  archiveOriginal?: string | null
  archiveScan?: string | null
  pendingAction?: string | null
}
const isArchived = (c: ArchiveFlags) => c.archiveOriginal === '是' || c.archiveScan === '是'

/** 可发起合同作废：审批通过，且原件、扫描件均未归档，无在审流程 */
export function canApplyVoid(c: ArchiveFlags): boolean {
  return c.status === '审批通过' && !isArchived(c) && !c.pendingAction
}
/** 可发起合同终止：已生效合同（已归档的只能走终止），无在审流程 */
export function canApplyTerminate(c: ArchiveFlags): boolean {
  return EFFECTIVE_STATUSES.includes(c.status || '') && !c.pendingAction
}
/** 不可作废时的原因提示（供按钮 tooltip / mock 报错共用） */
export function applyVoidBlockReason(c: ArchiveFlags): string {
  if (c.pendingAction) return `合同${c.pendingAction}，请等待流程结束`
  if (isArchived(c)) return '合同原件或扫描件已归档，不能作废，请走合同终止流程'
  if (c.status !== '审批通过') return '仅审批通过的合同可发起合同作废'
  return ''
}

/** 毛利率：毛利 / 总金额，百分比四舍五入保留 2 位；金额为 0 或缺失返回空串 */
export function calcGrossProfitRate(amount?: number | null, grossProfit?: number | null): string {
  if (!amount || grossProfit == null) return ''
  return `${(Math.round((grossProfit / amount) * 10000) / 100).toFixed(2)}%`
}

/** 金额（元）展示：千分位 + 2 位小数；空值显示 - */
export function formatYuan(v?: number | null): string {
  if (v == null) return '-'
  return `${v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 元`
}

/** 续签方式 */
export const RENEW_MODES = ['无', '一次性合同', '自动顺延一次'] as const
/** 交付业务类别 */
export const DELIVERY_CATEGORIES = ['支撑型/自营型', '紧密型'] as const
/** 附件允许格式：jpg / jpeg / png / word / excel / pdf */
export const CONTRACT_ATTACHMENT_ACCEPT = '.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.pdf'
