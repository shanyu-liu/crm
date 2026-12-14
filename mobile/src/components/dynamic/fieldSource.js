/**
 * 配置驱动字段的数据源加载（移植 admin components/DynamicForm/dataSources.ts 的口径）
 * - 选项类字段按字典键（enumCode 优先，否则 dictCode）取启用字典项；配了 enumCode 时值为编码，否则值为名称
 * - 级联字段按字典项 parentItemId 建树；地址取全国省市；成员/部门取部门树
 * - 页面注入的 extraOptions / extraTrees 优先
 */
import { getFieldsByPlacement, getFieldLinkageRules, getDictItemList, getCustomerDeptTree } from '@/api/common'
import { CHINA_REGIONS } from '@admin/utils/constants/chinaRegion'
import { isPlacementUsable } from '@admin/components/DynamicForm/linkageEngine'
import { fieldKey } from '@admin/components/DynamicForm/fieldKey'
import { supportsPlacementField } from '@admin/config/placementFieldSupport'

const OPTION_TYPES = ['select', 'multiSelect', 'radio', 'checkbox']
const DEPT_TREE_TYPES = ['member', 'department']

// 进程级缓存：字典键 → 请求 Promise；部门树
const dictCache = new Map()
let deptTreePromise = null

/** 字段取选项的字典键 */
const dictKeyOf = (f) => f.enumCode || f.dictCode || ''

/** 拉取字典项（带缓存，失败不缓存） */
function loadDict(dictKey) {
  if (!dictCache.has(dictKey)) {
    const task = getDictItemList(dictKey)
      .then(({ data }) => ({
        items: [...(data?.list || [])].sort((a, b) => a.orderNum - b.orderNum),
        valueType: data?.valueType
      }))
      .catch((e) => {
        dictCache.delete(dictKey)
        throw e
      })
    dictCache.set(dictKey, task)
  }
  return dictCache.get(dictKey)
}

/** 字典项编码转值：数字型字典转数字 */
function toDictValue(code, valueType) {
  if (valueType !== 'number') return code
  const n = Number(code)
  return Number.isNaN(n) ? code : n
}

/** 选项类字段的启用项与停用项（停用项只用于回显存量值，不作候选） */
async function loadOptions(f) {
  try {
    const { items, valueType } = await loadDict(dictKeyOf(f))
    const shape = (it) => ({ label: it.itemName, value: f.enumCode ? toDictValue(it.itemCode, valueType) : it.itemName })
    return { enabled: items.filter((it) => it.status === 1).map(shape), disabled: items.filter((it) => it.status !== 1).map(shape) }
  } catch {
    return { enabled: [], disabled: [] }
  }
}

/** 级联字段的字典树：节点值与标签都取名称 */
async function loadDictTree(f) {
  try {
    const { items } = await loadDict(dictKeyOf(f))
    const enabled = items.filter((it) => it.status === 1)
    const build = (pid) =>
      enabled
        .filter((it) => (it.parentItemId ?? 0) === pid)
        .map((it) => {
          const children = build(it.id)
          return children.length ? { label: it.itemName, value: it.itemName, children } : { label: it.itemName, value: it.itemName }
        })
    return build(0)
  } catch {
    return []
  }
}

/** 部门树（带缓存，整个会话只请求一次；失败不缓存，下次重试） */
export function loadDeptTree() {
  if (!deptTreePromise) {
    deptTreePromise = getCustomerDeptTree()
      .then(({ data }) => data || [])
      .catch(() => {
        deptTreePromise = null
        return []
      })
  }
  return deptTreePromise
}

/**
 * 按位置字段构建数据源上下文
 * @returns {Promise<{optionsMap: Record<string, {label:string,value:any}[]>, disabledMap: Record<string, {label:string,value:any}[]>, treeMap: Record<string, any[]>}>}
 */
export async function buildFieldContext(fields, extraTrees = {}, extraOptions = {}) {
  const optionsMap = { ...extraOptions }
  const disabledMap = {}
  const treeMap = {}
  await Promise.all(
    fields.map(async (f) => {
      const key = fieldKey(f)
      if (!key) return
      if (extraTrees[key]) treeMap[key] = extraTrees[key]
      else if (OPTION_TYPES.includes(f.fieldType) && !extraOptions[key] && dictKeyOf(f)) {
        const { enabled, disabled } = await loadOptions(f)
        optionsMap[key] = enabled
        if (disabled.length) disabledMap[key] = disabled
      }
      else if (f.fieldType === 'cascader' && dictKeyOf(f)) treeMap[key] = await loadDictTree(f)
      else if (f.fieldType === 'address') treeMap[key] = CHINA_REGIONS
      else if (DEPT_TREE_TYPES.includes(f.fieldType)) treeMap[key] = await loadDeptTree()
    })
  )
  return { optionsMap, disabledMap, treeMap }
}

/**
 * 取某位置生效的字段（启用、可见、位置支持）与联动规则，按 orderNum 排序
 * @param {{menu:string, subPage:string, subModule:string}} loc 位置三级定位
 * @param {{withLinkage?: boolean, withGroups?: boolean}} [opts]
 */
export async function loadPlacement(loc, { withLinkage = true, withGroups = false } = {}) {
  const [fieldsRes, linkageRes] = await Promise.all([
    getFieldsByPlacement(loc),
    withLinkage ? getFieldLinkageRules(loc).catch(() => ({ data: { list: [] } })) : Promise.resolve({ data: { list: [] } })
  ])
  const usable = (fieldsRes.data?.list || [])
    .filter((p) => isPlacementUsable(p) && (!p.dictCode || supportsPlacementField(loc, p.dictCode)))
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
  return {
    fields: usable.filter((p) => !p.nodeType || p.nodeType === 'field'),
    groups: withGroups ? usable.filter((p) => p.nodeType === 'group') : [],
    rules: linkageRes.data?.list || []
  }
}

export { fieldKey }
