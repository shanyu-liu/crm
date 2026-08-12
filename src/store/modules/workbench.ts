import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { WidgetConfig, WidgetType, WorkbenchLayoutItem } from '@/types/workbench-widget'
import {
  getDefaultLayout,
  validateLayout,
  buildWidgetInstance
} from '@/views/workbench/composables/useWorkbenchLayout'

/**
 * 工作台挂件布局 Store
 * - savedLayout：已保存并持久化的正式布局
 * - draftLayout：编辑态草稿，编辑时的所有拖拽/增删都作用于草稿，保存才提交
 */
export const useWorkbenchStore = defineStore(
  'workbenchStore',
  () => {
    /** 已保存的正式布局（持久化） */
    const savedLayout = ref<WorkbenchLayoutItem[]>(getDefaultLayout())
    /** 编辑态草稿布局（不持久化） */
    const draftLayout = ref<WorkbenchLayoutItem[]>([])
    /** 是否处于编辑态 */
    const isEditing = ref(false)

    /** 进入编辑态：从正式布局克隆一份草稿 */
    function enterEditMode() {
      draftLayout.value = savedLayout.value.map((item) => ({ ...item }))
      isEditing.value = true
    }

    /** 保存布局：草稿提交为正式布局并持久化，退出编辑态 */
    function saveLayout() {
      savedLayout.value = draftLayout.value.map((item) => ({ ...item }))
      isEditing.value = false
    }

    /** 取消编辑：丢弃草稿，退出编辑态 */
    function cancelEdit() {
      draftLayout.value = []
      isEditing.value = false
    }

    /** 重置为系统默认布局（作用于草稿，需保存才生效） */
    function resetToDefault() {
      draftLayout.value = getDefaultLayout()
    }

    /** 更新草稿布局（网格拖拽/缩放回调） */
    function updateDraftLayout(next: WorkbenchLayoutItem[]) {
      draftLayout.value = next
    }

    /** 向草稿添加一个挂件（允许同类多实例，自动生成唯一实例 ID） */
    function addWidget(type: WidgetType) {
      draftLayout.value = [...draftLayout.value, buildWidgetInstance(type, draftLayout.value)]
    }

    /** 从草稿移除指定实例（按实例 ID） */
    function removeWidget(instanceId: string) {
      draftLayout.value = draftLayout.value.filter((item) => item.i !== instanceId)
    }

    /** 更新草稿中某个挂件实例的配置（按实例 ID） */
    function updateWidgetConfig(instanceId: string, config: WidgetConfig) {
      draftLayout.value = draftLayout.value.map((item) =>
        item.i === instanceId ? { ...item, config: { ...config } } : item
      )
    }

    /** 持久化恢复后校验：过滤非法类型、坐标兜底，损坏时回退默认 */
    function normalizeSavedLayout() {
      savedLayout.value = validateLayout(savedLayout.value)
    }

    return {
      savedLayout,
      draftLayout,
      isEditing,
      enterEditMode,
      saveLayout,
      cancelEdit,
      resetToDefault,
      updateDraftLayout,
      addWidget,
      removeWidget,
      updateWidgetConfig,
      normalizeSavedLayout
    }
  },
  {
    // 仅持久化正式布局，草稿与编辑态不落盘
    persist: {
      key: 'workbenchLayout',
      storage: localStorage,
      pick: ['savedLayout'],
      // 恢复后立即校验兜底，避免篡改数据在首屏未校验渲染
      afterHydrate: (ctx) => {
        ctx.store.normalizeSavedLayout()
      }
    }
  }
)
