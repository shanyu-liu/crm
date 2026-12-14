/**
 * 客户表单的回填与候选数据处理（与后台 CustomerInfoEdit 同口径）
 */
import { customerRegionPath, pruneHiddenNonSoeFields } from '@/api/customer'

export const NON_SOE_KEYS = ['establishDate', 'taxClearanceStatus', 'taxClearanceFiles', 'taxClearanceReason', 'soeProjectExperience', 'soeProjectExample', 'clientPartyAName']

/**
 * 排除指定客户及其子树，用于上级客户候选（防止选自身或下级成环）
 * @param {object[]} tree 客户树
 * @param {number} [excludeId]
 */
export function excludeSubtree(tree, excludeId) {
  if (!excludeId) return tree || []
  return (tree || [])
    .filter((n) => n.id !== excludeId)
    .map((n) => ({ ...n, children: n.children ? excludeSubtree(n.children, excludeId) : [] }))
}

/**
 * 基本信息初始值：编辑回填；新增默认潜在客户(1) + 等级 C
 * 协同归属只回填 type + id（名称由服务端实时反查），保留本应归属人标记
 */
export function toBasicModel(c) {
  if (!c) return { customerStatus: 1, customerGrade: 'C', assignees: [] }
  return {
    customerStatus: c.customerStatus,
    category: c.category,
    name: c.name,
    shortName: c.shortName,
    taxNumber: c.taxNumber,
    customerType: c.customerType,
    industryLine: c.industryLine,
    region: customerRegionPath(c.province, c.city),
    address: c.address,
    departmentId: c.departmentId,
    ownerId: c.ownerId,
    deliveryOwnerIds: c.deliveryOwnerIds || [],
    assignees: (c.assignees || []).map((a) => ({ type: a.type, id: a.id, name: a.name, isExpectedOwner: a.isExpectedOwner })),
    customerGrade: c.customerGrade,
    source: c.source,
    parentId: c.parentId,
    remark: c.remark
  }
}

/** 非国企补充信息初始值：先剔除被联动隐藏的矛盾值 */
export function toNonSoeModel(c) {
  if (!c) return {}
  const loaded = {
    establishDate: c.establishDate || '',
    taxClearanceStatus: c.taxClearanceStatus || '',
    taxClearanceFiles: Array.isArray(c.taxClearanceFiles) ? [...c.taxClearanceFiles] : [],
    taxClearanceReason: c.taxClearanceReason || '',
    soeProjectExperience: c.soeProjectExperience || '',
    soeProjectExample: c.soeProjectExample || '',
    clientPartyAName: c.clientPartyAName || ''
  }
  return { ...loaded, ...pruneHiddenNonSoeFields(loaded) }
}

/** 客户需求信息初始值 */
export function toDemand(c) {
  return {
    hrServiceDemand: c?.hrServiceDemand || '',
    budgetInfo: c?.budgetInfo || '',
    competitionInfo: c?.competitionInfo || '',
    cooperationInfo: c?.cooperationInfo || '',
    attachments: Array.isArray(c?.attachments) ? [...c.attachments] : []
  }
}
