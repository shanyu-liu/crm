<!-- 合同作废抽屉：两种模式共用同一张原因表单
     - process（流程作废）：未提交/已驳回的合同，直接作废本次起拟流程，无需审批
     - apply（合同作废）：审批通过且原件、扫描件均未归档，发起作废审批，审批期间状态不变 -->
<template>
  <ElDrawer
    :model-value="open"
    :title="mode === 'process' ? '流程作废' : '发起合同作废'"
    size="1600px"
    @update:model-value="$emit('update:open', $event)"
  >
    <ElAlert
      class="void-tip"
      type="info"
      :closable="false"
      show-icon
      :title="
        mode === 'process'
          ? '流程作废后合同不可再编辑或提交审批'
          : '提交后进入作废审批，审批通过才会变为「合同作废」，审批期间合同状态不变'
      "
    />
    <!-- v-if 保证每次打开重新挂载，触发引擎清空回填 -->
    <DynamicFormRuntime
      v-if="open"
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_list"
      sub-module="contract_void"
      label-width="90px"
      :extra-options="extraOptions"
    />
    <template #footer>
      <ElButton @click="$emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import { processVoidContract, applyVoidContract } from '@/api/contract'
  import { CONTRACT_VOID_REASON_OPTIONS } from '../constants'

  const props = defineProps<{
    open: boolean
    contractId: number | null
    /** process=流程作废（直接生效）；apply=发起合同作废审批 */
    mode: 'process' | 'apply'
  }>()
  const emit = defineEmits<{
    (e: 'update:open', v: boolean): void
    (e: 'success'): void
  }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const submitting = ref(false)

  // 作废原因为数字枚举（非字典项），注入引擎选项避免走 loadDictItems 取到名称字符串
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    voidReason: CONTRACT_VOID_REASON_OPTIONS
  }))

  /** 提交：按模式调用流程作废或发起作废审批 */
  async function handleSubmit() {
    const rt = runtimeRef.value
    if (props.contractId == null || !rt) return
    if (!(await rt.validate())) return
    try {
      submitting.value = true
      const model = rt.getModel()
      const data = {
        voidReason: model.voidReason as number,
        voidReasonDesc: (model.voidReasonDesc as string) || ''
      }
      if (props.mode === 'process') {
        await processVoidContract(props.contractId, data)
        ElMessage.success('已流程作废')
      } else {
        await applyVoidContract(props.contractId, data)
        ElMessage.success('已发起合同作废审批')
      }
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
  .void-tip {
    margin-bottom: 16px;
  }
</style>
