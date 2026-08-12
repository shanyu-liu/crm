<!-- 挂件外壳：统一标题栏与内边距，编辑态显示拖拽把手和移除按钮，包裹每个挂件内容 -->
<template>
  <ElCard shadow="never" class="widget-shell" :class="{ editing }">
    <template #header>
      <div class="widget-head">
        <!-- 拖拽把手：仅编辑态可见，作为 grid-item 的 dragAllowFrom 目标 -->
        <span v-if="editing" class="drag-handle" title="拖拽调整位置">
          <ElIcon><Rank /></ElIcon>
        </span>
        <ElIcon class="widget-icon"><component :is="iconComponent" /></ElIcon>
        <span class="widget-title">{{ title }}</span>
        <!-- 配置按钮：仅编辑态、且挂件可配置时可见 -->
        <button
          v-if="editing && configurable"
          type="button"
          class="config-btn"
          title="配置挂件"
          @click="emit('configure')"
        >
          <ElIcon><Setting /></ElIcon>
        </button>
        <!-- 移除按钮：仅编辑态可见 -->
        <button
          v-if="editing"
          type="button"
          class="remove-btn"
          title="移除挂件"
          @click="emit('remove')"
        >
          <ElIcon><Close /></ElIcon>
        </button>
      </div>
    </template>

    <!-- 挂件内容区：编辑态遮罩拦截交互，避免拖拽误触 -->
    <div class="widget-body">
      <slot />
      <div v-if="editing" class="edit-mask" />
    </div>
  </ElCard>
</template>

<script setup lang="ts">
  // 挂件通用外壳：受编辑态控制显隐把手/移除按钮，内容通过默认插槽注入
  import { computed } from 'vue'
  import * as ElementPlusIcons from '@element-plus/icons-vue'
  import { Close, Rank, Setting } from '@element-plus/icons-vue'

  const props = withDefaults(
    defineProps<{
      /** 挂件标题 */
      title: string
      /** 挂件图标名（Element Plus 图标） */
      icon: string
      /** 是否处于编辑态 */
      editing: boolean
      /** 是否支持配置（显示配置按钮） */
      configurable?: boolean
    }>(),
    { configurable: false }
  )

  const emit = defineEmits<{
    remove: []
    configure: []
  }>()

  // 按图标名动态解析组件，未匹配时不渲染图标
  const iconComponent = computed(
    () => (ElementPlusIcons as Record<string, unknown>)[props.icon] ?? null
  )
</script>

<style lang="scss" scoped>
  .widget-shell {
    // 无边框无阴影扁平风格，延续项目卡片约定
    height: 100%;
    border: none;
    box-shadow: none;
    border-radius: 12px;

    :deep(.el-card__header) {
      padding: 12px 16px;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    :deep(.el-card__body) {
      display: flex;
      flex-direction: column;
      height: calc(100% - 49px); // 减去 header 高度，撑满剩余
      min-height: 0;
      padding: 14px 16px;
    }

    // 编辑态整卡内嵌描边提示可操作
    &.editing {
      box-shadow: inset 0 0 0 1px var(--el-color-primary-light-5);
    }

    .widget-head {
      display: flex;
      gap: 8px;
      align-items: center;

      .drag-handle {
        display: inline-flex;
        align-items: center;
        color: var(--el-text-color-placeholder);
        cursor: move;

        .el-icon {
          font-size: 15px;
        }
      }

      .widget-icon {
        font-size: 16px;
        color: var(--el-color-primary);
      }

      .widget-title {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .config-btn,
      .remove-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        cursor: pointer;
        border: 0;
        border-radius: 6px;

        .el-icon {
          font-size: 14px;
        }
      }

      // 配置按钮：主色调，与移除按钮区分
      .config-btn {
        color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }

      .remove-btn {
        color: var(--el-color-danger);
        background: var(--el-color-danger-light-9);
      }
    }

    .widget-body {
      position: relative;
      flex: 1;
      min-height: 0;

      // 编辑态遮罩：拦截挂件内部点击，让拖拽/缩放更顺手
      .edit-mask {
        position: absolute;
        inset: 0;
        z-index: 2;
        cursor: move;
      }
    }
  }
</style>
