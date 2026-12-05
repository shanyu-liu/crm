/**
 * 写死常量的文案跟随字典（状态、是否类）
 *
 * 各模块的状态常量（STAGE_OPTIONS、stageTagMap 等）被几十处页面直接 import，
 * 颜色、按值判断留在代码里，只有「名称」应以数据字典为准。
 * 这里在登录后拉一次字典，把已登记常量里的 label 原地替换为字典名称：
 * 对象引用不变，所有 import 方无需改动；字典改名后调用 syncDictLabels 即可生效。
 * 只改名称，不增删项：可选范围仍由代码决定（状态机值不能由字典增删）。
 * 常量不是响应式：已渲染的页面在下次进入（重新挂载）时显示新名称。
 * 登记表见 ./dictLabelRegistry（集中登记，各常量文件不必改动）。
 */

import { fetchDictEntry, toDictValue } from './useDictOptions'
import { recordOriginalLabel, forgetOriginalLabel } from './dictLabelOriginal'

/** 选项数组：[{ label, value }] */
type OptionList = { label: string; value: string | number }[]
/** 值 → 带 label 的对象，如 stageTagMap */
type LabelObjectMap = Record<string | number, { label: string }>
/** 值 → 名称，如 convertStatusMap */
type LabelStringMap = Record<string | number, string>

/** 一条常量登记：字典编码 + 常量本体 + 形态 */
type SyncTarget =
  | { enumCode: string; kind: 'options'; target: OptionList }
  | { enumCode: string; kind: 'labelObject'; target: LabelObjectMap }
  | { enumCode: string; kind: 'labelString'; target: LabelStringMap }

const targets: SyncTarget[] = []

/**
 * 登记一个需要跟随字典名称的常量（模块顶层调用）
 * @param enumCode 枚举字典编码
 * @param kind 常量形态
 * @param target 常量本体（会被原地修改）
 */
export function registerDictLabels<K extends SyncTarget['kind']>(
  enumCode: string,
  kind: K,
  target: Extract<SyncTarget, { kind: K }>['target']
) {
  targets.push({ enumCode, kind, target } as SyncTarget)
}

/** 字典项编码 → 名称（按值类型转换后统一转字符串作键） */
async function labelIndexOf(enumCode: string): Promise<Map<string, string>> {
  const entry = await fetchDictEntry(enumCode)
  return new Map(
    entry.items.map((it) => [String(toDictValue(it.itemCode, entry.valueType)), it.itemName])
  )
}

// 每个常量项第一次被改写前的原文（按 常量对象 + 键 记），多次同步也只记最初那次
const originalOf = new WeakMap<object, Map<string, string>>()

/** 记下原文并返回：同一项多次改名时始终取代码里最初的名称 */
function rememberOriginal(owner: object, key: string, current: string): string {
  let byKey = originalOf.get(owner)
  if (!byKey) {
    byKey = new Map()
    originalOf.set(owner, byKey)
  }
  if (!byKey.has(key)) byKey.set(key, current)
  return byKey.get(key) as string
}

/** 改写一项名称并登记「新名称 → 原文」 */
function rename(owner: object, key: string, current: string, name: string | undefined) {
  if (!name) return current
  const original = rememberOriginal(owner, key, current)
  // 上一个名称不是原文时清掉它的旧登记（改回原文、连续改名都不留残留）
  if (current !== original && current !== name) forgetOriginalLabel(current)
  // 登记「新名称 → 原文」，取色时换回原文（见 ./dictLabelOriginal）
  recordOriginalLabel(name, original)
  return name
}

/** 按名称索引改写一个常量；字典里没有的值保留代码原文 */
function applyLabels(t: SyncTarget, index: Map<string, string>) {
  if (t.kind === 'options') {
    for (const o of t.target) o.label = rename(o, 'label', o.label, index.get(String(o.value)))
    return
  }
  for (const key of Object.keys(t.target)) {
    const name = index.get(String(key))
    if (t.kind === 'labelObject') {
      const item = t.target[key]
      item.label = rename(item, 'label', item.label, name)
    } else {
      t.target[key] = rename(t.target, key, t.target[key], name)
    }
  }
}

/**
 * 拉取已登记字典并改写常量名称（登录后、字典项变更后调用）
 * 单个字典失败不影响其余，失败的常量保留代码原文
 */
export async function syncDictLabels() {
  // 登记表动态加载：它 import 各 api 模块（→ http → store → router），
  // 静态引入会让路由守卫与 api 模块成环，在模块初始化期触发 TDZ。
  // 加载失败（如发版后旧页面取不到分包）时静默放弃，常量保留代码原文，不抛未处理的 rejection
  try {
    await import('./dictLabelRegistry')
  } catch {
    return
  }
  const codes = [...new Set(targets.map((t) => t.enumCode))]
  const results = await Promise.allSettled(codes.map((c) => labelIndexOf(c)))
  const indexByCode = new Map<string, Map<string, string>>()
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') indexByCode.set(codes[i], r.value)
  })
  for (const t of targets) {
    const index = indexByCode.get(t.enumCode)
    if (index) applyLabels(t, index)
  }
}
