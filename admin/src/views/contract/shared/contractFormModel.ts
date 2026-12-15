/**
 * 合同基本信息表单 ⇄ 合同实体的纯映射（无副作用，供 ContractBasicForm 回填与提交共用）
 * 表单里「开始-结束日期」是单字段 dateRange，实体侧拆为 effectiveDate/expiryDate
 */
import type { Contract } from '@/api/contract'
import { needsParentContract } from '@/config/contractRules'

/** 表单模型：实体可写字段 + 单字段日期区间 */
export type ContractFormModel = Partial<Contract> & { dateRange?: string[] }

/** 随 id 一并提交的冗余名称与经办人 */
export interface ContractFormExtra {
  customerName: string
  signSubjectName: string
  ownerId: number
  ownerName: string
}

/** 实体 → 表单模型（经办人名称由调用方按「实体值 ?? 当前用户」算好传入） */
export function toFormModel(d: Partial<Contract>, ownerName: string): Record<string, unknown> {
  const range = [d.effectiveDate || '', d.expiryDate || ''].filter(Boolean)
  return {
    contractType: d.contractType || undefined,
    parentId: d.parentId ?? null,
    name: d.name || '',
    renewFlag: d.renewFlag || '新签',
    signSubjectId: d.signSubjectId ?? null,
    handlerDeptIds: d.handlerDeptIds || [],
    ownerName,
    deliveryDeptIds: d.deliveryDeptIds || [],
    biddingId: d.biddingId ?? null,
    customerId: d.customerId ?? null,
    businessUnitId: d.businessUnitId ?? null,
    partyAContractNo: d.partyAContractNo || '',
    projectManager: d.projectManager || '',
    customerContact: d.customerContact || '',
    customerPhone: d.customerPhone || '',
    marketUserId: d.marketUserId ?? null,
    archivistId: d.archivistId ?? null,
    amount: d.amount ?? undefined,
    grossProfit: d.grossProfit ?? undefined,
    renewMode: d.renewMode || '无',
    renewMonths: d.renewMonths ?? null,
    dateRange: range.length === 2 ? range : [],
    deliveryCategory: d.deliveryCategory || '',
    terms: d.terms || '',
    remark: d.remark || '',
    attachments: d.attachments || []
  }
}

/**
 * 表单模型 → 提交负载。
 * 只含表单可写字段 + 随 id 冗余的名称；状态/归档/派生项由服务端维护，不随表单提交。
 * 新建与编辑共用同一份负载，杜绝「新建漏传字段」的两份实现漂移
 */
export function toPayload(
  m: ContractFormModel,
  extra: ContractFormExtra,
  deliveryInfo: Record<string, unknown>
): Partial<Contract> {
  const range = m.dateRange || []
  return {
    contractType: m.contractType,
    // 独立签订类型不允许挂靠，即使模型里残留旧值也置空
    parentId: needsParentContract(m.contractType) ? (m.parentId ?? null) : null,
    name: m.name,
    renewFlag: m.renewFlag,
    signSubjectId: m.signSubjectId ?? null,
    signSubjectName: extra.signSubjectName,
    handlerDeptIds: m.handlerDeptIds || [],
    ownerId: extra.ownerId,
    ownerName: extra.ownerName,
    deliveryDeptIds: m.deliveryDeptIds || [],
    // 下拉「无」在模型里是哨兵值（见 contractBiddingOptions），存储上不关联项目统一为 null
    biddingId: typeof m.biddingId === 'number' ? m.biddingId : null,
    customerId: m.customerId ?? null,
    customerName: extra.customerName,
    businessUnitId: m.businessUnitId ?? null,
    partyAContractNo: m.partyAContractNo || '',
    projectManager: m.projectManager || '',
    customerContact: m.customerContact || '',
    customerPhone: m.customerPhone || '',
    marketUserId: m.marketUserId ?? null,
    archivistId: m.archivistId ?? null,
    amount: m.amount,
    grossProfit: m.grossProfit,
    renewMode: m.renewMode,
    renewMonths: m.renewMode === '自动顺延一次' ? (m.renewMonths ?? null) : null,
    effectiveDate: range[0] || '',
    expiryDate: range[1] || '',
    deliveryCategory: m.deliveryCategory,
    terms: m.terms || '',
    remark: m.remark || '',
    attachments: m.attachments || [],
    deliveryInfo: { ...deliveryInfo }
  }
}
