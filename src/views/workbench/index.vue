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
          :min-w="registry[item.type]?.size.minW"
          :min-h="registry[item.type]?.size.minH"
          drag-allow-from=".drag-handle"
        >
          <WidgetShell
            :title="resolveTitle(item)"
            :icon="registry[item.type]?.icon || ''"
            :editing="isEditing"
            :configurable="isConfigurable(item.type)"
            @remove="handleRemove(item.i)"
            @configure="openConfig(item)"
          >
            <component :is="registry[item.type]?.component" :config="item.config" />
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

    <!-- 挂件配置弹窗：当前仅待办挂件可配置默认过滤与标题 -->
    <WidgetConfigDialog
      v-model:open="configOpen"
      :config="configTarget?.config"
      @save="handleConfigSave"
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
  import WidgetConfigDialog from './components/WidgetConfigDialog.vue'
  import type { WidgetConfig, WidgetType, WorkbenchLayoutItem } from '@/types/workbench-widget'

  defineOptions({ name: 'Workbench' })

  const registry = WIDGET_REGISTRY
  const pickerOpen = ref(false)

  // 可配置挂件类型集合（当前仅待办挂件支持默认过滤配置）
  const CONFIGURABLE_TYPES: WidgetType[] = ['todoInbox']

  // 配置弹窗状态：configTarget 指向正在配置的挂件实例
  const configOpen = ref(false)
  const configTargetId = ref<string | null>(null)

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

  function handleRemove(instanceId: string) {
    workbenchStore.removeWidget(instanceId)
  }

  // 正在配置的挂件实例（从草稿中按 ID 查，保证读到最新配置）
  const configTarget = computed<WorkbenchLayoutItem | null>(
    () => draftLayout.value.find((item) => item.i === configTargetId.value) ?? null
  )

  // 该类型是否支持配置
  function isConfigurable(type: WidgetType) {
    return CONFIGURABLE_TYPES.includes(type)
  }

  // 挂件标题：优先用实例自定义标题，否则用注册表默认名
  function resolveTitle(item: WorkbenchLayoutItem) {
    const custom = (item.config as { title?: string } | undefined)?.title
    return custom || registry[item.type]?.name || item.type
  }

  // 打开配置弹窗（仅编辑态、且类型可配置）
  function openConfig(item: WorkbenchLayoutItem) {
    if (!isEditing.value || !isConfigurable(item.type)) return
    configTargetId.value = item.i
    configOpen.value = true
  }

  // 保存配置到对应实例
  function handleConfigSave(config: WidgetConfig) {
    if (configTargetId.value) {
      workbenchStore.updateWidgetConfig(configTargetId.value, config)
    }
    configOpen.value = false
  }
</script>

<style lang="scss" scoped src="./index.scss"></style>
