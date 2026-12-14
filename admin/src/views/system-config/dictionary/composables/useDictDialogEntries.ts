import { ref, watch } from 'vue'
import type { DictDefinition, DictFieldGroup } from '@/api/dictionary'

/** 位置配置弹窗的目标：该业务字段下任一条定义即可，弹窗按定义 id 汇总全部位置绑定 */
export type PlacementTarget = Pick<DictDefinition, 'id' | 'dictCode' | 'dictName'>

/**
 * 数据字典页的附属弹窗入口：枚举映射弹窗（全局 / 限定当前字典）与字段位置配置弹窗。
 * 位置弹窗的三个入口（字段表「使用范围」、编辑抽屉「管理位置」、字典项抽屉概览）统一经
 * openPlacement 打开，计数与查询口径都由弹窗按定义 id 汇总，入口之间不再各算各的。
 * @param isDrawerOpen 字典项抽屉是否仍打开
 * @param refreshOverview 刷新字典项抽屉的概览摘要（弹窗叠在抽屉之上，关闭后绑定数、映射可能已变）
 */
export function useDictDialogEntries(isDrawerOpen: () => boolean, refreshOverview: () => void) {
  const mappingVisible = ref(false)
  // 映射弹窗是否限定当前字典（行内入口=true，顶部全局入口=false）
  const mappingScoped = ref(false)
  const placementVisible = ref(false)
  const placementTarget = ref<PlacementTarget | null>(null)

  // 任一弹窗关闭时，若字典项抽屉仍打开，刷新其概览摘要
  watch(
    [placementVisible, mappingVisible],
    ([placement, mapping], [prevPlacement, prevMapping]) => {
      const justClosed = (prevPlacement && !placement) || (prevMapping && !mapping)
      if (justClosed && isDrawerOpen()) refreshOverview()
    }
  )

  /** 顶部按钮打开全局映射配置 */
  function openGlobalMapping() {
    mappingScoped.value = false
    mappingVisible.value = true
  }

  /** 行内打开当前字典的映射（限定当前字典） */
  function openScopedMapping() {
    mappingScoped.value = true
    mappingVisible.value = true
  }

  /** 打开位置配置弹窗：取快照，避免入口上下文（如当前字典）随后变化带偏弹窗 */
  function openPlacement(target: PlacementTarget) {
    placementTarget.value = { id: target.id, dictCode: target.dictCode, dictName: target.dictName }
    placementVisible.value = true
  }

  /** 字段表「使用范围」入口：聚合行以主定义为代表 */
  function openGroupPlacement(row: DictFieldGroup) {
    openPlacement({ id: row.primaryId, dictCode: row.dictCode, dictName: row.dictName })
  }

  return {
    mappingVisible,
    mappingScoped,
    placementVisible,
    placementTarget,
    openGlobalMapping,
    openScopedMapping,
    openPlacement,
    openGroupPlacement
  }
}
