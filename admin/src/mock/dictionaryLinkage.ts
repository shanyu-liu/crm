// @ts-nocheck
/**
 * 数据字典 - 字段联动显隐规则 Mock 数据（三期）
 * 覆盖：按页面位置（菜单→子页面→子模块）维度的联动规则增删改查
 * 一条规则 = 若干条件（按 logic 组合）命中后，对目标字段执行 show/hide/require/optional
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'

// 注册联动规则实体的审计字段中文名：目标字段与条件只登记可读侧（targetName / conditionsText），
// 原始的编排 id 与条件对象数组在日志里只能显示成裸 id 和 JSON
registerEntityFields(
  'dictLinkageRule',
  {
    name: '规则名称',
    targetName: '目标字段',
    action: '触发动作',
    logic: '条件逻辑',
    // 条件列表可在编辑抽屉里增删改，不登记则只改条件时整条日志不产生
    conditionsText: '触发条件',
    enabled: '是否启用'
  },
  {
    enumMaps: {
      action: { show: '显示', hide: '隐藏', require: '设为必填', optional: '设为非必填' },
      logic: { and: '全部满足', or: '任一满足' },
      enabled: { true: '启用', false: '停用' }
    }
  }
)

// 联动规则内存表（模块顶层声明，符合 Mock 规范）
// 交付信息条件必填种子规则：由 deliveryInfoSchema 的 requiredWhen 迁移而来，
// action=require（命中即目标字段必填），条件用 eq（源字段值等于比较值）
const DELIVERY_SUPPORT_LOC = {
  menu: 'contract',
  subPage: 'contract_draft',
  subModule: 'delivery_support'
}
const DELIVERY_TIGHT_LOC = {
  menu: 'contract',
  subPage: 'contract_draft',
  subModule: 'delivery_tight'
}
const BID_DOC_REVIEW_HANDLE_LOC = {
  menu: 'bidding',
  subPage: 'bidding_doc_review',
  subModule: 'review_handle'
}
// 招投标立项基本信息：标的性质（新标/续标）驱动原合同两字段的显隐与必填
const BIDDING_BASIC_LOC = {
  menu: 'bidding',
  subPage: 'bidding_detail',
  subModule: 'basic_info'
}
// 客户非国企补充信息：无欠税证明（有/无）与是否承接过国企项目（是/否）驱动三个子字段的显隐。
// 区块整体的显隐（所属类别≠国企才出现）不在此处——源字段 category 在 basic_info 位置，
// 规则按 sourcePlacementId 只能引用本位置字段，故由页面判断（见 CustomerInfoEdit）
const CUSTOMER_NON_SOE_LOC = {
  menu: 'customer',
  subPage: 'customer_detail',
  subModule: 'non_soe_info'
}
const SEED_TIME = '2025-03-01 09:00:00'
/** 生成一条「源字段等于某值 → 目标字段必填」规则 */
function seedRequire(id, loc, name, targetId, sourceId, value) {
  return {
    id,
    ...loc,
    name,
    targetPlacementId: targetId,
    action: 'require',
    logic: 'and',
    conditions: [{ sourcePlacementId: sourceId, operator: 'eq', value }],
    enabled: true,
    createTime: SEED_TIME,
    updateTime: SEED_TIME
  }
}
/** 生成一条「源字段不等于某值 → 目标字段隐藏」规则（源为空时同样命中，故字段初始即隐藏） */
function seedHideUnless(id, loc, name, targetId, sourceId, value) {
  return {
    id,
    ...loc,
    name,
    targetPlacementId: targetId,
    action: 'hide',
    logic: 'and',
    conditions: [{ sourcePlacementId: sourceId, operator: 'ne', value }],
    enabled: true,
    createTime: SEED_TIME,
    updateTime: SEED_TIME
  }
}
export const mockLinkageRules = [
  // —— 支撑型/自营型（绑定 id 见 fieldPlacements dsupField）——
  // 2026-10 按「支撑型」字段表重做：条件字段编排即必填，条件不满足时整项隐藏（原 1-6 条件必填规则作废）
  seedHideUnless(101, DELIVERY_SUPPORT_LOC, '税金标准非其他时隐藏说明', 1651, 1650, '其他'),
  seedHideUnless(102, DELIVERY_SUPPORT_LOC, '未同意垫资时隐藏垫资形式', 1991, 1656, '是'),
  // 垫资形式随「是否同意垫资」隐藏时由页面清空，故此条单看垫资形式即可覆盖两级联动
  seedHideUnless(103, DELIVERY_SUPPORT_LOC, '非协议垫资时隐藏垫资确权方式', 1992, 1991, '协议垫资'),
  seedHideUnless(104, DELIVERY_SUPPORT_LOC, '未同意垫资时隐藏最高垫资金额', 1657, 1656, '是'),
  seedHideUnless(105, DELIVERY_SUPPORT_LOC, '未同意垫资时隐藏垫资期限', 1659, 1656, '是'),
  seedHideUnless(106, DELIVERY_SUPPORT_LOC, '未同意垫资时隐藏垫资利息标准', 1660, 1656, '是'),
  seedHideUnless(107, DELIVERY_SUPPORT_LOC, '不收残保金时隐藏收取规则', 1993, 1663, '是'),
  seedHideUnless(108, DELIVERY_SUPPORT_LOC, '不收工会费时隐藏收取返还规则', 1995, 1994, '是'),
  seedHideUnless(109, DELIVERY_SUPPORT_LOC, '不收招聘费时隐藏收取规则', 1997, 1996, '是'),
  seedHideUnless(110, DELIVERY_SUPPORT_LOC, '不计提风险金时隐藏计提方式', 2003, 2002, '是'),
  seedHideUnless(111, DELIVERY_SUPPORT_LOC, '不计提风险金时隐藏计提标准', 2004, 2002, '是'),
  seedHideUnless(112, DELIVERY_SUPPORT_LOC, '无计提2时隐藏计提2基准', 2006, 2005, '是'),
  seedHideUnless(113, DELIVERY_SUPPORT_LOC, '无计提2时隐藏计提2比例', 2007, 2005, '是'),
  seedHideUnless(114, DELIVERY_SUPPORT_LOC, '非法务报审时隐藏报审意见', 2010, 2009, '是'),
  seedHideUnless(115, DELIVERY_SUPPORT_LOC, '法务报审非否时隐藏免法审原因', 2011, 2009, '否'),
  // —— 紧密型（绑定 id 见 fieldPlacements dtightField）——
  // 2026-10 按「紧密型」字段表：只落字段表写明出现条件的字段（规则 id 201 起，202/215-219 已随字段表删除）。
  // 残保金收取规则、甲方客户名称字段表未写条件，常显；非国企组整体显隐取决于客户所属类别，由页面 hiddenCodes 控制
  seedHideUnless(201, DELIVERY_TIGHT_LOC, '税金标准非其他时隐藏说明', 1677, 1676, '其他'),
  seedHideUnless(203, DELIVERY_TIGHT_LOC, '未同意垫资时隐藏最高垫资金额', 1685, 1684, '是'),
  seedHideUnless(204, DELIVERY_TIGHT_LOC, '未同意垫资时隐藏垫资期限', 1687, 1684, '是'),
  seedHideUnless(205, DELIVERY_TIGHT_LOC, '未同意垫资时隐藏垫资利息标准', 1688, 1684, '是'),
  seedHideUnless(206, DELIVERY_TIGHT_LOC, '不计提风险金时隐藏计提方式', 1965, 1964, '是'),
  seedHideUnless(207, DELIVERY_TIGHT_LOC, '不计提风险金时隐藏计提标准', 1966, 1964, '是'),
  seedHideUnless(208, DELIVERY_TIGHT_LOC, '无计提2时隐藏计提2基准', 1968, 1967, '是'),
  seedHideUnless(209, DELIVERY_TIGHT_LOC, '无计提2时隐藏计提2比例', 1969, 1967, '是'),
  seedHideUnless(210, DELIVERY_TIGHT_LOC, '非法务报审时隐藏报审意见', 1972, 1971, '是'),
  seedHideUnless(211, DELIVERY_TIGHT_LOC, '法务报审非否时隐藏免法审原因', 1973, 1971, '否'),
  seedHideUnless(212, DELIVERY_TIGHT_LOC, '无欠税证明非「有」时隐藏附件', 1978, 1977, '有'),
  seedHideUnless(213, DELIVERY_TIGHT_LOC, '无欠税证明非「无」时隐藏原因', 1979, 1977, '无'),
  seedHideUnless(214, DELIVERY_TIGHT_LOC, '未承接过国企项目时隐藏举例', 1982, 1980, '是'),
  // —— 标书审核处理（绑定 id 见 fieldPlacements bdrField）——
  // 校验不通过必须写清单，否则整改责任人拿不到可执行的整改依据
  seedRequire(12, BID_DOC_REVIEW_HANDLE_LOC, '格式校验不通过时问题清单必填', 1832, 1830, '不通过'),
  seedRequire(
    13,
    BID_DOC_REVIEW_HANDLE_LOC,
    '必填项校验不通过时缺漏清单必填',
    1833,
    1831,
    '不通过'
  ),
  // 校验通过（或尚未选）时清单无内容可填，整项不出现；只在选「不通过」时露出
  seedHideUnless(
    14,
    BID_DOC_REVIEW_HANDLE_LOC,
    '格式校验非不通过时隐藏问题清单',
    1832,
    1830,
    '不通过'
  ),
  seedHideUnless(
    15,
    BID_DOC_REVIEW_HANDLE_LOC,
    '必填项校验非不通过时隐藏缺漏清单',
    1833,
    1831,
    '不通过'
  ),
  // —— 招投标立项/标的性质（绑定 id 见 fieldPlacements bdField：1841 标的性质、1842 原合同、1843 原合同到期日）——
  // 续标必须关联原合同作为凭据：无可关联的系统内合同时一律按新标算，不开人工填写例外档
  seedRequire(16, BIDDING_BASIC_LOC, '续标时原合同必填', 1842, 1841, '续标'),
  // 新标（或尚未选）没有可关联的原合同，整项不出现；只在选「续标」时露出。
  // 到期日随原合同自动带出，同样只在续标时有意义
  seedHideUnless(17, BIDDING_BASIC_LOC, '非续标时隐藏原合同', 1842, 1841, '续标'),
  seedHideUnless(18, BIDDING_BASIC_LOC, '非续标时隐藏原合同到期日', 1843, 1841, '续标'),
  // 原合同编号与原合同成对（编辑表单 hiddenCodes 屏掉、仅详情展示）：新标详情不应多出一行空编号
  seedHideUnless(23, BIDDING_BASIC_LOC, '非续标时隐藏原合同编号', 1847, 1841, '续标'),
  // —— 客户非国企补充信息（绑定 id 见 fieldPlacements cnsField：1851 无欠税证明、
  // 1852 附件、1853 原因、1854 是否承接过国企项目、1855 举例、1856 甲方客户名称）——
  // 四条都只管显隐不管必填：这批字段用户明确要求全部非必填。
  // 选「有」才上传证明、选「无」才写原因，两者互斥；尚未选时两项都不出现
  seedHideUnless(19, CUSTOMER_NON_SOE_LOC, '无欠税证明非「有」时隐藏附件', 1852, 1851, '有'),
  seedHideUnless(20, CUSTOMER_NON_SOE_LOC, '无欠税证明非「无」时隐藏原因', 1853, 1851, '无'),
  seedHideUnless(21, CUSTOMER_NON_SOE_LOC, '未承接过国企项目时隐藏举例', 1855, 1854, '是'),
  // 甲方客户名称与举例同源同条件：它问的是「承接国企项目时的甲方是谁」，
  // 未承接过国企项目则无甲方可填，与举例成对隐藏
  seedHideUnless(22, CUSTOMER_NON_SOE_LOC, '未承接过国企项目时隐藏甲方客户名称', 1856, 1854, '是')
]
// 种子 id 不连续（交付支撑型从 101 起），按最大 id 续号，避免新增规则撞号
let nextLinkageId = Math.max(...mockLinkageRules.map((r) => r.id)) + 1

const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19)

// 条件比较符中文名，与前端 LINKAGE_OPERATOR_OPTIONS 同值
const OPERATOR_LABELS = {
  eq: '等于',
  ne: '不等于',
  contains: '包含',
  notContains: '不包含',
  empty: '为空',
  notEmpty: '不为空',
  gt: '大于',
  lt: '小于'
}

// 编排 id → 字段名：由 dictionary.ts 加载时注入（它 import 本文件，本文件不能反向 import，否则成环）
let placementName = (id) => (id == null ? '' : `字段${id}`)
export function setLinkagePlacementNameResolver(fn) {
  placementName = fn
}

/** 联动规则转日志形状：目标字段与条件转成可读文本 */
function linkageAuditShape(r) {
  const conds = Array.isArray(r.conditions) ? r.conditions : []
  const valueLess = new Set(['empty', 'notEmpty'])
  return {
    ...r,
    targetName: placementName(r.targetPlacementId),
    conditionsText: conds
      .map((c) => {
        const op = OPERATOR_LABELS[c.operator] || c.operator
        const value = valueLess.has(c.operator) ? '' : `「${c.value ?? ''}」`
        return `${placementName(c.sourcePlacementId)} ${op}${value}`
      })
      .join('；')
  }
}

/**
 * 循环依赖检测（服务端最终防线，与 LinkageRuleDrawer 同口径）：把本规则与同位置其他已启用规则
 * 合并成「目标 ← 源」有向图，只判定经本规则新增的边构成的环——某个源字段沿依赖能走回目标即成环，
 * 与本规则无关的既有环不误拦。本规则停用时不参与检测
 * @param rule 待保存（或待启用）的规则完整形态
 */
function hasCircularDependency(rule) {
  if (!rule.enabled) return false
  const graph = new Map()
  const collect = (r) => {
    if (!r.enabled) return
    const t = Number(r.targetPlacementId)
    if (!graph.has(t)) graph.set(t, new Set())
    ;(r.conditions || []).forEach((c) => {
      if (c.sourcePlacementId != null) graph.get(t).add(Number(c.sourcePlacementId))
    })
  }
  mockLinkageRules
    .filter(
      (r) =>
        r.id !== rule.id &&
        r.menu === rule.menu &&
        r.subPage === rule.subPage &&
        r.subModule === rule.subModule
    )
    .forEach(collect)
  collect(rule)
  const start = Number(rule.targetPlacementId)
  // 可达性是静态的：已访问且没走到目标的节点，换个源出发也走不到，可共用 visited
  const visited = new Set()
  const reaches = (node) => {
    if (node === start) return true
    if (visited.has(node)) return false
    visited.add(node)
    for (const dep of graph.get(node) || []) {
      if (reaches(dep)) return true
    }
    return false
  }
  return (rule.conditions || []).some(
    (c) => c.sourcePlacementId != null && reaches(Number(c.sourcePlacementId))
  )
}

const CYCLE_MESSAGE = '检测到循环依赖：该规则会导致字段间相互触发，请调整'

/** 按位置反查该位置下全部联动规则 */
export function getFieldLinkageRulesMock(params = {}) {
  const { menu, subPage, subModule } = params || {}
  if (!menu || !subPage || !subModule) return { list: [] }
  const list = mockLinkageRules.filter(
    (r) => r.menu === menu && r.subPage === subPage && r.subModule === subModule
  )
  return { list }
}

/** 新增联动规则 */
export function addFieldLinkageRuleMock(data) {
  const item = {
    id: nextLinkageId++,
    menu: data.menu || '',
    subPage: data.subPage || '',
    subModule: data.subModule || '',
    name: data.name || '未命名规则',
    targetPlacementId: data.targetPlacementId ?? null,
    action: data.action || 'show',
    logic: data.logic || 'and',
    // 条件列表：每项 { sourcePlacementId, operator, value }
    conditions: Array.isArray(data.conditions) ? data.conditions : [],
    enabled: data.enabled ?? true,
    createTime: now(),
    updateTime: now()
  }
  if (hasCircularDependency(item)) throw new Error(CYCLE_MESSAGE)
  mockLinkageRules.push(item)
  recordAudit({
    entityType: 'dictLinkageRule',
    entityId: item.id,
    entityName: item.name,
    action: 'create',
    summary: `新增联动规则「${item.name}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: linkageAuditShape(item)
  })
  return item
}

/** 更新联动规则 */
export function updateFieldLinkageRuleMock(id, data) {
  const index = mockLinkageRules.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('联动规则不存在')
  const before = { ...mockLinkageRules[index] }
  // 位置三字段创建后不可改，编辑时剔除
  const { menu, subPage, subModule, ...editable } = data || {}
  // 编辑与列表启用开关共用本接口：启用后的形态与其他已启用规则成环则拒绝
  if (hasCircularDependency({ ...before, ...editable })) throw new Error(CYCLE_MESSAGE)
  mockLinkageRules[index] = { ...mockLinkageRules[index], ...editable, updateTime: now() }
  const cur = mockLinkageRules[index]
  // 只比对本次提交的键（未提交的字段不算改动），两侧都转成可读形状再比
  const touched = Object.fromEntries(Object.keys(editable).map((k) => [k, cur[k]]))
  const shapedAfter = linkageAuditShape({ ...before, ...touched })
  const pick = (o) => {
    const keys = new Set(['name', 'action', 'logic', 'enabled'].filter((k) => k in editable))
    if ('targetPlacementId' in editable) keys.add('targetName')
    if ('conditions' in editable) keys.add('conditionsText')
    return Object.fromEntries([...keys].map((k) => [k, o[k]]))
  }
  recordUpdate('dictLinkageRule', id, cur.name, pick(linkageAuditShape(before)), pick(shapedAfter))
  return cur
}

/** 删除联动规则 */
export function deleteFieldLinkageRuleMock(id) {
  const index = mockLinkageRules.findIndex((r) => r.id === id)
  if (index === -1) throw new Error('联动规则不存在')
  const removed = mockLinkageRules[index]
  mockLinkageRules.splice(index, 1)
  recordAudit({
    entityType: 'dictLinkageRule',
    entityId: id,
    entityName: removed.name,
    action: 'delete',
    summary: `删除联动规则「${removed.name}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: linkageAuditShape(removed)
  })
  return true
}

// ==================== 操作日志基线登记 ====================
// 联动规则是系统预置配置，无创建人字段
registerAuditBaseline('dictLinkageRule', {
  // 基线快照同样走可读形状：只读派生，不改存储
  records: () => mockLinkageRules.map(linkageAuditShape),
  id: (r) => r.id,
  name: (r) => r.name,
  time: (r) => r.createTime,
  fallbackOperator: '超级管理员',
  summary: (r, name) => `新增联动规则「${name}」`
})
