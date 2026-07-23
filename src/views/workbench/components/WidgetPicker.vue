<!-- 添加挂件抽屉：按分组列出当前未启用的挂件，点击加入画布 -->
<template>
  <ElDrawer
    :model-value="open"
    title="添加挂件"
    size="360px"
    append-to-body
    @update:model-value="emit('update:open', $event)"
  >
    <div v-if="groups.length" class="picker-groups annot-workbench-index-field-widget-picker-list">
      <section v-for="group in groups" :key="group.category" class="picker-group">
        <h4 class="group-title">{{ group.label }}</h4>
        <div class="group-items">
          <button
            v-for="widget in group.widgets"
            :key="widget.key"
            type="button"
            class="picker-item"
            @click="handleAdd(widget.key)"
          >
            <span class="item-icon">
              <ElIcon><component :is="resolveIcon(widget.icon)" /></ElIcon>
            </span>
            <span class="item-name">{{ widget.name }}</span>
            <ElIcon class="item-add"><Plus /></ElIcon>
          </button>
        </div>
      </section>
    </div>
    <ElEmpty v-else description="所有挂件已全部添加" :image-size="90" />
  </ElDrawer>
</template>

<script setup lang="ts">
  // 添加挂件面板：根据未启用类型按分组渲染，选中即上抛给父级
  import { computed } from 'vue'
  import * as ElementPlusIcons from '@element-plus/icons-vue'
  import { Plus } from '@element-plus/icons-vue'
  import type { WidgetType, WidgetCategory } from '@/types/workbench-widget'
  import { WIDGET_REGISTRY, WIDGET_CATEGORY_LABELS, type WidgetDef } from '../widgets/registry'

  const props = defineProps<{
    /** 抽屉显隐 */
    open: boolean
    /** 当前尚未启用的挂件类型 */
    availableTypes: WidgetType[]
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    add: [type: WidgetType]
  }>()

  // 按分组组织可添加挂件
  const groups = computed(() => {
    const byCategory = new Map<WidgetCategory, WidgetDef[]>()
    for (const type of props.availableTypes) {
      const def = WIDGET_REGISTRY[type]
      if (!def) continue
      if (!byCategory.has(def.category)) byCategory.set(def.category, [])
      byCategory.get(def.category)!.push(def)
    }
    return Array.from(byCategory.entries()).map(([category, widgets]) => ({
      category,
      label: WIDGET_CATEGORY_LABELS[category],
      widgets
    }))
  })

  function resolveIcon(icon: string) {
    return (ElementPlusIcons as Record<string, unknown>)[icon] ?? null
  }

  function handleAdd(type: WidgetType) {
    emit('add', type)
  }
</script>

<style lang="scss" scoped>
  .picker-groups {
    display: flex;
    flex-direction: column;
    gap: 20px;

    .group-title {
      margin: 0 0 10px;
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-secondary);
    }

    .group-items {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .picker-item {
      display: flex;
      gap: 10px;
      align-items: center;
      width: 100%;
      padding: 12px 14px;
      cursor: pointer;
      background: var(--el-fill-color-light);
      border: 0;
      border-radius: 8px;

      &:hover {
        background: var(--el-color-primary-light-9);

        .item-add {
          color: var(--el-color-primary);
        }
      }

      .item-icon {
        display: inline-flex;
        color: var(--el-color-primary);

        .el-icon {
          font-size: 18px;
        }
      }

      .item-name {
        flex: 1;
        min-width: 0;
        font-size: 14px;
        text-align: left;
        color: var(--el-text-color-primary);
      }

      .item-add {
        color: var(--el-text-color-placeholder);
      }
    }
  }
</style>
