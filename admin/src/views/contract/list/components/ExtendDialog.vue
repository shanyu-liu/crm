<!-- 无合同顺延弹窗：针对指定合同口头约定顺延，仅更新到期日期，提交后进入审批流程 -->
<template>
  <ElDialog v-model="visible" title="发起顺延" width="560px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
      <ElFormItem label="原合同">
        <span class="preset-contract">{{ contractCode }} {{ contractName }}</span>
      </ElFormItem>
      <ElFormItem label="顺延到期日期" prop="newExpiryDate">
        <ElDatePicker
          v-model="form.newExpiryDate"
          type="date"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="顺延原因" prop="note">
        <ElInput
          v-model="form.note"
          type="textarea"
          :rows="4"
          maxlength="500"
          show-word-limit
          placeholder="请填写顺延原因（10-500字）"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交审批</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { extendContract } from '@/api/contractFlow'

  defineOptions({ name: 'ExtendDialog' })

  const props = defineProps<{
    open: boolean
    /** 预置原合同信息（由合同详情页传入） */
    contractId: number
    contractCode: string
    contractName: string
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()

  const initialForm = () => ({
    newExpiryDate: '',
    note: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    newExpiryDate: [{ required: true, message: '请选择顺延到期日期', trigger: 'change' }],
    note: [
      { required: true, message: '请填写顺延原因', trigger: 'blur' },
      { min: 10, message: '顺延原因至少 10 个字', trigger: 'blur' }
    ]
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitting.value = true
      await extendContract({
        contractId: props.contractId,
        newExpiryDate: form.newExpiryDate,
        note: form.note,
        contractCode: props.contractCode,
        contractName: props.contractName
      })
      ElMessage.success('顺延申请已提交审批')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>

<style lang="scss" scoped>
  .preset-contract {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
