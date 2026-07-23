<!-- 列表字段显示配置：右上角齿轮按钮，弹出勾选控制各列显隐 -->
<template>
  <ElPopover placement="bottom-end" :width="220" trigger="click">
    <template #reference>
      <ElButton :icon="Setting" plain>字段配置</ElButton>
    </template>
    <div class="column-settings">
      <div class="settings-header">
        <span class="settings-title">显示字段</span>
        <ElButton link type="primary" @click="emit('reset')">重置</ElButton>
      </div>
      <div class="settings-body">
        <ElCheckbox
          v-for="item in modelValue"
          :key="item.prop"
          v-model="item.checked"
          :label="item.label"
        />
      </div>
    </div>
  </ElPopover>
</template>

<script setup lang="ts">
  import { Setting } from '@element-plus/icons-vue'
  import type { ColumnCheckItem } from '@/composables/useColumnSettings'

  defineOptions({ name: 'ColumnSettings' })

  // v-model 绑定列勾选项数组，直接修改 item.checked 触发列显隐
  defineProps<{ modelValue: ColumnCheckItem[] }>()
  const emit = defineEmits<{ reset: [] }>()
</script>

<style lang="scss" scoped>
  .column-settings {
    .settings-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 8px;
      margin-bottom: 8px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      .settings-title {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    // 勾选项纵向排列，避免默认横向布局挤压
    .settings-body {
      display: flex;
      flex-direction: column;
      max-height: 320px;
      overflow-y: auto;
    }
  }
</style>
