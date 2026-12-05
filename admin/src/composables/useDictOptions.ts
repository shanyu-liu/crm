/**
 * 枚举字典选项读取（全站统一入口）
 *
 * 各业务模块原先写死的枚举常量已迁入字典项，页面一律经本组合式函数取选项：
 * - options：启用项，供下拉 / 单选 / 筛选使用
 * - labelOf：值 → 名称，含已停用项（历史记录回显不能因停用变成编码）
 * 模块级缓存跨页面复用；字典项变更后调用 invalidateDictOptions 失效，已挂载的实例自动重拉。
 */

import { computed, ref, shallowRef, unref, watch, type Ref } from 'vue'
import { getDictItemList } from '@/api/dictionary'
import type { DictItem, DictValueType } from '@/api/dictionary'

/** 业务值：itemCode 按字典值类型转换后的结果 */
export type DictOptionValue = string | number

/** 下拉选项 */
export interface DictSelectOption {
  label: string
  value: DictOptionValue
}

/** 某字典键的缓存条目：全部字典项（含停用，已按排序号升序）与值类型 */
export interface DictEntry {
  items: DictItem[]
  valueType: DictValueType
}

const ENABLED = 1

// —— 模块级缓存：字典键 → 条目；同键并发请求合并为一个 ——
const entryCache = new Map<string, DictEntry>()
const pendingCache = new Map<string, Promise<DictEntry>>()
// 失效版本号：递增后各实例的 watch 触发重拉；进行中的旧请求结果不再写缓存
const cacheVersion = ref(0)

/** 把字符串编码转为业务值：数字型字典转数字，转不了的保留原样 */
export function toDictValue(itemCode: string, valueType: DictValueType): DictOptionValue {
  if (valueType !== 'number') return itemCode
  const num = Number(itemCode)
  return Number.isNaN(num) ? itemCode : num
}

/** 拉取字典键的条目（带缓存与并发合并）；失败抛出，由调用方决定降级 */
export function fetchDictEntry(dictKey: string): Promise<DictEntry> {
  const hit = entryCache.get(dictKey)
  if (hit) return Promise.resolve(hit)
  const running = pendingCache.get(dictKey)
  if (running) return running
  const startVersion = cacheVersion.value
  const task = getDictItemList(dictKey)
    .then(({ data }) => {
      const items = [...(data?.list || [])].sort((a, b) => a.orderNum - b.orderNum)
      const entry: DictEntry = {
        items,
        valueType: data?.valueType === 'number' ? 'number' : 'string'
      }
      // 只缓存非空结果，且期间未被失效：空字典之后补了项、或刚改过字典项时下次能拉到新值
      if (items.length && startVersion === cacheVersion.value) entryCache.set(dictKey, entry)
      return entry
    })
    .finally(() => pendingCache.delete(dictKey))
  pendingCache.set(dictKey, task)
  return task
}

/** 条目 → 启用项选项 */
export function enabledOptionsOf(entry: DictEntry): DictSelectOption[] {
  return entry.items
    .filter((it) => it.status === ENABLED)
    .map((it) => ({ label: it.itemName, value: toDictValue(it.itemCode, entry.valueType) }))
}

/**
 * 失效字典选项缓存
 * @param dictKey 指定字典键只失效该键；不传清空全部
 */
export function invalidateDictOptions(dictKey?: string) {
  if (dictKey) entryCache.delete(dictKey)
  else entryCache.clear()
  pendingCache.clear()
  cacheVersion.value += 1
}

/**
 * 读取枚举字典选项
 * @param enumCode 枚举字典编码，可传 ref 以便切换字典
 */
export function useDictOptions(enumCode: string | Ref<string>) {
  const entry = shallowRef<DictEntry>({ items: [], valueType: 'string' })
  const loading = ref(false)
  const dictKey = computed(() => unref(enumCode))
  // 防串位：字典键切换或连续 reload 时只采用最后一次请求的结果
  let requestSeq = 0

  async function reload() {
    const key = dictKey.value
    const seq = ++requestSeq
    if (!key) {
      entry.value = { items: [], valueType: 'string' }
      return
    }
    loading.value = true
    try {
      const result = await fetchDictEntry(key)
      if (seq === requestSeq) entry.value = result
    } catch {
      // 拉取失败保留上次结果：一次网络异常不清空已显示的选项
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  const options = computed(() => enabledOptionsOf(entry.value))

  /** 值 → 名称：含停用项；兼容按编码字符串或业务值传入，查不到时原样显示 */
  function labelOf(value: unknown): string {
    if (value === null || value === undefined || value === '') return ''
    const { items, valueType } = entry.value
    const hit = items.find(
      (it) => toDictValue(it.itemCode, valueType) === value || it.itemCode === String(value)
    )
    return hit ? hit.itemName : String(value)
  }

  /** 值 → 名称映射表：含停用项，键为业务值的字符串形式，供 tagMaps / valueMaps 这类按键查表的组件 */
  const labelMap = computed<Record<string, string>>(() => {
    const { items, valueType } = entry.value
    return Object.fromEntries(
      items.map((it) => [String(toDictValue(it.itemCode, valueType)), it.itemName])
    )
  })

  /**
   * 编辑表单用的选项：启用项 + 当前值对应的已停用项
   * 存量记录的值是已停用项时，只给启用项会让单选组一个都不选中、下拉显示裸编码，
   * 用户看不出当前值；补回该停用项（名称后标「已停用」）让它照常回显，新选仍只能选启用项
   * @param current 当前表单值，多选传数组
   */
  function optionsWithCurrent(current: unknown): DictSelectOption[] {
    const enabled = options.value
    const values = Array.isArray(current) ? current : [current]
    const { items, valueType } = entry.value
    // 按 String 去重：多选数组里的重复值（如 [3, '3']）只补一项，不产生重复 key
    const seen = new Set(enabled.map((o) => String(o.value)))
    const extra = values
      .filter((v) => v !== null && v !== undefined && v !== '')
      .filter((v) => {
        if (seen.has(String(v))) return false
        seen.add(String(v))
        return true
      })
      .map((v) => {
        const hit = items.find(
          (it) => toDictValue(it.itemCode, valueType) === v || it.itemCode === String(v)
        )
        // 候选值用当前值本身：控件按严格相等判断选中，编码数字/字符串不一致时也能选中
        return hit ? { label: `${hit.itemName}（已停用）`, value: v as DictOptionValue } : null
      })
      .filter((o): o is DictSelectOption => !!o)
    return extra.length ? [...enabled, ...extra] : enabled
  }

  watch([dictKey, cacheVersion], reload, { immediate: true })

  return { options, optionsWithCurrent, labelOf, labelMap, loading, reload }
}
