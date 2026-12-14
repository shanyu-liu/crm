// @ts-nocheck
/**
 * 数据字典 - 字段位置绑定 Mock 数据
 * 覆盖：位置目录（菜单→子页面→子模块三级级联）+ 字段位置绑定的增删改查
 * 字段（字典分类）可绑定到多个位置，是否必填跟随每个位置各自配置
 */

import { recordAudit, recordUpdate } from './auditLog'
import { registerAuditBaseline } from './auditBaseline'
import { registerEntityFields } from './auditFieldLabels'
// PLACEMENT_CATALOG 抽到零依赖基础层，dictionary.ts 不再 import 本文件，环已消除。
// 防御性保留：mockDictDefinitions 仍只在函数体内（运行时）访问，
// 万一未来又有人往 dictionary.ts 加了对本文件的 import，环重现时函数体内读取不会立即踩 TDZ。
import { PLACEMENT_CATALOG } from './dict/placementCatalog'
import { mockFieldPlacements } from './dict/fieldPlacements'
import { mockDictDefinitions } from './dictionary'
// 删除绑定前查联动引用：dictionaryLinkage 只依赖审计模块，无环
import { mockLinkageRules } from './dictionaryLinkage'
import { dataKeyOf, resolvePlacementDefinition } from './dict/resolveDefinition'
// 按业务字段汇总绑定：fieldGroups 零依赖，数据由本文件注入，无环
import { buildDictFieldGroups } from './dict/fieldGroups'
import { nowDateTime } from '@/utils/dataprocess/format'
import { supportsPlacementField } from '../config/placementFieldSupport'

// 重新导出，保持对既有直接引用 PLACEMENT_CATALOG 的兼容（对外契约不变）
export { PLACEMENT_CATALOG }

// 注册字段位置绑定实体的审计字段中文名（含必填/状态枚举）
registerEntityFields(
  'dictFieldPlacement',
  {
    dictCode: '所属字段',
    menuName: '菜单',
    subPageName: '子页面',
    subModuleName: '子模块',
    orderNum: '显示顺序',
    required: '是否必填',
    status: '状态',
    // 字段编排设计器与列表列设计器可改的属性，中文名取各属性面板的表单 label
    title: '分组标题',
    colSpan: '占列宽度',
    columnLabel: '表头文案',
    columnWidth: '列宽（像素）',
    columnAlign: '对齐方式',
    columnFormat: '格式化',
    visible: '是否显示'
  },
  {
    enumMaps: {
      required: { 0: '非必填', 1: '必填' },
      status: { 0: '停用', 1: '启用' },
      columnAlign: { left: '左对齐', center: '居中', right: '右对齐' },
      columnFormat: { text: '纯文本', tag: '标签', amount: '金额（千分位）', date: '日期' },
      visible: { 0: '隐藏', 1: '显示' }
    }
  }
)

let nextPlacementId = 200

const now = () => nowDateTime()

// ==================== Mock 函数 ====================

/** 获取位置目录树（供级联选择器） */
export function getPlacementCatalogMock() {
  return PLACEMENT_CATALOG
}

/**
 * 获取指定字段的位置绑定列表（按创建时间倒序）
 *
 * ★串位防护：dictCode 单键不足以定位业务字段——206 个编码存在跨字典重名
 * （'name' 承载 11 种含义、'status' 4 种），单键过滤 849 条绑定会串出 88% 的无关数据。
 * 传入 menu/subPage/subModule 可逐级收窄，三者齐全时即四元组精确定位（definitions 侧实测唯一）。
 * 三者均不传时退化为原单键行为，保持既有调用方兼容。
 *
 * 传 definitionId 时按该定义所属的业务字段汇总：取该字段全部定义，按「编码+位置」四元组
 * 精确关联绑定，同时返回未编排的定义（unplaced），供「管理位置」一个入口同时处理绑定与未编排定义。
 * 用定义 id 而非 groupKey 作入参：概览抽屉、编排页只持有单条定义，无法自行推出字段身份键。
 */
export function getFieldPlacementListMock(params = {}) {
  const { dictCode, menu, subPage, subModule, definitionId } = params || {}
  // 传了 definitionId 就走字段汇总口径，非法 id（0、负数、非整数）返回空结构，不退化为单键查询
  if (definitionId != null && definitionId !== '') {
    const id = Number(definitionId)
    return Number.isInteger(id) && id > 0 ? getGroupPlacementList(id) : { list: [], unplaced: [] }
  }
  if (!dictCode) return { list: [] }
  const list = mockFieldPlacements
    .filter(
      (p) =>
        p.dictCode === dictCode &&
        (!menu || p.menu === menu) &&
        (!subPage || p.subPage === subPage) &&
        (!subModule || p.subModule === subModule)
    )
    .sort((a, b) => b.id - a.id)
  return { list }
}

/**
 * 按业务字段汇总位置绑定
 *
 * 取该字段全部定义，按四元组精确关联绑定（与字段表「使用范围」同口径）：
 * - list：已编排的绑定，附带所属定义 id、定义状态与位置类型（表单 / 列表列）
 * - unplaced：没有任何绑定的定义，不在任何页面生效，供「去编排」或删除
 * 定义不存在时返回空结果，不抛错（定义可能刚被删除）。
 */
function getGroupPlacementList(definitionId) {
  const group = buildDictFieldGroups(mockDictDefinitions, mockFieldPlacements, []).find((g) =>
    g.positions.some((p) => p.definitionId === definitionId)
  )
  if (!group) return { list: [], unplaced: [] }
  const placementById = new Map(mockFieldPlacements.map((p) => [p.id, p]))
  const list = []
  const unplaced = []
  for (const pos of group.positions) {
    const placement = pos.placementId === null ? undefined : placementById.get(pos.placementId)
    if (!placement) {
      unplaced.push({ ...pos })
      continue
    }
    list.push({
      ...placement,
      definitionId: pos.definitionId,
      definitionStatus: pos.status,
      nodeKind: pos.nodeKind
    })
  }
  // 与单键查询一致：按创建先后倒序，新绑定排前面
  list.sort((a, b) => b.id - a.id)
  return { list, unplaced }
}

/**
 * 校验同一字段在同一位置（子模块粒度）是否重复，排除自身
 * 字段节点与字段节点比、列表列节点与列表列节点比（列表编排的重复列在服务端同样拦截）
 */
function isDuplicatePlacement(data, excludeId) {
  const kind = data.nodeType || 'field'
  // 容器节点（group/columns/tabs）无字典分类，不做去重，允许同位置放多个容器
  if (kind !== 'field' && kind !== 'column') return false
  return mockFieldPlacements.some(
    (p) =>
      p.id !== excludeId &&
      (p.nodeType || 'field') === kind &&
      p.dictCode === data.dictCode &&
      p.menu === data.menu &&
      p.subPage === data.subPage &&
      p.subModule === data.subModule
  )
}

/** 计算某位置内的下一个排序号（追加到该位置末尾） */
function nextOrderNum(data) {
  const sameLoc = mockFieldPlacements.filter(
    (p) => p.menu === data.menu && p.subPage === data.subPage && p.subModule === data.subModule
  )
  return sameLoc.length ? Math.max(...sameLoc.map((p) => p.orderNum || 0)) + 1 : 1
}

/** 新增字段位置绑定（同一字段下位置不可重复） */
export function addFieldPlacementMock(data) {
  ensurePlacementFieldSupported(data)
  if (isDuplicatePlacement(data, -1)) {
    throw new Error(
      data.nodeType === 'column' ? '该列已存在，请勿重复添加' : '该字段已绑定到此位置，请勿重复配置'
    )
  }
  const item = {
    id: nextPlacementId++,
    dictCode: data.dictCode || '',
    menu: data.menu || '',
    menuName: data.menuName || '',
    subPage: data.subPage || '',
    subPageName: data.subPageName || '',
    subModule: data.subModule || '',
    subModuleName: data.subModuleName || '',
    // 新增绑定默认排到该位置末尾
    orderNum: data.orderNum ?? nextOrderNum(data),
    required: data.required ?? 0,
    status: data.status ?? 1,
    // 二期布局容器：nodeType 区分字段/容器，parentId 挂父容器，colSpan 占列，title 容器标题
    nodeType: data.nodeType || 'field',
    parentId: data.parentId ?? null,
    title: data.title || '',
    colSpan: data.colSpan ?? 24,
    // 三期列表列属性（仅 nodeType=column 有意义）：表头/列宽/对齐/格式化/显隐
    columnLabel: data.columnLabel || '',
    columnWidth: data.columnWidth ?? null,
    columnAlign: data.columnAlign || 'center',
    columnFormat: data.columnFormat || 'text',
    visible: data.visible ?? 1,
    createTime: now(),
    updateTime: now()
  }
  mockFieldPlacements.push(item)
  // 记录新增操作日志
  recordAudit({
    entityType: 'dictFieldPlacement',
    entityId: item.id,
    entityName: `${item.menuName}/${item.subPageName}/${item.subModuleName}`,
    action: 'create',
    summary: `新增字段位置绑定「${item.menuName}/${item.subPageName}/${item.subModuleName}」`,
    // 新建数据快照：日志里可见本次创建了哪些字段值
    data: item
  })
  return item
}

function ensurePlacementFieldSupported(placement) {
  const kind = placement.nodeType || 'field'
  if (
    (kind === 'field' || kind === 'column') &&
    !supportsPlacementField(placement, placement.dictCode)
  ) {
    throw new Error('该位置不支持该字段，无法绑定')
  }
}

/** 更新字段位置绑定 */
export function updateFieldPlacementMock(id, data) {
  const index = mockFieldPlacements.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('位置绑定不存在')
  const next = { ...mockFieldPlacements[index], ...data }
  // 只有改到字段编码/位置时才查重：种子里同列重复登记的老数据不阻断改列宽/显隐等属性编辑
  const keyChanged = ['dictCode', 'menu', 'subPage', 'subModule', 'nodeType'].some(
    (k) => data[k] !== undefined && data[k] !== mockFieldPlacements[index][k]
  )
  if (keyChanged) ensurePlacementFieldSupported(next)
  if (keyChanged && isDuplicatePlacement(next, id)) {
    throw new Error(
      next.nodeType === 'column' ? '该列已存在，请勿重复添加' : '该字段已绑定到此位置，请勿重复配置'
    )
  }
  // 变更前快照，用于计算字段级差异
  const before = { ...mockFieldPlacements[index] }
  mockFieldPlacements[index] = { ...mockFieldPlacements[index], ...data, updateTime: now() }
  const cur = mockFieldPlacements[index]
  // 记录编辑操作日志（自动计算字段差异，无变化则不记录）
  recordUpdate(
    'dictFieldPlacement',
    id,
    `${cur.menuName}/${cur.subPageName}/${cur.subModuleName}`,
    before,
    data
  )
  return mockFieldPlacements[index]
}

/** 切换字段位置绑定状态（启用/停用） */
export function updateFieldPlacementStatusMock(id, status) {
  const index = mockFieldPlacements.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('位置绑定不存在')
  const beforeStatus = mockFieldPlacements[index].status
  mockFieldPlacements[index].status = status
  mockFieldPlacements[index].updateTime = now()
  const cur = mockFieldPlacements[index]
  // 记录状态变更操作日志（带状态前后值）
  recordAudit({
    entityType: 'dictFieldPlacement',
    entityId: id,
    entityName: `${cur.menuName}/${cur.subPageName}/${cur.subModuleName}`,
    action: 'status',
    summary: `${status === 1 ? '启用' : '停用'}字段位置绑定「${cur.menuName}/${cur.subPageName}/${cur.subModuleName}」`,
    before: { status: beforeStatus },
    after: { status }
  })
  return true
}

/**
 * 删除字段位置绑定（字典页删除位置绑定、编排画布移除字段共用此接口）
 * 被联动规则用作目标字段或条件字段时拒绝：删了规则仍指向已不存在的字段
 */
export function deleteFieldPlacementMock(id) {
  const index = mockFieldPlacements.findIndex((p) => p.id === id)
  if (index === -1) throw new Error('位置绑定不存在')
  const linked = mockLinkageRules.filter(
    (r) =>
      Number(r.targetPlacementId) === Number(id) ||
      (r.conditions || []).some((c) => Number(c.sourcePlacementId) === Number(id))
  )
  if (linked.length) {
    throw new Error(`该字段被 ${linked.length} 条联动规则引用，请先修改或删除相关联动规则`)
  }
  const removed = mockFieldPlacements[index]
  mockFieldPlacements.splice(index, 1)
  // 记录删除操作日志
  recordAudit({
    entityType: 'dictFieldPlacement',
    entityId: id,
    entityName: `${removed.menuName}/${removed.subPageName}/${removed.subModuleName}`,
    action: 'delete',
    summary: `删除字段位置绑定「${removed.menuName}/${removed.subPageName}/${removed.subModuleName}」`,
    // 删除前数据留档：日志里可见被删掉的是什么数据
    data: removed
  })
  return true
}

// ==================== 页面字段编排（按位置反查字段） ====================

/**
 * 按位置（菜单+子页面+子模块）反查绑定到该位置的字段列表
 * 关联字典分类补齐字段名称/类型/文件格式，按 orderNum 升序返回
 */
export function getFieldsByPlacementMock(params = {}) {
  const { menu, subPage, subModule } = params || {}
  if (!menu || !subPage || !subModule) return { list: [] }
  const list = mockFieldPlacements
    .filter((p) => p.menu === menu && p.subPage === subPage && p.subModule === subModule)
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    .map((p) => {
      // 关联字典分类，补齐字段名称、字段类型、文件格式（分类可能已删除）
      // 同一 dictCode 可能被多个位置复用（如 name/customerId 跨客户/线索/商机），
      // 优先按「dictCode + 完整位置」精确匹配到本位置自己的定义；
      // 匹配不到时降级为仅按 dictCode（兼容未带位置信息的历史定义），保证零回归
      const def = resolvePlacementDefinition(p, mockDictDefinitions)
      return {
        ...p,
        // 记录里的属性名：页面按它读写 row / model / entity，编码只用于识别字段与加载字典项
        dataKey: dataKeyOf(def, p),
        // 暴露命中的定义 id：属性面板编辑定义层属性（字段标题/提示语/校验）时按它定位。
        // 不暴露的话调用方只能拿 dictCode 反查，而 dictCode 不唯一，会改到别模块的同名定义
        defId: def?.id ?? null,
        dictName: def?.dictName || p.dictCode,
        fieldType: def?.fieldType || 'text',
        fileFormats: def?.fileFormats || [],
        // 下拉是否可搜索，供画布预览标注（仅 select 有意义）
        searchable: def?.searchable ?? 0,
        // 提示语与默认值，供设计器画布预览与属性面板回填
        placeholder: def?.placeholder || '',
        defaultValue: def?.defaultValue ?? null,
        // 校验规则挂在字典分类上，供属性面板校验 Tab 回填
        validation: def?.validation ?? null,
        // 布局容器字段：容器节点无字典分类，字段节点带 nodeType=field
        nodeType: p.nodeType || 'field',
        parentId: p.parentId ?? null,
        title: p.title || '',
        colSpan: p.colSpan ?? 24,
        // 字典分类整体停用时，字段在业务表单中也不生效，供视图弱化展示
        dictStatus: def?.status ?? 1,
        // 引用的枚举字典：表单引擎按它取选项，值存编码
        enumCode: def?.enumCode || undefined
      }
    })
  return { list }
}

/**
 * 批量保存某位置内字段的显示顺序
 * @param orders [{ id, orderNum }]，按拖拽后的先后顺序传入
 */
export function sortFieldPlacementsMock(orders = []) {
  if (!Array.isArray(orders) || !orders.length) return true
  // 调整前按位置取一份顺序快照，日志里记「调整前 → 调整后」的字段先后
  const head = mockFieldPlacements.find((p) => p.id === orders[0]?.id)
  const beforeOrder = head ? placementOrderText(head) : ''
  orders.forEach(({ id, orderNum }) => {
    const target = mockFieldPlacements.find((p) => p.id === id)
    if (target) {
      target.orderNum = orderNum
      target.updateTime = now()
    }
  })
  // 记录一条排序操作日志（以首条所属位置为实体名，避免逐条刷屏）
  const first = mockFieldPlacements.find((p) => p.id === orders[0]?.id)
  if (first) {
    recordAudit({
      entityType: 'dictFieldPlacement',
      entityId: first.id,
      entityName: `${first.menuName}/${first.subPageName}/${first.subModuleName}`,
      action: 'update',
      summary: `调整「${first.menuName}/${first.subPageName}/${first.subModuleName}」字段显示顺序`,
      // 显式给 changes：顺序是整个位置的属性，逐条 orderNum 差异看不出先后关系
      changes: [
        {
          field: 'orderNum',
          label: '显示顺序',
          before: beforeOrder || '空',
          after: placementOrderText(first) || '空'
        }
      ]
    })
  }
  return true
}

/** 某条绑定所在位置内全部节点按 orderNum 排好后的名称串，供排序日志对比前后 */
function placementOrderText(ref) {
  return mockFieldPlacements
    .filter(
      (p) => p.menu === ref.menu && p.subPage === ref.subPage && p.subModule === ref.subModule
    )
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0) || a.id - b.id)
    .map((p) => placementDisplayName(p))
    .join('、')
}

/** 绑定节点的可读名称：列表列取表头、容器取标题、字段取字典名称，都没有退回字段编码 */
function placementDisplayName(p) {
  if (p.columnLabel) return p.columnLabel
  if (p.title) return p.title
  const def = resolvePlacementDefinition(p, mockDictDefinitions)
  return def?.dictName || p.dictCode || `节点${p.id}`
}

// ==================== 操作日志基线登记 ====================
// entityName 拼「菜单/子页面/子模块」三段位置名（与本文件各埋点一致）；
// 字段编排是系统预置配置，无创建人字段
registerAuditBaseline('dictFieldPlacement', {
  records: () => mockFieldPlacements,
  id: (p) => p.id,
  name: (p) => `${p.menuName}/${p.subPageName}/${p.subModuleName}`,
  time: (p) => p.createTime,
  fallbackOperator: '超级管理员',
  summary: (p, name) => `新增字段位置绑定「${name}」`
})
