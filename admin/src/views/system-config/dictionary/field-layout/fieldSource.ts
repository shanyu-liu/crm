import type { DictDefinition } from '@/api/dictionary'
import { excludedCodesFor, poolSourcesFor, toPlacementKey } from '@/config/fieldPool'

export type SourceField = Pick<DictDefinition, 'dictCode' | 'dictName' | 'fieldType'> & {
  /** 池外字段：不在当前位置字段池 / 同菜单范围内，仅搜索时露出，拖入后可能无数据 */
  outOfPool?: boolean
  /** 池外字段同码其它定义的名称，仅用于搜索匹配 */
  aliases?: string[]
}

/**
 * 字段池排除名单混有编码与记录属性名（aliases 的键是属性名），两种口径都认；
 * 一码一名拆分后编码带实体前缀，属性名由定义的 dataKey 承载，只比编码会漏排除
 */
function isExcluded(excluded: Set<string>, field: DictDefinition): boolean {
  return excluded.has(field.dictCode) || (!!field.dataKey && excluded.has(field.dataKey))
}

/** 同一编码优先使用当前位置定义，已配置列使用画布上的实际列名。 */
export function getReferableFields(
  definitions: DictDefinition[],
  menu: string,
  subPage: string,
  subModule: string,
  supportedCodes?: readonly string[],
  boundFields: readonly SourceField[] = []
): SourceField[] {
  const key = toPlacementKey(menu, subPage, subModule)
  const sources = poolSourcesFor(key)
  const allowedSources = new Set([key, ...sources])
  const excluded = excludedCodesFor(key)
  const fields = new Map<string, DictDefinition>()
  const score = (field: DictDefinition) => {
    if (field.subPage !== subPage) return 0
    return field.subModule === subModule ? 2 : 1
  }
  for (const field of definitions) {
    if (field.status !== 1) continue
    if (sources.length) {
      const source = toPlacementKey(field.menu, field.subPage, field.subModule)
      if (!allowedSources.has(source) || isExcluded(excluded, field)) continue
    } else if (field.menu !== menu) {
      continue
    }
    if (supportedCodes && (score(field) !== 2 || !supportedCodes.includes(field.dictCode))) continue
    const existing = fields.get(field.dictCode)
    if (!existing || score(field) > score(existing)) fields.set(field.dictCode, field)
  }
  const available = new Map<string, SourceField>(fields)
  for (const field of boundFields) {
    if (field.dictCode) available.set(field.dictCode, field)
  }
  return [...available.values()]
}

/**
 * 池外字段：全部启用定义中、不在 referable 里的字段，按编码去重并标记 outOfPool。
 * 仅供字段库搜索时扩大范围；以下情况不放开：
 * - 固定字段位置（supportedCodes 有值）：页面只渲染清单内字段，池外字段拖进去也不会显示
 * - 字段池显式排除的编码（如列表用 customerName 代替 customerId）
 */
export function getOutOfPoolFields(
  definitions: DictDefinition[],
  menu: string,
  subPage: string,
  subModule: string,
  referable: readonly SourceField[],
  supportedCodes?: readonly string[]
): SourceField[] {
  if (supportedCodes) return []
  const excluded = excludedCodesFor(toPlacementKey(menu, subPage, subModule))
  const taken = new Set(referable.map((f) => f.dictCode))
  // 同一编码会被多个模块复用，先按编码收齐所有启用定义，再挑代表定义
  const groups = new Map<string, DictDefinition[]>()
  for (const field of definitions) {
    if (field.status !== 1 || !field.dictCode) continue
    if (taken.has(field.dictCode) || isExcluded(excluded, field)) continue
    const list = groups.get(field.dictCode)
    if (list) list.push(field)
    else groups.set(field.dictCode, [field])
  }
  const placementOf = (f: DictDefinition) => toPlacementKey(f.menu, f.subPage, f.subModule)
  // 代表定义取确定值，不受接口返回顺序影响：同菜单优先，其次按位置键字典序
  const pickMain = (list: DictDefinition[]) =>
    [...list].sort((a, b) => {
      const sameMenu = Number(b.menu === menu) - Number(a.menu === menu)
      return sameMenu || placementOf(a).localeCompare(placementOf(b))
    })[0]
  return [...groups.values()].map((list) => {
    const main = pickMain(list)
    // 其它同码定义的名称作为别名，搜索时一起匹配，避免按另一模块的叫法搜不到
    const aliases = [...new Set(list.map((f) => f.dictName))].filter(
      (name) => name && name !== main.dictName
    )
    return {
      dictCode: main.dictCode,
      dictName: main.dictName,
      fieldType: main.fieldType,
      outOfPool: true,
      ...(aliases.length ? { aliases } : {})
    }
  })
}
