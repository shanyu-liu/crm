// @ts-nocheck
/**
 * 字段转换配置 Mock 数据
 * 一套「来源实体+触发场景→目标实体」的转换配置，含 N 条字段规则。
 * 演示两条：合同到期→线索、招投标未中标→线索。
 * CRUD + 供接入点调用的 getEnabledConversion（按 来源+场景+目标 取启用配置）。
 */

import { recordAudit } from './auditLog'
import { registerEntityFields } from './auditFieldLabels'
import { ENTITY_FIELD_CATALOG } from './conversion/entityCatalog'
import { listTransformers } from './conversion/transformers'

// 注册转换配置审计字段中文名
registerEntityFields(
  'entityConversion',
  {
    name: '配置名称',
    sourceEntity: '来源实体',
    triggerScene: '触发场景',
    targetEntity: '目标实体',
    status: '状态',
    emptyStrategy: '空值策略'
  },
  { enumMaps: { status: { 1: '启用', 0: '停用' } } }
)

// 转换配置种子数据（模块顶层声明，持久化）
export const mockConversions = [
  {
    id: 1,
    name: '合同到期→跟进线索',
    sourceEntity: 'contract',
    triggerScene: 'expiry',
    targetEntity: 'clue',
    status: 1,
    emptyStrategy: 'pending',
    fieldRules: [
      { targetField: 'customerName', method: 'direct', sourceField: 'customerName' },
      { targetField: 'source', method: 'fixed', fixedValue: '合同到期' },
      {
        targetField: 'regionPath',
        method: 'lookup',
        lookup: {
          refField: 'customerId',
          refEntity: 'customer',
          pickFields: ['province', 'city'],
          combineTransformer: 'provinceCityToPath',
          transformArgs: { cityField: 'city' }
        }
      },
      {
        targetField: 'detail',
        method: 'template',
        template: '客户「{customerName}」的合同《{name}》已到期，系统自动生成跟进线索'
      }
    ],
    createTime: '2026-08-11 09:00:00',
    updateTime: '2026-08-11 09:00:00'
  },
  {
    id: 2,
    name: '投标未中标→跟进线索',
    sourceEntity: 'bidding',
    triggerScene: 'bidFail',
    targetEntity: 'clue',
    status: 1,
    emptyStrategy: 'pending',
    fieldRules: [
      // 招投标无 customerId，客户名直接取招标单位 bidUnit
      { targetField: 'customerName', method: 'direct', sourceField: 'bidUnit' },
      { targetField: 'source', method: 'fixed', fixedValue: '投标未中标' },
      // 招投标只有 region 文本，用转换器拆成省市数组（无法跨实体关联）
      {
        targetField: 'regionPath',
        method: 'transform',
        sourceField: 'region',
        transformer: 'regionStringToPath'
      },
      {
        targetField: 'detail',
        method: 'template',
        template: '客户「{bidUnit}」的招投标项目《{name}》未中标，系统自动生成跟进线索'
      }
    ],
    createTime: '2026-08-11 09:05:00',
    updateTime: '2026-08-11 09:05:00'
  }
]

let nextConversionId = 100

/** 通用分页 */
function paginate(list, page = 1, pageSize = 20) {
  const total = list.length
  const start = (page - 1) * pageSize
  return { list: list.slice(start, start + pageSize), pagination: { page, pageSize, total } }
}

/**
 * 获取转换配置列表（分页，按 id 倒序）
 */
export function getConversionListMock(params = {}) {
  const { name, sourceEntity, status, page = 1, pageSize = 20 } = params || {}
  const list = mockConversions
    .filter((c) => {
      if (name && !c.name.includes(name)) return false
      if (sourceEntity && c.sourceEntity !== sourceEntity) return false
      if (status != null && c.status !== Number(status)) return false
      return true
    })
    .sort((a, b) => b.id - a.id)
  return paginate(list, page, pageSize)
}

/** 获取转换配置详情 */
export function getConversionDetailMock(id) {
  const cfg = mockConversions.find((c) => c.id === id)
  if (!cfg) throw new Error('转换配置不存在')
  return JSON.parse(JSON.stringify(cfg))
}

/**
 * 按「来源实体 + 触发场景 + 目标实体」取启用中的配置，供接入点调用
 * @returns {Object|null} 命中且 status=1 的配置，否则 null
 */
export function getEnabledConversionMock(sourceEntity, triggerScene, targetEntity) {
  return (
    mockConversions.find(
      (c) =>
        c.sourceEntity === sourceEntity &&
        c.triggerScene === triggerScene &&
        c.targetEntity === targetEntity &&
        c.status === 1
    ) || null
  )
}

/** 新增转换配置 */
export function addConversionMock(data) {
  const now = new Date().toLocaleString('zh-CN')
  const newCfg = {
    id: nextConversionId++,
    name: data.name || '未命名配置',
    sourceEntity: data.sourceEntity || '',
    triggerScene: data.triggerScene || '',
    targetEntity: data.targetEntity || '',
    status: data.status ?? 1,
    emptyStrategy: data.emptyStrategy || 'pending',
    fieldRules: Array.isArray(data.fieldRules) ? data.fieldRules : [],
    createTime: now,
    updateTime: now
  }
  mockConversions.unshift(newCfg)
  recordAudit({
    entityType: 'entityConversion',
    entityId: newCfg.id,
    entityName: newCfg.name,
    action: 'create',
    summary: `新增字段转换配置「${newCfg.name}」`
  })
  return newCfg
}

/** 更新转换配置 */
export function updateConversionMock(id, data) {
  const cfg = mockConversions.find((c) => c.id === id)
  if (!cfg) throw new Error('转换配置不存在')
  Object.assign(cfg, {
    name: data.name ?? cfg.name,
    sourceEntity: data.sourceEntity ?? cfg.sourceEntity,
    triggerScene: data.triggerScene ?? cfg.triggerScene,
    targetEntity: data.targetEntity ?? cfg.targetEntity,
    status: data.status ?? cfg.status,
    emptyStrategy: data.emptyStrategy ?? cfg.emptyStrategy,
    fieldRules: Array.isArray(data.fieldRules) ? data.fieldRules : cfg.fieldRules,
    updateTime: new Date().toLocaleString('zh-CN')
  })
  recordAudit({
    entityType: 'entityConversion',
    entityId: cfg.id,
    entityName: cfg.name,
    action: 'update',
    summary: `编辑字段转换配置「${cfg.name}」`
  })
  return cfg
}

/** 删除转换配置 */
export function deleteConversionMock(id) {
  const idx = mockConversions.findIndex((c) => c.id === id)
  if (idx === -1) throw new Error('转换配置不存在')
  const [removed] = mockConversions.splice(idx, 1)
  recordAudit({
    entityType: 'entityConversion',
    entityId: removed.id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除字段转换配置「${removed.name}」`
  })
  return true
}

/** 切换启用/停用 */
export function toggleConversionStatusMock(id, status) {
  const cfg = mockConversions.find((c) => c.id === id)
  if (!cfg) throw new Error('转换配置不存在')
  cfg.status = Number(status)
  cfg.updateTime = new Date().toLocaleString('zh-CN')
  recordAudit({
    entityType: 'entityConversion',
    entityId: cfg.id,
    entityName: cfg.name,
    action: 'action',
    summary: `${cfg.status === 1 ? '启用' : '停用'}字段转换配置「${cfg.name}」`
  })
  return true
}

/** 获取实体字段目录（配置页下拉用） */
export function getEntityCatalogMock() {
  return ENTITY_FIELD_CATALOG
}

/** 获取已注册转换器列表（配置页 transform 方式下拉用） */
export function getConversionTransformersMock() {
  return listTransformers()
}

