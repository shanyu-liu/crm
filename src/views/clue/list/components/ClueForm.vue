<!-- 线索手工录入弹窗：包裹 ClueInfoEdit 表单，仅用于列表页手动录入新线索 -->
<template>
  <ElDrawer v-model="visible" title="手工录入线索" size="960px" append-to-body>
    <ClueInfoEdit v-if="visible" ref="editRef" :edit-data="null" @success="handleSuccess" />
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import ClueInfoEdit from './ClueInfoEdit.vue'

  defineOptions({ name: 'ClueForm' })

  const visible = defineModel<boolean>('open', { default: false })
  const emit = defineEmits<{ success: [] }>()

  const editRef = ref<InstanceType<typeof ClueInfoEdit>>()

  /** 点击确定：触发子表单提交，成功后关闭 */
  async function handleConfirm() {
    const ok = await editRef.value?.submit()
    if (ok) visible.value = false
  }

  function handleSuccess() {
    emit('success')
  }
</script>
