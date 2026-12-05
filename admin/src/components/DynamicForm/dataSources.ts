/**
 * 动态表单集中数据源提供器
 * 把全系统共享的数据源（部门树、客户经理、地区、字典项等）集中提供，
 * 各真实业务页面通过 buildFieldContext 一次性拿到「配置字段所需的选项/树数据」，
 * 避免每个页面各自重复拉取，也让画布/运行时用同一套数据源口径。
 */

import type { PlacementFieldItem, DictItem } from '@/api/dictionary'
import { getDictItemList } from '@/api/dictionary'
import {
  fetchDictEntry,
  enabledOptionsOf,
  invalidateDictOptions,
  toDictValue
} from '@/composables/useDictOptions'
import { getCustomerDeptTree } from '@/api/customer'
import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
import type { FieldControlContext, TreeOption, FieldOption } from './DynamicFieldControl.vue'
import { fieldKey } from './fieldKey'

// —— 进程级缓存：跨页面复用，避免重复请求 ——
let deptTreeCache: TreeOption[] | null = null
// 扁平选项的字典项缓存统一由 useDictOptions 的模块级缓存承担，本文件不再单独缓存
// dictCode → 字典项层级树（cascader 用，按 parentItemId 建树）
const dictTreeCache = new Map<string, TreeOption[]>()

/** 扁平选项类字段：维护字典项作为「一维选项」（级联单列层级树，另走 loadDictTree） */
const OPTION_TYPES = ['select', 'multiSelect', 'radio', 'checkbox']
/** 使用字典项层级树作为数据源的字段类型（按 parentItemId 建多级树） */
const DICT_TREE_TYPES = ['cascader']
/** 使用部门树作为数据源的字段类型 */
const DEPT_TREE_TYPES = ['member', 'department']

/** 拉取部门树（带缓存），供成员/部门字段作树形数据源 */
async function loadDeptTree(): Promise<TreeOption[]> {
  if (deptTreeCache) return deptTreeCache
  try {
    const { data } = await getCustomerDeptTree()
    const tree = (data as TreeOption[]) || []
    if (tree.length) deptTreeCache = tree
    return tree
  } catch {
    return []
  }
}

/**
 * 字段取选项的字典键：配置了枚举字典按 enumCode，否则按自身 dictCode
 * @param f 位置字段配置
 */
export function dictKeyOf(f: Pick<PlacementFieldItem, 'dictCode' | 'enumCode'>): string {
  return f.enumCode || f.dictCode || ''
}

/**
 * 拉取某字典键的启用项选项，供选项类字段作候选项
 * 枚举字典：value 为编码（按值类型转换），label 为名称；
 * 未配置枚举字典的字段字典（如证照类型）：业务一直存名称，value 仍取名称，避免历史数据失配
 * @param dictKey 字典键
 * @param byCode 是否按编码取值（字段配置了 enumCode 时为 true）
 */
async function loadDictItems(
  dictKey: string,
  byCode: boolean
): Promise<{ enabled: FieldOption[]; disabled: { label: string; value: unknown }[] }> {
  try {
    const entry = await fetchDictEntry(dictKey)
    // 名称取值的字段（未配置枚举字典）：value 也取名称，与业务存量口径一致
    const shape = (o: { label: string; value: unknown }) =>
      byCode ? o : { label: o.label, value: o.label }
    const disabled = entry.items
      .filter((it) => it.status !== 1)
      .map((it) => shape({ label: it.itemName, value: toDictValue(it.itemCode, entry.valueType) }))
    return { enabled: enabledOptionsOf(entry).map(shape), disabled }
  } catch {
    // 失败不缓存（由 fetchDictEntry 保证）：一次网络异常不应让该字段一直没有选项
    return { enabled: [], disabled: [] }
  }
}

/**
 * 按 parentItemId 把扁平字典项构建成级联树（纯函数，供级联控件消费）
 * 节点 value/label 均取 itemName：级联值即「层级名称」，与业务存「一级/二级」字符串口径一致
 * 仅纳入启用项（status===1），按 orderNum 升序；无子节点的节点不带 children 字段
 * @param items 同一字典下的全部字典项（含父子）
 */
export function buildDictTree(items: DictItem[]): TreeOption[] {
  const enabled = items.filter((it) => it.status === 1)
  // 按父 id 分组（顶层父 id 归一化为 0，兼容 null/undefined）
  const byParent = new Map<number, DictItem[]>()
  enabled.forEach((it) => {
    const pid = it.parentItemId ?? 0
    if (!byParent.has(pid)) byParent.set(pid, [])
    byParent.get(pid)!.push(it)
  })
  const toNodes = (pid: number): TreeOption[] =>
    (byParent.get(pid) || [])
      .slice()
      .sort((a, b) => a.orderNum - b.orderNum)
      .map((it) => {
        const children = toNodes(it.id)
        const node: TreeOption = { value: it.itemName, label: it.itemName }
        if (children.length) node.children = children
        return node
      })
  return toNodes(0)
}

/** 拉取某字典分类的层级树（带缓存），供级联字段作树形数据源 */
export async function loadDictTree(dictCode: string): Promise<TreeOption[]> {
  if (dictTreeCache.has(dictCode)) return dictTreeCache.get(dictCode) as TreeOption[]
  try {
    const { data } = await getDictItemList(dictCode)
    const tree = buildDictTree(data?.list || [])
    if (tree.length) dictTreeCache.set(dictCode, tree)
    return tree
  } catch {
    return []
  }
}

/**
 * 按位置字段配置构建控件数据源上下文
 * 遍历字段：选项类 → 拉字典项进 optionsMap；地址 → 地区树；成员/部门 → 部门树
 * @param fields 该位置绑定的字段配置列表
 * @param extraTrees 额外的树数据源覆盖（按 dictCode 指定，供页面注入专用树，如上级客户树）
 * @param extraOptions 额外的选项覆盖（按 dictCode 指定，供页面注入编码枚举，如客户状态/来源/等级）
 */
export async function buildFieldContext(
  fields: PlacementFieldItem[],
  extraTrees: Record<string, TreeOption[]> = {},
  extraOptions: Record<string, FieldOption[]> = {}
): Promise<FieldControlContext> {
  const optionsMap: Record<string, FieldOption[]> = {}
  // 已停用字典项：只供控件回显存量值，不作候选（见 FieldControlContext.disabledOptionsMap）
  const disabledOptionsMap: Record<string, { label: string; value: unknown }[]> = {}
  const treeMap: Record<string, TreeOption[]> = {}

  // 是否需要部门树（成员/部门字段存在时才拉）
  const needDeptTree = fields.some((f) => DEPT_TREE_TYPES.includes(f.fieldType))
  const deptTree = needDeptTree ? await loadDeptTree() : []

  // 选项类字段并行拉字典项（allSettled 容错：单个字段拉取异常不影响其余字段）
  // 页面注入的编码枚举（extraOptions）优先，命中则跳过字典拉取
  // optionsMap / treeMap 与页面注入的 extraOptions / extraTrees 均按数据键登记；字典项按编码挂，拉取仍用编码
  const optionFields = fields.filter(
    (f) => OPTION_TYPES.includes(f.fieldType) && dictKeyOf(f) && !extraOptions[fieldKey(f)]
  )
  await Promise.allSettled(
    optionFields.map(async (f) => {
      const { enabled, disabled } = await loadDictItems(dictKeyOf(f), !!f.enumCode)
      optionsMap[fieldKey(f)] = enabled
      if (disabled.length) disabledOptionsMap[fieldKey(f)] = disabled
    })
  )
  // 合并页面注入的编码枚举选项
  Object.assign(optionsMap, extraOptions)

  // 级联字段：按字典项 parentItemId 建层级树（页面注入的专用树优先，命中则跳过字典拉取）
  const dictTreeFields = fields.filter(
    (f) => DICT_TREE_TYPES.includes(f.fieldType) && dictKeyOf(f) && !extraTrees[fieldKey(f)]
  )
  await Promise.allSettled(
    dictTreeFields.map(async (f) => {
      // 级联同样按字典键取项：配置了枚举字典的级联字段与扁平选项口径一致
      treeMap[fieldKey(f)] = await loadDictTree(dictKeyOf(f))
    })
  )

  // 树类字段按类型分配数据源
  fields.forEach((f) => {
    const key = fieldKey(f)
    if (!key) return
    // 页面注入的专用树优先
    if (extraTrees[key]) {
      treeMap[key] = extraTrees[key]
      return
    }
    if (f.fieldType === 'address') {
      treeMap[key] = CHINA_REGIONS as unknown as TreeOption[]
    } else if (DEPT_TREE_TYPES.includes(f.fieldType)) {
      treeMap[key] = deptTree
    }
  })

  // 页面注入的选项由页面全权决定，不再补字典停用项
  for (const key of Object.keys(extraOptions)) delete disabledOptionsMap[key]

  return { optionsMap, disabledOptionsMap, treeMap }
}

/** 清空数据源缓存（字典项/部门树变更后可主动失效，避免陈旧选项） */
export function clearDataSourceCache() {
  deptTreeCache = null
  dictTreeCache.clear()
  // 扁平选项缓存在 useDictOptions：一并失效，已挂载的 useDictOptions 实例会自动重拉
  invalidateDictOptions()
}
