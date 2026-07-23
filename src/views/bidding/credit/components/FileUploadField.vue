<!-- 文件上传占位字段：原型阶段仅记录文件名，不做真实上传 -->
<template>
  <div class="file-upload-field">
    <ElInput
      :model-value="modelValue"
      :placeholder="`请输入文件名（${accept}）`"
      clearable
      @update:model-value="onInput"
    >
      <template #prepend>
        <ElIcon><Document /></ElIcon>
      </template>
    </ElInput>
  </div>
</template>

<script setup lang="ts">
  import { Document } from '@element-plus/icons-vue'

  defineProps<{
    modelValue?: string
    /** 支持的文件类型说明文本 */
    accept?: string
  }>()

  const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

  function onInput(val: string) {
    emit('update:modelValue', val)
  }
</script>

<style lang="scss" scoped>
  .file-upload-field {
    width: 100%;
  }
</style>
