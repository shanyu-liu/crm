<!-- 费用延期申请弹窗：保证金类费用临近到期发起延期，含历史延期记录展示 -->
<template>
  <ElDialog v-model="visible" title="费用延期申请" width="600px" @closed="handleClosed">
    <ElDescriptions v-if="fee" :column="2" border size="small" class="fee-info">
      <ElDescriptionsItem label="费用类型">{{ fee.feeType }}</ElDescriptionsItem>
      <ElDescriptionsItem label="费用金额(元)">{{
        fee.amount.toLocaleString()
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="当前到期日">{{ fee.currentDueDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="费用状态">{{ fee.status }}</ElDescriptionsItem>
    </ElDescriptions>

    <!-- 延期后到期日/延期原因由「页面字段编排」配置驱动（bidding/bidding_fee/extension_apply） -->
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="extension_apply"
      label-width="130px"
      class="ext-form"
    />

    <!-- 历史延期记录：列表列走配置驱动，状态条件色走插槽逃生舱；原表无斑马纹 -->
    <div class="history-title">历史延期记录</div>
    <DynamicTable
      menu="bidding"
      sub-page="bidding_fee"
      sub-module="extension_column"
      :data="history as unknown as Record<string, unknown>[]"
      size="small"
      :stripe="false"
      empty-text="暂无延期记录"
    >
      <template #col:status="{ row }">
        <ElTag :type="statusTag(row.status)" size="small" disable-transitions>{{
          row.status
        }}</ElTag>
      </template>
    </DynamicTable>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交申请</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    addExtension,
    getExtensionList,
    type BiddingFee,
    type FeeExtension
  } from '@/api/biddingFee'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'

  defineOptions({ name: 'ExtensionDialog' })

  const props = defineProps<{ open: boolean; fee: BiddingFee | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const history = ref<FeeExtension[]>([])

  function statusTag(status: string): 'warning' | 'success' | 'danger' {
    if (status === '已通过') return 'success'
    if (status === '已驳回') return 'danger'
    return 'warning'
  }

  async function loadHistory() {
    if (!props.fee) return
    try {
      const { data } = await getExtensionList(props.fee.id)
      history.value = data || []
    } catch {
      history.value = []
    }
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) loadHistory()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    const runtime = runtimeRef.value
    if (!props.fee || !runtime) return
    if (!(await runtime.validate())) return
    submitting.value = true
    try {
      const model = runtime.getModel()
      await addExtension({
        feeId: props.fee.id,
        newDueDate: model.newDueDate as string,
        reason: model.reason as string
      })
      ElMessage.success('延期申请已提交')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    runtimeRef.value?.setModel({ newDueDate: '', reason: '' })
  }
</script>

<style lang="scss" scoped>
  .fee-info {
    margin-bottom: 16px;
  }
  .ext-form {
    margin-top: 4px;
  }
  .history-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    margin: 8px 0 12px;
  }
</style>
