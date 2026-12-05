// @ts-nocheck
/**
 * 实体字段元数据目录（零依赖基础层）
 * 参考 placementCatalog 的思路，静态维护「每个实体有哪些字段/类型/能否作关联源」，
 * 供字段转换配置页的下拉选择使用。新增实体只需在此登记。
 * 本文件不 import 任何业务 mock。
 */

/**
 * 字段元数据
 * @typedef {Object} EntityField
 * @property {string} key 字段名
 * @property {string} label 中文名
 * @property {'string'|'number'|'array'|'boolean'} type 值类型
 * @property {string} [refEntity] 该字段为关联 ID 时指向的实体（供 lookup 映射方式用）
 */

// 实体目录：entity → { label, role, fields }
// role: 'source' 可作转换来源 | 'target' 可作转换目标 | 'both'
export const ENTITY_FIELD_CATALOG = {
  contract: {
    label: '合同',
    role: 'source',
    fields: [
      { key: 'name', label: '合同名称', type: 'string' },
      { key: 'code', label: '合同编号', type: 'string' },
      { key: 'customerId', label: '客户ID', type: 'number', refEntity: 'customer' },
      { key: 'customerName', label: '客户名称', type: 'string' },
      { key: 'amount', label: '合同总金额(元)', type: 'number' },
      { key: 'expiryDate', label: '到期日期', type: 'string' },
      { key: 'renewMode', label: '续签方式', type: 'string' },
      { key: 'ownerName', label: '负责人', type: 'string' }
    ]
  },
  bidding: {
    label: '招投标',
    role: 'source',
    fields: [
      { key: 'name', label: '项目名称', type: 'string' },
      { key: 'customerId', label: '所属客户ID', type: 'number', refEntity: 'customer' },
      { key: 'customerName', label: '所属客户', type: 'string' },
      { key: 'budget', label: '项目预算(万元)', type: 'number' },
      { key: 'region', label: '项目所在区域', type: 'string' },
      { key: 'failReason', label: '未中标原因', type: 'string' },
      { key: 'resultRemark', label: '结果备注', type: 'string' }
    ]
  },
  customer: {
    label: '客户',
    role: 'source',
    fields: [
      { key: 'name', label: '客户名称', type: 'string' },
      { key: 'province', label: '所在省', type: 'string' },
      { key: 'city', label: '所在市', type: 'string' }
    ]
  },
  clue: {
    label: '线索',
    role: 'target',
    fields: [
      { key: 'customerName', label: '客户名称', type: 'string' },
      { key: 'regionPath', label: '区域', type: 'array' },
      { key: 'detail', label: '线索详情', type: 'string' },
      { key: 'source', label: '线索来源', type: 'string' }
    ]
  }
}

/**
 * 取指定实体的字段列表（配置页下拉用）
 * @param {string} entity 实体名
 * @returns {EntityField[]}
 */
export function getEntityFields(entity) {
  const e = ENTITY_FIELD_CATALOG[entity]
  return e ? e.fields : []
}

/**
 * 取可作为「来源」的实体选项
 * @returns {{value:string, label:string}[]}
 */
export function getSourceEntityOptions() {
  return Object.keys(ENTITY_FIELD_CATALOG)
    .filter((k) => ['source', 'both'].includes(ENTITY_FIELD_CATALOG[k].role))
    .map((k) => ({ value: k, label: ENTITY_FIELD_CATALOG[k].label }))
}

/**
 * 取可作为「目标」的实体选项
 * @returns {{value:string, label:string}[]}
 */
export function getTargetEntityOptions() {
  return Object.keys(ENTITY_FIELD_CATALOG)
    .filter((k) => ['target', 'both'].includes(ENTITY_FIELD_CATALOG[k].role))
    .map((k) => ({ value: k, label: ENTITY_FIELD_CATALOG[k].label }))
}
