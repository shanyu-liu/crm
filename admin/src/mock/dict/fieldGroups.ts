// @ts-nocheck
/**
 * 字段聚合 Mock（数据字典页列表主体）
 *
 * 把「一个字段 @ 一个位置」的字典定义按编码+名称聚合，让同一字段跨页面、跨模块的多处位置收敛为一行。
 *
 * 零依赖设计：本文件不 import dictionary.ts / dictionaryPlacement.ts，
 * 所需数据（定义数组、绑定数组、字典项数组）一律由调用方在 mock/index.ts 注入，
 * 避免与 dictionary.ts 形成循环依赖（该模块历史上已因循环依赖踩过 TDZ）。
 */

import { PLACEMENT_CATALOG } from './placementCatalog'
import { primaryDefinitionFor } from './fieldIdentity'

// ==================== 位置目录派生 ====================

/**
 * 列表列位置的子模块编码集合。
 * 位置目录中 nodeKind='list' 的节点为列表列位置——该位置上字段类型不参与渲染
 * （渲染由绑定的 columnFormat 决定），与表单位置语义不同，须在位置矩阵中区分标注。
 */
const LIST_SUB_MODULES = (() => {
  const set = new Set()
  const walk = (nodes) => {
    for (const n of nodes || []) {
      if (n.nodeKind === 'list') set.add(n.value)
      if (n.children) walk(n.children)
    }
  }
  walk(PLACEMENT_CATALOG)
  return set
})()

/** 判定某定义落在表单位置还是列表列位置 */
export function resolveNodeKind(subModule) {
  return LIST_SUB_MODULES.has(subModule) ? 'list' : 'form'
}

/** 已登记的业务字段允许跨位置、跨编码复用，其余字段在各自业务页面内聚合。 */
export function groupKeyOf(d) {
  const primaryId = primaryDefinitionFor(d.id)
  return primaryId === undefined
    ? JSON.stringify([d.menu, d.subPage, d.dictCode, d.dictName])
    : `definition:${primaryId}`
}

/** 四元组关联键：definitions 与 placements 的精确关联依据（定义侧实测唯一） */
export function quadKeyOf(d) {
  // 缺省层级统一按空串拼接，避免 null 与 undefined 拼出不同的键而关联不上
  return `${d.dictCode ?? ''}|${d.menu ?? ''}|${d.subPage ?? ''}|${d.subModule ?? ''}`
}

// ==================== 聚合主逻辑 ====================

/**
 * 聚合前的四组查找索引，先一次性建好再走主循环，避免在循环内反复全表扫描
 * @returns placementByQuad 绑定按四元组索引 / meaningsByCode 同编码的全部含义 /
 *          itemCountByCode 启用字典项数
 */
function buildLookupIndexes(defs, placements, items) {
  // 位置属性（必填/顺序/列宽）取自绑定，不存在则为未编排状态
  const placementByQuad = new Map()
  for (const p of placements) {
    // 容器节点（分组标题等）无字典编码，不参与字段关联
    if (p.nodeType && p.nodeType !== 'field' && p.nodeType !== 'column') continue
    placementByQuad.set(quadKeyOf(p), p)
  }

  // meaningsByCode 用于撞码提示（同一编码承载多个不同字段）
  const meaningsByCode = new Map()
  for (const d of defs) {
    if (!meaningsByCode.has(d.dictCode)) meaningsByCode.set(d.dictCode, new Set())
    meaningsByCode.get(d.dictCode).add(d.dictName)
  }

  // 启用字典项数按编码汇总（选项型字段的选项数）
  const itemCountByCode = new Map()
  for (const it of items) {
    if (it.status !== 1) continue
    itemCountByCode.set(it.dictCode, (itemCountByCode.get(it.dictCode) || 0) + 1)
  }

  return { placementByQuad, meaningsByCode, itemCountByCode }
}

/**
 * 按业务字段聚合字典定义
 * @param defs 字典定义数组（mockDictDefinitions）
 * @param placements 位置绑定数组（mockFieldPlacements）
 * @param items 字典项数组（mockDictItems），用于统计启用选项数
 */
export function buildDictFieldGroups(defs, placements, items) {
  const { placementByQuad, meaningsByCode, itemCountByCode } = buildLookupIndexes(
    defs,
    placements,
    items
  )

  const groups = new Map()
  const definitionsById = new Map(defs.map((d) => [d.id, d]))
  for (const d of defs) {
    const key = groupKeyOf(d)
    if (!groups.has(key)) {
      const primary = definitionsById.get(primaryDefinitionFor(d.id)) || d
      groups.set(key, {
        groupKey: key,
        dictCode: primary.dictCode,
        dictName: primary.dictName,
        menu: primary.menu,
        menuName: primary.menuName,
        fieldType: primary.fieldType,
        primaryId: primary.id,
        positions: [],
        // 字典项按「字典键」挂载：配了枚举字典取 enumCode，否则取字段自身 dictCode
        itemCount: itemCountByCode.get(primary.enumCode || primary.dictCode) || 0,
        optionSource: primary.optionSource,
        enabledCount: 0,
        fileFormats: primary.fileFormats,
        searchable: primary.searchable,
        placeholder: primary.placeholder,
        createTime: primary.createTime,
        updateTime: primary.updateTime
      })
    }
    const g = groups.get(key)
    const bind = placementByQuad.get(quadKeyOf(d))
    g.positions.push({
      definitionId: d.id,
      dictCode: d.dictCode,
      dictName: d.dictName,
      fieldType: d.fieldType,
      menu: d.menu,
      menuName: d.menuName,
      subPage: d.subPage,
      subPageName: d.subPageName,
      subModule: d.subModule,
      subModuleName: d.subModuleName,
      nodeKind: resolveNodeKind(d.subModule),
      // 必填是位置层属性：优先取绑定值，未绑定回落到定义自身声明
      required: bind ? (bind.required ?? 0) : (d.required ?? 0),
      status: d.status ?? 1,
      placementId: bind ? bind.id : null,
      orderNum: bind ? (bind.orderNum ?? null) : null,
      colSpan: bind ? (bind.colSpan ?? null) : null,
      columnWidth: bind ? (bind.columnWidth ?? bind.columnMinWidth ?? null) : null
    })
    if ((d.status ?? 1) === 1) g.enabledCount++
    // 组内取最新更新时间，便于按更新时间排序时反映最近改动
    if (d.updateTime > g.updateTime) g.updateTime = d.updateTime
  }

  // 位置矩阵内排序：表单位置在前，再按绑定顺序号，未绑定的排末尾
  for (const g of groups.values()) {
    // 先排序再派生模块口径：基准模块回落到首个已绑定位置时，结果不随定义录入顺序漂移
    g.positions.sort((a, b) => {
      if (a.nodeKind !== b.nodeKind) return a.nodeKind === 'form' ? -1 : 1
      const ao = a.orderNum ?? Number.MAX_SAFE_INTEGER
      const bo = b.orderNum ?? Number.MAX_SAFE_INTEGER
      return ao - bo || a.definitionId - b.definitionId
    })
    // 使用范围按位置绑定数计：没有编排的定义不在任何页面生效，不计入
    const placed = g.positions.filter((p) => p.placementId !== null)
    g.placementCount = placed.length
    // 模块口径与使用范围一致，只看已绑定位置；尚未编排的字段回落到主定义所属模块，避免整列显示「-」
    const menus = new Map(
      placed.length ? placed.map((p) => [p.menu, p.menuName]) : [[g.menu, g.menuName]]
    )
    g.menuNames = [...menus.values()]
    // 跨模块须真正落在两个以上模块；主定义未编排时以首个已绑定模块为基准，避免单模块也提示「还出现在」
    const baseMenu = menus.has(g.menu) ? g.menu : [...menus.keys()][0]
    g.crossMenus = [...menus].filter(([menu]) => menu !== baseMenu).map(([, name]) => name)
    const ownNames = new Set(
      g.positions.filter((p) => p.dictCode === g.dictCode).map((p) => p.dictName)
    )
    g.codeAliases = [...meaningsByCode.get(g.dictCode)].filter((name) => !ownNames.has(name))
  }

  return [...groups.values()]
}

/**
 * 无编排记录判定：该字段全部位置都没有绑定编排（placementId 为 null）。
 * 列表筛选与位置树导航计数共用，避免两处各写一份判定而漂移。
 */
function isUnplacedGroup(g) {
  return g.positions.every((p) => p.placementId === null)
}

// ==================== 列表查询 ====================

/**
 * 获取聚合后的字段列表（分页 + 筛选 + 统计摘要）
 *
 * 位置相关筛选（menu/subPage/subModule）的语义是「该字段在此位置有出现」，
 * 命中后仍返回该字段的完整位置矩阵——否则展开行会缺位，看不出真实分布。
 */
export function getDictFieldGroupListMock(defs, placements, items, params = {}) {
  const {
    dictName,
    dictCode,
    dictCodeExact,
    dictNameExact,
    groupKey,
    onlyUnplaced,
    menu,
    subPage,
    subModule,
    fieldType,
    required,
    status,
    onlyMultiPosition,
    onlyCrossMenu,
    page = 1,
    pageSize = 20
  } = params || {}

  let list = buildDictFieldGroups(defs, placements, items)

  if (groupKey) list = list.filter((g) => g.groupKey === groupKey)
  if (dictName) list = list.filter((g) => g.positions.some((p) => p.dictName.includes(dictName)))
  if (dictCode) list = list.filter((g) => g.positions.some((p) => p.dictCode.includes(dictCode)))
  if (dictCodeExact || dictNameExact) {
    list = list.filter((g) =>
      g.positions.some(
        (p) =>
          (!dictCodeExact || p.dictCode === dictCodeExact) &&
          (!dictNameExact || p.dictName === dictNameExact)
      )
    )
  }
  if (Number(onlyUnplaced) === 1) list = list.filter(isUnplacedGroup)
  // 所有位置条件须由同一条位置满足，返回时保留完整位置列表。
  // 位置筛选按定义命中（含未编排的定义），与位置树计数同口径；所属模块列按已绑定位置统计，两者有意不同：
  // 改成只看绑定会让仅有未编排定义的位置在树上消失，字段就没有入口去编排
  list = list.filter((g) =>
    g.positions.some(
      (p) =>
        (!menu || p.menu === menu) &&
        (!subPage || p.subPage === subPage) &&
        (!subModule || p.subModule === subModule) &&
        (!fieldType || p.fieldType === fieldType) &&
        // 必填只对表单录入位置有意义：列表列位置（出现位置显示「-」）不参与必填/选填筛选
        (required === undefined ||
          required === '' ||
          (p.nodeKind === 'form' && Number(p.required) === Number(required))) &&
        (status === undefined || status === '' || Number(p.status) === Number(status))
    )
  )
  if (Number(onlyMultiPosition) === 1) list = list.filter((g) => g.placementCount > 1)
  if (Number(onlyCrossMenu) === 1) list = list.filter((g) => g.crossMenus.length > 0)

  // 摘要按筛选后结果统计，与用户所见一致
  // 不含未编排数：那是左侧导航入口的计数，须与树上各节点同为全局口径，由位置树接口给出
  const summary = {
    fieldCount: list.length,
    positionCount: list.reduce((s, g) => s + g.placementCount, 0),
    multiPositionCount: list.filter((g) => g.placementCount > 1).length,
    crossMenuCount: list.filter((g) => g.crossMenus.length > 0).length
  }

  // 稳定排序：同菜单聚在一起，菜单内按字段名，避免分页时行序抖动
  list.sort(
    (a, b) =>
      a.menu.localeCompare(b.menu) ||
      a.dictName.localeCompare(b.dictName) ||
      a.primaryId - b.primaryId
  )

  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + Number(pageSize)),
    summary,
    pagination: { page: Number(page), pageSize: Number(pageSize), total: list.length }
  }
}

// ==================== 位置树 ====================

/**
 * 构建左侧位置导航树：位置目录叠加字段计数
 * 只保留有字段落位的节点——空节点纯占位，会把真正有内容的模块挤出视野
 *
 * 同时给出全局未编排字段数：「未配置位置」入口与树上各节点并列展示，
 * 计数必须同为全局口径，故与树同源返回，不借列表摘要（后者随筛选浮动）。
 *
 * @param defs 字典定义数组
 * @param placements 位置绑定数组，仅用于判定字段是否已被摆进页面布局
 */
export function getDictLocationTreeMock(defs, placements) {
  // 各层级的字段计数：菜单 / 菜单+子页面 / 菜单+子页面+子模块
  const menuCount = new Map()
  const pageCount = new Map()
  const modCount = new Map()
  // 聚合后计数：同一字段在同位置只算一次（与列表行数口径一致）
  const seen = new Set()
  for (const d of defs) {
    const gk = groupKeyOf(d)
    const mk = `${d.menu}`
    const pk = `${d.menu}|${d.subPage}`
    const sk = `${d.menu}|${d.subPage}|${d.subModule}`
    if (!seen.has(`${gk}@${mk}`)) {
      seen.add(`${gk}@${mk}`)
      menuCount.set(mk, (menuCount.get(mk) || 0) + 1)
    }
    if (!seen.has(`${gk}@${pk}`)) {
      seen.add(`${gk}@${pk}`)
      pageCount.set(pk, (pageCount.get(pk) || 0) + 1)
    }
    if (!seen.has(`${gk}@${sk}`)) {
      seen.add(`${gk}@${sk}`)
      modCount.set(sk, (modCount.get(sk) || 0) + 1)
    }
  }

  const tree = []
  for (const menuNode of PLACEMENT_CATALOG) {
    const mCount = menuCount.get(menuNode.value) || 0
    if (!mCount) continue
    const pages = []
    for (const pageNode of menuNode.children || []) {
      const pKey = `${menuNode.value}|${pageNode.value}`
      const pCount = pageCount.get(pKey) || 0
      if (!pCount) continue
      const mods = []
      for (const modNode of pageNode.children || []) {
        const sKey = `${pKey}|${modNode.value}`
        const sCount = modCount.get(sKey) || 0
        if (!sCount) continue
        mods.push({
          value: modNode.value,
          label: modNode.label,
          count: sCount,
          level: 3,
          nodeKind: modNode.nodeKind === 'list' ? 'list' : 'form'
        })
      }
      pages.push({
        value: pageNode.value,
        label: pageNode.label,
        count: pCount,
        level: 2,
        children: mods
      })
    }
    tree.push({
      value: menuNode.value,
      label: menuNode.label,
      count: mCount,
      level: 1,
      children: pages
    })
  }

  // 字典项传空数组：此处只需位置绑定情况，选项数与本计数无关
  const unplacedCount = buildDictFieldGroups(defs, placements, []).filter(isUnplacedGroup).length
  return { tree, unplacedCount }
}

// ==================== 字段维度树 ====================

/**
 * 左侧字段导航与字段表共用聚合口径
 * @param defs 字典定义数组
 * @param placements 位置绑定数组，位置数按绑定计（与字段表「使用范围」同口径）
 */
export function getDictFieldTreeMock(defs, placements) {
  const list = buildDictFieldGroups(defs, placements, []).map((g) => ({
    groupKey: g.groupKey,
    dictCode: g.dictCode,
    dictName: g.dictName,
    fieldType: g.fieldType,
    positionCount: g.placementCount,
    menuCount: g.menuNames.length,
    menuNames: g.menuNames,
    scope: g.positions.find((p) => p.definitionId === g.primaryId)?.subPageName || g.menuName,
    codes: [...new Set(g.positions.map((p) => p.dictCode))],
    names: [...new Set(g.positions.map((p) => p.dictName))]
  }))
  // 位置多的排前面：跨页面复用度高的字段更需要关注一致性
  list.sort((a, b) => b.positionCount - a.positionCount || a.dictName.localeCompare(b.dictName))
  return list
}
