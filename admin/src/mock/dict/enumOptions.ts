// @ts-nocheck
/**
 * 枚举映射可选字典（GET /admin/sys/dict/enum/options）
 * 两类来源：枚举字典（按 enumCode 挂项），以及未配置枚举字典、按自身 dictCode 挂项的字段（如证照类型）。
 * 不依赖其他模块：字段定义与字典项由 mock/index.ts 传入，避免与 dictionary.ts 互相引用
 */
import { mockEnumDicts } from './enumDicts'

/** 某字典键下的启用字典项数 */
function enabledItemCount(items, dictKey) {
  return items.filter((it) => it.dictCode === dictKey && Number(it.status) === 1).length
}

/** 未配置枚举字典、按自身 dictCode 挂项的字段字典（同一 dictCode 只取一条） */
function fieldDictOptions(definitions, items, enumKeys) {
  const seen = new Set()
  const result = []
  definitions.forEach((def) => {
    const key = def.dictCode
    if (!key || def.enumCode || enumKeys.has(key) || seen.has(key)) return
    // 没有挂任何字典项的字段（文本、日期等）不参与映射
    if (!items.some((it) => it.dictCode === key)) return
    seen.add(key)
    result.push({
      dictCode: key,
      dictName: def.dictName,
      module: def.menuName || '',
      itemCount: enabledItemCount(items, key),
      status: Number(def.status) === 1 ? 1 : 0
    })
  })
  return result
}

/**
 * 获取枚举映射可选的字典
 * @param definitions 字段定义列表
 * @param items 字典项列表
 * @param params.all 传 1 时连同已停用、无启用项的字典一起返回（编辑旧映射回显名称用）
 */
export function getDictEnumOptionsMock(definitions, items, params = {}) {
  const enumKeys = new Set(mockEnumDicts.map((d) => d.enumCode))
  const enumOptions = mockEnumDicts.map((d) => ({
    dictCode: d.enumCode,
    dictName: d.enumName,
    module: d.module,
    itemCount: enabledItemCount(items, d.enumCode),
    status: Number(d.status) === 1 ? 1 : 0
  }))
  const all = [...enumOptions, ...fieldDictOptions(definitions, items, enumKeys)]
  if (Number(params?.all) === 1) return all
  // 默认只返回可选的：字典启用且至少有一个启用项
  return all.filter((o) => o.status === 1 && o.itemCount > 0)
}
