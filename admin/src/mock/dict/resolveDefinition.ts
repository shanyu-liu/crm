// @ts-nocheck
/**
 * 编排位置 → 字典定义的统一解析（原先在 5 个文件里各抄一份）。
 * 零依赖：定义数组由调用方传入，避免与 dictionary.ts 互相 import 成环。
 *
 * 口径：先按「编码 + 完整位置」精确匹配本位置自己的定义；
 * 匹配不到时降级取首个同编码定义（兼容尚未补齐本位置定义的历史编排）。
 * 降级会借到别的模块的定义，字典唯一性改造完成后应不再发生，由字典唯一性单测兜底。
 */
export function resolvePlacementDefinition(p, defs) {
  if (!p?.dictCode) return undefined
  return (
    defs.find(
      (d) =>
        d.dictCode === p.dictCode &&
        d.menu === p.menu &&
        d.subPage === p.subPage &&
        d.subModule === p.subModule
    ) || defs.find((d) => d.dictCode === p.dictCode)
  )
}

/**
 * 字段在业务记录里的属性名（数据键）。
 * 字典编码要求全局唯一、带实体前缀，而记录属性沿用接口字段名（如 createTime），两者由 dataKey 解耦；
 * 定义未填 dataKey 时与编码相同（存量字段零变化）。
 * 只认本位置自己的定义：降级借来的别位置定义上的 dataKey 不采用（否则同编码不同语义的列会改读错的属性），
 * 降级命中一律退回编码。
 * 入参 def 须为 resolvePlacementDefinition(p, defs) 的返回值（可为 undefined），
 * 不要传别处自行 find 到的定义，否则「是否精确命中」的判定失去意义。
 * @param def 本位置解析出的字段定义
 * @param p 编排记录
 * @returns 数据键；编排无编码时返回空串
 */
export function dataKeyOf(def, p) {
  // 编码也比对，把「def 须来自 resolvePlacementDefinition」的约定落到代码；缺位置的定义不算精确命中
  const exact =
    !!def &&
    !!def.menu &&
    def.dictCode === p?.dictCode &&
    def.menu === p?.menu &&
    def.subPage === p?.subPage &&
    def.subModule === p?.subModule
  return (exact && def.dataKey) || p?.dictCode || ''
}
