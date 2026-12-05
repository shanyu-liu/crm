<!-- 表单项标签 + 问号说明（键盘可聚焦，读屏读出说明） -->
<template>
  <!-- ElFormItem 标签是 <label for>，点击会触发关联控件（开关被切换）；阻止默认行为，只能点控件本身 -->
  <span class="label-tip" @click.prevent>
    <ElTooltip :content="tip" placement="top">
      <ElIcon class="label-tip__icon" tabindex="0" :aria-label="tip"><QuestionFilled /></ElIcon>
    </ElTooltip>
    {{ label }}
  </span>
</template>

<script setup lang="ts">
  import { QuestionFilled } from '@element-plus/icons-vue'

  defineOptions({ name: 'TransferLabelTip' })
  defineProps<{ label: string; tip: string }>()
</script>

<style lang="scss" scoped>
  .label-tip {
    display: inline-flex;
    gap: 4px;
    align-items: center;

    &__icon {
      color: var(--el-color-primary);
      cursor: help;
    }
  }
</style>
