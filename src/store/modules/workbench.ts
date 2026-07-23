import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { WidgetType, WorkbenchLayoutItem } from '@/types/workbench-widget'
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

    /** 向草稿添加一个挂件 */
    function addWidget(type: WidgetType) {
      if (draftLayout.value.some((item) => item.i === type)) return
      draftLayout.value = [...draftLayout.value, buildWidgetInstance(type, draftLayout.value)]
    }

    /** 从草稿移除一个挂件 */
    function removeWidget(type: WidgetType) {
      draftLayout.value = draftLayout.value.filter((item) => item.i !== type)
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
