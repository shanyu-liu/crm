<!-- 招投标项目新增弹窗：包裹 BiddingInfoEdit 表单，支持独立新建与商机转化立项（预填） -->
<template>
  <ElDrawer
    v-model="visible"
    :title="props.prefill ? '商机转化立项' : '新增招投标项目'"
    size="960px"
    @closed="emit('closed')"
  >
    <BiddingInfoEdit
      v-if="visible"
      ref="editRef"
      :edit-data="null"
      :prefill="props.prefill"
      @success="handleSuccess"
    />
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import BiddingInfoEdit from './BiddingInfoEdit.vue'

  defineOptions({ name: 'BiddingForm' })

  // prefill：商机转化立项时透传给表单的预填信息（含来源商机 ID）
  interface BiddingPrefill {
    opportunityId: number
    name?: string
    budget?: number | null
    /** 从来源商机带出的行业线 */
    industryLine?: string
    /** 来源商机名称：用于表单内「来源商机」只读区块展示 */
    opportunityName?: string
  }

  const props = defineProps<{ open: boolean; prefill?: BiddingPrefill | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: []; closed: [] }>()

  const visible = ref(false)
  const editRef = ref<InstanceType<typeof BiddingInfoEdit>>()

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
