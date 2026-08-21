<!-- 爬虫平台配置新增弹窗：包裹 PlatformInfoEdit 表单，仅用于列表页新增平台（编辑已迁入详情抽屉就地编辑） -->
<template>
  <ElDrawer
    :model-value="open"
    title="新增平台配置"
    size="960px"
    @update:model-value="handleClose"
  >
    <PlatformInfoEdit v-if="open" ref="editRef" :edit-data="null" @success="handleSuccess" />
    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import PlatformInfoEdit from './PlatformInfoEdit.vue'

  defineOptions({ name: 'PlatformFormDialog' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  const editRef = ref<InstanceType<typeof PlatformInfoEdit>>()

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  /** 点击确定：触发子表单提交，成功后关闭 */
  async function handleConfirm() {
    const ok = await editRef.value?.submit()
    if (ok) emit('update:open', false)
  }

  function handleSuccess() {
    emit('success')
  }
</script>
