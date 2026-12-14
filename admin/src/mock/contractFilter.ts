// @ts-nocheck
/**
 * 合同列表扩展筛选（纯函数，零 import，防 mock 模块间循环引用与 TDZ）
 *
 * 分两段：
 * - 原始字段筛选：直接读记录自存字段，在 paginate 之前执行
 * - 派生字段筛选：客户名称/客户所属类别是读取时从客户档案反查的（档案可改，不落快照），
 *   必须在 enrich 之后比对，否则拿到的是空值或过期值
 */

// 已作废状态：与 config/contractRules.ts 的 VOIDED_STATUSES 同值（本文件保持零 import，两处须同步）
const VOIDED_STATUS_SET = ['流程作废', '合同作废']

/** 逗号分隔的数字 id 串 → 数组；空串返回 null 表示未筛选 */
function toIdList(v) {
  if (v == null || v === '') return null
  const ids = String(v)
    .split(',')
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n))
  return ids.length ? ids : null
}

/** 可选数值参数：空值/非法值视为未筛选；0 是合法值 */
function toNum(v) {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** 记录侧 id 数组与筛选集合有交集即命中 */
function hitAny(ids, targets) {
  return (ids || []).some((id) => targets.includes(Number(id)))
}

/** 字符串包含匹配（记录侧空值不命中） */
function contains(field, keyword) {
  return String(field || '').includes(String(keyword))
}

/**
 * 日期/时间串归一为 YYYY-MM-DD：兼容存量 toLocaleString 斜杠格式（2026/8/5 10:00:00）
 * 与标准格式（2026-08-05 10:00:00），按字典序比较才可靠；解析不了原样返回
 */
export function toDateKey(v) {
  if (v == null || v === '') return ''
  const m = String(v).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!m) return String(v)
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/** 日期区间：含起止当日；记录无日期时不命中 */
function inDateRange(date, start, end) {
  if (!start && !end) return true
  if (!date) return false
  const d = toDateKey(date)
  if (start && d < start) return false
  if (end && d > end) return false
  return true
}

/** 原始字段筛选：只读合同自存字段 */
export function applyRawContractFilters(list, p = {}) {
  let out = list
  if (p.partyAContractNo) {
    out = out.filter((c) => contains(c.partyAContractNo, p.partyAContractNo))
  }
  if (p.renewFlag) out = out.filter((c) => c.renewFlag === p.renewFlag)
  const subjectId = toNum(p.signSubjectId)
  if (subjectId != null) out = out.filter((c) => Number(c.signSubjectId) === subjectId)
  // 部门多选：前端树选择已含子部门，合同任一部门落在所选集合内即命中
  const handlerIds = toIdList(p.handlerDeptIds)
  if (handlerIds) out = out.filter((c) => hitAny(c.handlerDeptIds, handlerIds))
  const deliveryIds = toIdList(p.deliveryDeptIds)
  if (deliveryIds) out = out.filter((c) => hitAny(c.deliveryDeptIds, deliveryIds))
  const marketUserId = toNum(p.marketUserId)
  if (marketUserId != null) out = out.filter((c) => Number(c.marketUserId) === marketUserId)
  if (p.projectManager) out = out.filter((c) => contains(c.projectManager, p.projectManager))
  if (p.customerContact) out = out.filter((c) => contains(c.customerContact, p.customerContact))
  if (p.biddingName) out = out.filter((c) => contains(c.biddingName, p.biddingName))
  if (p.archiveOriginal) out = out.filter((c) => (c.archiveOriginal || '否') === p.archiveOriginal)
  if (p.archiveScan) out = out.filter((c) => (c.archiveScan || '否') === p.archiveScan)
  // 在审标记：「无」= 当前没有作废/终止/变更流程在途
  if (p.pendingAction === '无') out = out.filter((c) => !c.pendingAction)
  else if (p.pendingAction) out = out.filter((c) => c.pendingAction === p.pendingAction)
  // 作废原因只对已作废合同生效：作废审批中的合同也挂着申请时的原因，但尚未作废，不应命中
  const voidReason = toNum(p.voidReason)
  if (voidReason != null) {
    out = out.filter(
      (c) => VOIDED_STATUS_SET.includes(c.status) && Number(c.voidReason) === voidReason
    )
  }
  // 到期日期按有效到期日筛选：顺延审批通过的顺延到期日期优先（与列表列、导出、详情、到期线索同口径，
  // 同 config/contractRules.ts 的 contractDueDate；本文件保持零 import，两处须同步）
  if (p.expiryStart || p.expiryEnd) {
    out = out.filter((c) =>
      inDateRange(c.extendedExpiryDate || c.expiryDate, p.expiryStart, p.expiryEnd)
    )
  }
  return out
}

/** 是否带了派生字段筛选（决定是否需要先 enrich 再分页） */
export function hasDerivedContractFilter(p = {}) {
  return Boolean(p.customerCategory || p.customerName)
}

/** 派生字段筛选：入参必须是 enrich 之后的记录（客户名称按 customerId 反查档案，可改名） */
export function applyDerivedContractFilters(list, p = {}) {
  let out = list
  if (p.customerName) out = out.filter((c) => contains(c.customerName, p.customerName))
  if (p.customerCategory) out = out.filter((c) => c.customerCategory === p.customerCategory)
  return out
}
