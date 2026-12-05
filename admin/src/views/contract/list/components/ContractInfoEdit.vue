<!-- 合同基本信息编辑表单：合同详情内就地编辑。表单本体为共享组件 ContractBasicForm，
     本组件只负责编辑态提交：草稿直接保存（updateContract），已生效合同发起变更审批（applyContractChange）。
     通过 ref 暴露 submit()，契约不变。 -->
<template>
  <div class="contract-info-edit">
    <ContractBasicForm ref="formRef" :edit-data="editData" />
  </div>
</template>
<script setup lang="ts">
  import { ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { updateContract, applyContractChange, type Contract } from '@/api/contract'
  import ContractBasicForm from '@/views/contract/shared/ContractBasicForm.vue'

  defineOptions({ name: 'ContractInfoEdit' })

  const props = defineProps<{
    editData: Contract | null
    /** direct 直接保存（未提交/已驳回）；change 提交变更审批（已生效合同，通过后才生效） */
    mode?: 'direct' | 'change'
  }>()
  const emit = defineEmits<{ (e: 'success', saved: Contract): void }>()

  const formRef = ref<InstanceType<typeof ContractBasicForm>>()
  const submitting = ref(false)

  /** 已生效合同改动须重新审批：提交前二次确认，取消返回 false */
  async function confirmChange(): Promise<boolean> {
    try {
      await ElMessageBox.confirm(
        '合同已生效，修改需重新审批，审批通过后才生效；审批期间合同不可再编辑。确认提交？',
        '提交变更审批',
        { confirmButtonText: '提交', cancelButtonText: '取消', type: 'warning' }
      )
      return true
    } catch {
      return false
    }
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true（合同仅编辑态） */
  async function submit(): Promise<boolean> {
    if (!props.editData) return false
    const payload = await formRef.value?.collect()
    if (!payload) return false
    // 确认框在 loading 之前弹：否则确认期间按钮一直转圈
    if (props.mode === 'change' && !(await confirmChange())) return false
    try {
      submitting.value = true
      if (props.mode === 'change') {
        // 原合同在审批通过前保持不变
        await applyContractChange(props.editData.id, payload)
        ElMessage.success('已提交变更审批')
        emit('success', props.editData)
        return true
      }
      const { data } = await updateContract({ ...payload, id: props.editData.id })
      const saved =
        data && typeof data === 'object'
          ? (data as Contract)
          : ({ ...props.editData, ...payload } as Contract)
      ElMessage.success('合同修改成功')
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  defineExpose({ submit, submitting })
</script>

<style lang="scss" scoped>
  .contract-info-edit {
    width: 100%;
  }
</style>
