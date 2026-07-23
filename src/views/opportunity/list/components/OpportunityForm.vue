<!-- 商机新增弹窗：包裹 OpportunityInfoEdit 表单，仅用于手动录入新商机 -->
<template>
  <ElDialog v-model="visible" title="新增商机" width="640px">
    <OpportunityInfoEdit v-if="visible" ref="editRef" :edit-data="null" @success="handleSuccess" />
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import OpportunityInfoEdit from './OpportunityInfoEdit.vue'

  defineOptions({ name: 'OpportunityForm' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const editRef = ref<InstanceType<typeof OpportunityInfoEdit>>()

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  /** 点击确定：触发子表单提交，成功后关闭 */
  async function handleConfirm() {
    const ok = await editRef.value?.submit()
    if (ok) visible.value = false
  }

  function handleSuccess() {
    emit('success')
  }
</script>
