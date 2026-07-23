import { ref, watch } from 'vue'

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
