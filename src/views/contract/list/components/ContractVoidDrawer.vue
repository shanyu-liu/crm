<!-- 合同作废抽屉：填写作废原因后将合同置为「已作废」（替代删除，可恢复） -->
<template>
  <ElDrawer
    :model-value="open"
    title="作废合同"
    size="960px"
    @update:model-value="$emit('update:open', $event)"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="作废原因" prop="voidReason">
        <ElSelect fit-input-width filterable v-model="form.voidReason" placeholder="请选择作废原因" style="width: 100%">
          <ElOption
            v-for="r in CONTRACT_VOID_REASON_OPTIONS"
            :key="r.value"
            :label="r.label"
            :value="r.value"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="原因说明">
        <ElInput
          v-model="form.voidReasonDesc"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="补充说明作废依据"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="$emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { voidContract } from '@/api/contract'
  import { CONTRACT_VOID_REASON_OPTIONS } from '../constants'

  const props = defineProps<{ open: boolean; contractId: number | null }>()
  const emit = defineEmits<{
    (e: 'update:open', v: boolean): void
    (e: 'success'): void
  }>()

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const form = reactive({
    voidReason: undefined as number | undefined,
    voidReasonDesc: ''
  })
  const rules: FormRules = {
    voidReason: [{ required: true, message: '请选择作废原因', trigger: 'change' }]
  }

  /** 提交作废：校验通过后调用作废接口 */
  async function handleSubmit() {
    if (props.contractId == null) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await voidContract(props.contractId, {
        voidReason: form.voidReason!,
        voidReasonDesc: form.voidReasonDesc
      })
      ElMessage.success('已作废')
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  /** 关闭抽屉时重置表单 */
  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, { voidReason: undefined, voidReasonDesc: '' })
  }
</script>
