<!-- 客户拜访新增弹窗：包裹 VisitInfoEdit 表单，仅用于新增拜访记录 -->
<template>
  <ElDrawer
    :model-value="open"
    title="新增拜访"
    size="1600px"
    @update:model-value="handleOpenChange"
  >
    <VisitInfoEdit
      v-if="open"
      ref="editRef"
      :record="null"
      :preset-customer-id="presetCustomerId"
      @success="handleSuccess"
    />
    <template #footer>
      <ElButton @click="handleOpenChange(false)">取消</ElButton>
      <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import VisitInfoEdit from './VisitInfoEdit.vue'

  defineOptions({ name: 'VisitFormDialog' })

  defineProps<{
    open: boolean
    /** 预置客户 ID：从客户档案详情内新增时传入，表单打开即带出该客户 */
    presetCustomerId?: number | null
  }>()
  const emit = defineEmits<{
    (e: 'update:open', value: boolean): void
    (e: 'success'): void
  }>()

  const editRef = ref<InstanceType<typeof VisitInfoEdit>>()

  function handleOpenChange(val: boolean) {
    emit('update:open', val)
  }

  /** 点击确定：触发子表单提交，成功后关闭弹窗 */
  async function handleConfirm() {
    const ok = await editRef.value?.submit()
    if (ok) handleOpenChange(false)
  }

  function handleSuccess() {
    emit('success')
  }
</script>
