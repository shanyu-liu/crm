/**
 * 动态表单集中数据源提供器
 * 把全系统共享的数据源（部门树、客户经理、地区、字典项等）集中提供，
 * 各真实业务页面通过 buildFieldContext 一次性拿到「配置字段所需的选项/树数据」，
 * 避免每个页面各自重复拉取，也让画布/运行时用同一套数据源口径。
 */

import type { PlacementFieldItem, DictItem } from '@/api/dictionary'
import { getDictItemList } from '@/api/dictionary'
import { getCustomerDeptTree } from '@/api/customer'
import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
import type { FieldControlContext, TreeOption, FieldOption } from './DynamicFieldControl.vue'

// —— 进程级缓存：跨页面复用，避免重复请求 ——
let deptTreeCache: TreeOption[] | null = null
// dictCode → 字典项名称数组（扁平选项，select/radio/checkbox/multiSelect 用）
const dictItemsCache = new Map<string, string[]>()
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
    deptTreeCache = (data as TreeOption[]) || []
  } catch {
    deptTreeCache = []
  }
  return deptTreeCache
}

/** 拉取某字典分类的启用项名称（带缓存），供选项类字段作候选项 */
async function loadDictItems(dictCode: string): Promise<string[]> {
  if (dictItemsCache.has(dictCode)) return dictItemsCache.get(dictCode) as string[]
  try {
    const { data } = await getDictItemList(dictCode)
    const names = (data?.list || [])
      .filter((it) => it.status === 1)
      .map((it) => it.itemName)
    dictItemsCache.set(dictCode, names)
    return names
  } catch {
    dictItemsCache.set(dictCode, [])
    return []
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
    dictTreeCache.set(dictCode, tree)
    return tree
  } catch {
    dictTreeCache.set(dictCode, [])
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
  const treeMap: Record<string, TreeOption[]> = {}

  // 是否需要部门树（成员/部门字段存在时才拉）
  const needDeptTree = fields.some((f) => DEPT_TREE_TYPES.includes(f.fieldType))
  const deptTree = needDeptTree ? await loadDeptTree() : []

  // 选项类字段并行拉字典项（allSettled 容错：单个字段拉取异常不影响其余字段）
  // 页面注入的编码枚举（extraOptions）优先，命中则跳过字典拉取
  const optionFields = fields.filter(
    (f) => OPTION_TYPES.includes(f.fieldType) && f.dictCode && !extraOptions[f.dictCode]
  )
  await Promise.allSettled(
    optionFields.map(async (f) => {
      optionsMap[f.dictCode] = await loadDictItems(f.dictCode)
    })
  )
  // 合并页面注入的编码枚举选项
  Object.assign(optionsMap, extraOptions)

  // 级联字段：按字典项 parentItemId 建层级树（页面注入的专用树优先，命中则跳过字典拉取）
  const dictTreeFields = fields.filter(
    (f) => DICT_TREE_TYPES.includes(f.fieldType) && f.dictCode && !extraTrees[f.dictCode]
  )
  await Promise.allSettled(
    dictTreeFields.map(async (f) => {
      treeMap[f.dictCode] = await loadDictTree(f.dictCode)
    })
  )

  // 树类字段按类型分配数据源
  fields.forEach((f) => {
    if (!f.dictCode) return
    // 页面注入的专用树优先
    if (extraTrees[f.dictCode]) {
      treeMap[f.dictCode] = extraTrees[f.dictCode]
      return
    }
    if (f.fieldType === 'address') {
      treeMap[f.dictCode] = CHINA_REGIONS as unknown as TreeOption[]
    } else if (DEPT_TREE_TYPES.includes(f.fieldType)) {
      treeMap[f.dictCode] = deptTree
    }
  })

  return { optionsMap, treeMap }
}

/** 清空数据源缓存（字典项/部门树变更后可主动失效，避免陈旧选项） */
export function clearDataSourceCache() {
  deptTreeCache = null
  dictItemsCache.clear()
  dictTreeCache.clear()
}
