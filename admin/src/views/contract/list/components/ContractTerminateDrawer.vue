<!-- 合同终止抽屉：已生效合同（审批通过/扫描件已归档）发起终止审批；
     已归档合同不能直接作废，只能走此流程。审批期间合同状态不变，审批通过后变为「合同终止」 -->
<template>
  <ElDrawer
    :model-value="open"
    title="发起合同终止"
    size="1600px"
    @update:model-value="$emit('update:open', $event)"
  >
    <ElAlert
      class="terminate-tip"
      type="info"
      :closable="false"
      show-icon
      title="提交后进入终止审批，审批通过才会变为「合同终止」，审批期间合同状态不变"
    />
    <!-- v-if 保证每次打开重新挂载，触发引擎清空回填 -->
    <DynamicFormRuntime
      v-if="open"
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_list"
      sub-module="contract_terminate"
      label-width="90px"
    />
    <template #footer>
      <ElButton @click="$emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { applyTerminateContract } from '@/api/contract'

  defineOptions({ name: 'ContractTerminateDrawer' })

  const props = defineProps<{ open: boolean; contractId: number | null }>()
  const emit = defineEmits<{
    (e: 'update:open', v: boolean): void
    (e: 'success'): void
  }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  /** 提交终止申请 */
  async function handleSubmit() {
    const rt = runtimeRef.value
    if (props.contractId == null || !rt) return
    if (!(await rt.validate())) return
    try {
      submitting.value = true
      const model = rt.getModel()
      await applyTerminateContract(props.contractId, {
        terminateReason: String(model.terminateReason || '').trim()
      })
      ElMessage.success('已发起合同终止审批')
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .terminate-tip {
    margin-bottom: 16px;
  }
</style>
