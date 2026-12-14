/**
 * 线索操作条件与展示文本（与后台 ClueDetailDrawer / 列表页同口径）
 * 按钮可见性只做体验优化，最终以服务端校验为准
 */
import { formatRegion } from '@/utils/format'
import { isClueInSeaPool } from '@/api/clue'

/** 是否转商机审批中 */
export const isConvertPending = (c) => c?.convertApprovalStatus === '审批中'

/** 能否提交转商机：未转化、不在审批中、非待审/无效爬虫、有负责人、非作废、服务端允许 */
export function canConvert(c) {
  if (!c || c.converted || isConvertPending(c)) return false
  if (c.auditStatus === 1 || c.auditStatus === 3) return false
  return c.ownerId != null && c.validStatus !== 2 && c.convertSubmittable !== false
}

/** 转商机按钮文案（与 Web 端 clueConvertButtonState 一致）：驳回后为「重新提交」 */
export const convertText = (c) => (c?.convertApprovalStatus === '已驳回' ? '重新提交' : '转商机')

/** 无负责人且非超管时只读（公海线索） */
export const ownerlessReadonly = (c, profile) => c?.ownerId == null && !profile?.isAdmin

/** 能否编辑：未转化、非作废、不在审批中、非无负责人只读；公海线索无负责人，超管可编辑、其他人认领后才能编辑，与 Web 端及服务端一致 */
export const canEdit = (c, profile) =>
  !!c && !c.converted && c.validStatus !== 2 && !isConvertPending(c) && !ownerlessReadonly(c, profile)

/** 能否写跟进：非作废、不在转商机审批中（审批中服务端拒绝跟进）、非公海只读 */
export const canWriteFollow = (c, profile) => !!c && c.validStatus !== 2 && !isConvertPending(c) && !ownerlessReadonly(c, profile)

/** 能否作废：有效、未转化、不在审批中 */
export const canVoid = (c) => !!c && c.validStatus !== 2 && !c.converted && !isConvertPending(c)

/** 能否认领：在公海池（无负责人、审核有效、未作废、未转化，与 Web 端同口径）且不在转商机审批中 */
export const canClaim = (c) => !!c && isClueInSeaPool(c) && !isConvertPending(c)

/** 线索标题：所属客户名称 */
export const clueTitle = (c) => c?.customerUnitName || c?.customerName || `线索${c?.id ?? ''}`


/** 线索区域文本 */
export const clueRegion = (c) => formatRegion(c?.regionPath)
