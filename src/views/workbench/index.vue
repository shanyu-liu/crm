<!-- 工作台：挂件式仪表盘，网格画布承载可拖拽/缩放/增删的挂件，布局持久化到个人偏好 -->
<template>
  <main class="workbench-dashboard annot-workbench-index-custom-page-main">
    <!-- 顶部工具栏：浏览态显示编辑入口，编辑态显示编排操作 -->
    <header class="dashboard-toolbar">
      <div class="toolbar-title">
        <h2>工作台</h2>
        <span v-if="isEditing" class="edit-hint">编辑模式：拖拽标题栏移动，右下角缩放</span>
      </div>
      <div class="toolbar-actions">
        <template v-if="isEditing">
          <ElButton class="annot-workbench-index-action-add-widget" @click="pickerOpen = true">
            <ElIcon><Plus /></ElIcon>添加挂件
          </ElButton>
          <ElButton class="annot-workbench-index-action-reset-layout" @click="handleReset">重置默认</ElButton>
          <ElButton class="annot-workbench-index-action-cancel-edit" @click="handleCancel">取消</ElButton>
          <ElButton type="primary" class="annot-workbench-index-action-save-layout" @click="handleSave">保存布局</ElButton>
        </template>
        <ElButton v-else type="primary" class="annot-workbench-index-action-enter-edit" @click="handleEnterEdit">
          <ElIcon><Edit /></ElIcon>编辑布局
        </ElButton>
      </div>
    </header>

    <!-- 网格画布 -->
    <div class="dashboard-canvas">
      <GridLayout
        v-if="activeLayout.length"
        v-model:layout="activeLayout"
        :col-num="GRID_COL_NUM"
        :row-height="40"
        :margin="[16, 16]"
        :is-draggable="isEditing"
        :is-resizable="isEditing"
        :responsive="true"
        :cols="responsiveCols"
        :vertical-compact="true"
      >
        <GridItem
          v-for="item in activeLayout"
          :key="item.i"
          :i="item.i"
          :x="item.x"
          :y="item.y"
          :w="item.w"
          :h="item.h"
          :min-w="registry[item.i]?.size.minW"
          :min-h="registry[item.i]?.size.minH"
          drag-allow-from=".drag-handle"
        >
          <WidgetShell
            :title="registry[item.i]?.name || item.i"
            :icon="registry[item.i]?.icon || ''"
            :editing="isEditing"
            @remove="handleRemove(item.i)"
          >
            <component :is="registry[item.i]?.component" />
          </WidgetShell>
        </GridItem>
      </GridLayout>

      <ElEmpty v-else description="暂无挂件，点击「编辑布局 → 添加挂件」开始搭建工作台" />
    </div>

    <!-- 添加挂件抽屉 -->
    <WidgetPicker
      v-model:open="pickerOpen"
      :available-types="availableTypes"
      @add="handleAdd"
    />
  </main>
</template>

<script setup lang="ts">
  // 工作台画布：浏览态渲染已保存布局，编辑态在草稿上拖拽/增删，保存才持久化
  import { computed, ref } from 'vue'
  import { storeToRefs } from 'pinia'
  import { GridLayout, GridItem } from 'grid-layout-plus'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Edit, Plus } from '@element-plus/icons-vue'
  import { useWorkbenchStore } from '@/store/modules/workbench'
  import { GRID_COL_NUM, getAvailableWidgetTypes } from './composables/useWorkbenchLayout'
  import { WIDGET_REGISTRY } from './widgets/registry'
  import WidgetShell from './components/WidgetShell.vue'
  import WidgetPicker from './components/WidgetPicker.vue'
  import type { WidgetType, WorkbenchLayoutItem } from '@/types/workbench-widget'

  defineOptions({ name: 'Workbench' })

  const registry = WIDGET_REGISTRY
  const pickerOpen = ref(false)

  // 持久化布局的边界校验在 store 的 persist afterHydrate 钩子中完成
  const workbenchStore = useWorkbenchStore()
  const { savedLayout, draftLayout, isEditing } = storeToRefs(workbenchStore)

  // 响应式列数：宽屏 12 列，中屏收窄，窄屏单列堆叠
  const responsiveCols = { lg: 12, md: 12, sm: 6, xs: 2, xxs: 1 }

  // 当前渲染的布局：编辑态用草稿，浏览态用正式布局
  const activeLayout = computed<WorkbenchLayoutItem[]>({
    get: () => (isEditing.value ? draftLayout.value : savedLayout.value),
    set: (next) => {
      if (isEditing.value) workbenchStore.updateDraftLayout(next)
    }
  })

  // 当前布局中尚未启用的挂件类型
  const availableTypes = computed(() => getAvailableWidgetTypes(draftLayout.value))

  function handleEnterEdit() {
    workbenchStore.enterEditMode()
  }

  function handleSave() {
    workbenchStore.saveLayout()
    ElMessage.success('布局已保存')
  }

  function handleCancel() {
    workbenchStore.cancelEdit()
  }

  async function handleReset() {
    try {
      await ElMessageBox.confirm('确定恢复为系统默认布局吗？当前编排将被覆盖。', '重置确认', {
        type: 'warning',
        confirmButtonText: '重置',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    workbenchStore.resetToDefault()
    ElMessage.success('已恢复默认布局，保存后生效')
  }

  function handleAdd(type: WidgetType) {
    workbenchStore.addWidget(type)
    pickerOpen.value = false
  }

  function handleRemove(type: WidgetType) {
    workbenchStore.removeWidget(type)
  }
</script>

<style lang="scss" scoped src="./index.scss"></style>
