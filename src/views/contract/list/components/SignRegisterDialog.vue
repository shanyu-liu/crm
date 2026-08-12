<!-- 登记正式合同签订弹窗：无合同报备起拟合同补齐正式合同，填写签订日期后置为已签订 -->
<template>
  <ElDialog
    v-model="visible"
    title="登记正式合同签订"
    width="460px"
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <ElAlert
      type="info"
      :closable="false"
      show-icon
      title="该合同为无合同报备起拟，登记正式合同签订后签订状态将变为「已签订」"
      class="tip"
    />
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px" class="sign-form">
      <ElFormItem label="合同名称">
        <span class="readonly-text">{{ contractName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="签订日期" prop="signDate">
        <ElDatePicker
          v-model="form.signDate"
          type="date"
          placeholder="请选择正式合同签订日期"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确认登记</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { registerContractSign } from '@/api/contract'

  defineOptions({ name: 'SignRegisterDialog' })

  const props = defineProps<{
    open: boolean
    contractId: number | null
    contractName?: string
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  watch(
    () => props.open,
    (val) => {
      visible.value = val
    }
  )
  watch(visible, (val) => emit('update:open', val))

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const form = reactive({ signDate: '' })

  const rules: FormRules = {
    signDate: [{ required: true, message: '请选择正式合同签订日期', trigger: 'change' }]
  }

  async function handleSubmit() {
    if (!props.contractId) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await registerContractSign(props.contractId, { signDate: form.signDate })
      ElMessage.success('正式合同签订已登记')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  // 关闭后重置表单，避免下次打开残留
  function handleClosed() {
    formRef.value?.resetFields()
    form.signDate = ''
  }
</script>

<style lang="scss" scoped>
  .tip {
    margin-bottom: 16px;
  }

  .sign-form {
    .readonly-text {
      color: var(--el-text-color-regular);
    }
  }
</style>
