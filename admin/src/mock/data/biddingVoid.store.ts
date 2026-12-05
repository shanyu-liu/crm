// @ts-nocheck
/**
 * 招投标子记录作废申请存储（零 import 叶子模块）
 *
 * 覆盖招标文件 / 开标结果 / 竞对信息三类子记录：一律「申请作废 → 审批通过/驳回」，不提供删除。
 *
 * 为什么单拆：bidding.ts（写入方）与 approvalFlow.ts（读取派生审批流）都要读这份数据。
 * approvalFlow 是只被 barrel 引用的叶子，若直接 import bidding.ts 会新增一条反向求值边，
 * 有 TDZ 风险（见 crm-mock-reverse-import-tdz）。放进零 import 叶子，两边引入都不改求值顺序。
 *
 * 记录字段：targetType（document/result/competitor）+ targetId 定位被作废对象；
 * targetLabel 为申请当时的对象描述快照，审批流程 Tab 据此展示。
 * 状态口径：审批中 / 已通过 / 已驳回。同一对象同一时刻至多一条「审批中」；驳回后可再次申请。
 */

/** 原型阶段固定审批人（无登录态与审批流引擎，接入后替换为流程配置） */
export const VOID_APPROVER = '超级管理员'

/** 作废对象类型 → 审批流类别名（与 approvalFlow CATEGORY_ORDER 登记一致） */
export const VOID_CATEGORY = {
  document: '招标文件作废',
  making: '标书作废',
  result: '开标结果作废',
  competitor: '竞对信息作废',
  challenge: '开标质疑作废',
  review: '开标复盘作废',
  improvement: '改进措施作废',
  fee: '投标费用作废'
}

export const mockVoidApplies = []

/**
 * 作废对象配置注册表：各业务模块在自身模块里登记（find/biddingIdOf/labelOf/auditType/
 * notFound/guard/beforeApprove/onApproved），申请/审批端点（bidding.ts）按 targetType 取用。
 * 用注册而非 bidding.ts 直接 import：费用、复盘模块本身 import 了 bidding.ts，反向 import 会成环
 */
const VOID_TARGETS = {}

export function registerVoidTarget(targetType, config) {
  VOID_TARGETS[targetType] = config
}

export function getVoidTarget(targetType) {
  return VOID_TARGETS[targetType]
}

/**
 * 子记录作废状态：读取时按作废申请派生，不落记录本身（申请才是唯一真相）
 * 放在叶子里：bidding.ts 与 bidDocMaking.mock.ts 都要派生，避免后者反向 import 前者
 * - 有审批中 → 作废审批中
 * - 文件/标书/竞对：任一申请已通过 → 已作废（记录保留、只读留痕）
 * - 开标结果：通过即清空结果、项目退回已投标，之后重新登记的是新结果，
 *   故历史通过申请不参与派生，否则新登记的结果一出来就是「已作废」
 */
export function deriveVoidState(targetType, targetId) {
  const applies = mockVoidApplies.filter(
    (a) => a.targetType === targetType && a.targetId === Number(targetId)
  )
  const pending = applies.find((a) => a.status === '审批中')
  if (pending) return { voidStatus: '作废审批中', voidReason: pending.reason }
  if (targetType !== 'result') {
    const approved = applies.find((a) => a.status === '已通过')
    if (approved) return { voidStatus: '已作废', voidReason: approved.reason }
  }
  return { voidStatus: '正常', voidReason: '' }
}

let nextVoidApplyId = 1

/** 分配作废申请 id */
export function allocVoidApplyId() {
  nextVoidApplyId = Math.max(
    nextVoidApplyId,
    ...mockVoidApplies.map((apply) => Number(apply.id) + 1)
  )
  return nextVoidApplyId++
}
