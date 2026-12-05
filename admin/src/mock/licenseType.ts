// @ts-nocheck
/**
 * 证照类型字典（licenseType）读取工具：证照存字典项编码，名称在读取时按字典派生，
 * 字典改名后旧证照自动显示新名称。只依赖字典项数组，不 import 任何业务模块
 */
import { mockDictItems } from './dict/itemMappingCrud'

/** 证照类型字典编码 */
export const LICENSE_TYPE_DICT = 'licenseType'

/** 证照类型字典项全集（含已停用：停用只是不能再选，旧证照仍要能显示名称） */
function licenseTypeItems() {
  return mockDictItems.filter((it) => it.dictCode === LICENSE_TYPE_DICT)
}

/** 按编码取证照类型字典项，查不到返回 undefined */
export function getLicenseTypeItem(code) {
  if (!code) return undefined
  return licenseTypeItems().find((it) => it.itemCode === code)
}

/** 按 id 取证照类型字典项 */
export function getLicenseTypeItemById(id) {
  return licenseTypeItems().find((it) => it.id === id)
}

/**
 * 从当前字典项往上取到一级大类的链路（[自身, 上级, ...]），防御成环
 * @param item 字典项
 */
export function getLicenseTypeChain(item) {
  const chain = []
  const seen = new Set()
  let cur = item
  while (cur && !seen.has(cur.id)) {
    chain.push(cur)
    seen.add(cur.id)
    cur = cur.parentItemId ? getLicenseTypeItemById(cur.parentItemId) : undefined
  }
  return chain
}

/**
 * 编码 → 「一级/二级」显示名称；字典里查不到（已删除）时原样返回编码，不显示空白
 * @param code 字典项编码
 */
export function getLicenseTypePathName(code) {
  const item = getLicenseTypeItem(code)
  if (!item) return code || ''
  return getLicenseTypeChain(item)
    .reverse()
    .map((it) => it.itemName)
    .join('/')
}

/**
 * 某个类型及其全部下级类型的编码集合（筛选选一级大类时匹配其下全部细类）
 * @param code 字典项编码
 */
export function getLicenseTypeSelfAndDescendantCodes(code) {
  const root = getLicenseTypeItem(code)
  if (!root) return new Set(code ? [code] : [])
  const items = licenseTypeItems()
  const ids = new Set([root.id])
  // 逐层向下收集，直到不再新增（层级不固定，不假设只有两级）
  let grew = true
  while (grew) {
    grew = false
    items.forEach((it) => {
      if (it.parentItemId && ids.has(it.parentItemId) && !ids.has(it.id)) {
        ids.add(it.id)
        grew = true
      }
    })
  }
  return new Set(items.filter((it) => ids.has(it.id)).map((it) => it.itemCode))
}
