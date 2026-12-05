<!-- 费用凭证文件占位字段：原型阶段仅记录文件名，不做真实上传 -->
<template>
  <ElInput
    :model-value="modelValue"
    placeholder="请输入文件名（PDF/JPG/JPEG/PNG）"
    clearable
    @update:model-value="(val: string) => emit('update:modelValue', val)"
  >
    <template #prepend>
      <ElIcon><Document /></ElIcon>
    </template>
  </ElInput>
</template>

<script setup lang="ts">
  import { Document } from '@element-plus/icons-vue'

  defineOptions({ name: 'FeeFileField' })
  defineProps<{ modelValue?: string }>()
  const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>
