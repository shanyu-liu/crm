import { ref, watch } from 'vue'
import type { PlacementFieldItem } from '@/api/dictionary'
import { fieldKey } from '@/components/DynamicForm/fieldKey'

/** 列配置定义 */
export interface ColumnSettingDef {
  /** 列字段标识（与 ElTableColumn 的 prop 对应） */
  prop: string
  /** 列显示名称 */
  label: string
  /** 是否默认显示，缺省为 true */
  defaultVisible?: boolean
}

/** 列勾选项（含当前显示状态） */
export interface ColumnCheckItem extends ColumnSettingDef {
  checked: boolean
}

const STORAGE_PREFIX = 'crm:col-setting:'

/**
 * 列表「字段显示配置」管理
 * - 维护各列显隐状态，localStorage 持久化
 * - 声明式表格通过 isVisible(prop) 配合 v-if 控制列显隐
 * @param storageKey 各列表唯一标识（如 'bidding-list'）
 * @param defs 列定义列表
 */
export function useColumnSettings(storageKey: string, defs: ColumnSettingDef[]) {
  const fullKey = STORAGE_PREFIX + storageKey

  // 读取本地已保存的勾选状态（prop -> checked）
  function loadSaved(): Record<string, boolean> {
    try {
      const raw = localStorage.getItem(fullKey)
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {}
    } catch {
      return {}
    }
  }

  // 合并本地状态与最新 defs：新增列取 defaultVisible，已保存列沿用保存值
  function buildCheckList(saved: Record<string, boolean>): ColumnCheckItem[] {
    return defs.map((def) => ({
      ...def,
      checked: def.prop in saved ? saved[def.prop] : (def.defaultVisible ?? true)
    }))
  }

  const checkList = ref<ColumnCheckItem[]>(buildCheckList(loadSaved()))

  /** 判断某列当前是否显示 */
  function isVisible(prop: string): boolean {
    return checkList.value.find((c) => c.prop === prop)?.checked ?? true
  }

  /** 重置为默认显示状态 */
  function reset() {
    checkList.value = defs.map((def) => ({
      ...def,
      checked: def.defaultVisible ?? true
    }))
  }

  // 勾选状态变更后持久化
  watch(
    checkList,
    (list) => {
      const map: Record<string, boolean> = {}
      list.forEach((c) => (map[c.prop] = c.checked))
      try {
        localStorage.setItem(fullKey, JSON.stringify(map))
      } catch {
        // 存储失败不阻塞交互
      }
    },
    { deep: true }
  )

  return { checkList, isVisible, reset }
}

/**
 * 配置驱动列表的「字段显示配置」管理（与 DynamicTable 配套）
 * - 勾选清单由 DynamicTable 的 columns-loaded 事件动态构建：可勾选字段 = 该编排位置的全部配置列，
 *   天然「最全」且「以字段编排为准」，无需各页手写静态数组
 * - 未勾选项派生为 hiddenCodes，回传 DynamicTable 运行时过滤（叠加在编排配置之上，不改编排）
 * - 各列显隐状态按 storageKey 独立持久化，编排新增列默认显示、已保存列沿用本地选择
 * @param storageKey 各列表唯一标识（如 'customer-archive'）
 */
export function useDynamicColumnSettings(storageKey: string) {
  const fullKey = STORAGE_PREFIX + storageKey

  // 读取本地已保存的勾选状态（数据键 fieldKey -> checked）
  function loadSaved(): Record<string, boolean> {
    try {
      const raw = localStorage.getItem(fullKey)
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {}
    } catch {
      return {}
    }
  }

  const checkList = ref<ColumnCheckItem[]>([])

  /**
   * 同步编排配置列 → 勾选清单（DynamicTable columns-loaded 回调调用）
   * 剔除行序号列（columnFormat=index，走 ElTable 内建 type=index，无业务 dictCode 不可勾选）
   * 及无 dictCode 的异常节点；标签取 columnLabel，空则退字典字段名 dictName。
   * 本位置编排的列默认显示；candidateCodes 为同实体其它位置补来的「候选列」，默认不显示
   * ——页面打开时看到的列与编排一致，用户可在「字段配置」里自行勾出。
   * @param candidateCodes DynamicTable 回传的候选列数据键 fieldKey
   */
  function syncColumns(columns: PlacementFieldItem[], candidateCodes: string[] = []) {
    const saved = loadSaved()
    const candidates = new Set(candidateCodes)
    // 列设置按数据键登记（与 DynamicTable 的 hiddenCodes / candidateCodes 同口径）；
    // 数据键缺省同编码，已存的本地列偏好仍能对上
    checkList.value = columns
      .filter((c) => c.dictCode && c.columnFormat !== 'index')
      .map((c) => {
        const key = fieldKey(c)
        const defaultVisible = !candidates.has(key)
        return {
          prop: key,
          label: c.columnLabel || c.dictName,
          defaultVisible,
          checked: key in saved ? saved[key] : defaultVisible
        }
      })
  }

  /** 重置为默认显示态（本位置编排的列显示，候选列隐藏） */
  function reset() {
    checkList.value = checkList.value.map((c) => ({ ...c, checked: c.defaultVisible ?? true }))
  }

  // 勾选状态变更后持久化（数据键 fieldKey -> checked）
  watch(
    checkList,
    (list) => {
      const map: Record<string, boolean> = {}
      list.forEach((c) => (map[c.prop] = c.checked))
      try {
        localStorage.setItem(fullKey, JSON.stringify(map))
      } catch {
        // 存储失败不阻塞交互
      }
    },
    { deep: true }
  )

  return { checkList, syncColumns, reset }
}
