<!-- 有合同续签弹窗：针对指定合同上传新合同文件，提交后进入合同审批流程 -->
<template>
  <ElDialog v-model="visible" title="发起续签" width="580px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
      <ElFormItem label="原合同">
        <span class="preset-contract">{{ contractCode }} {{ contractName }}</span>
      </ElFormItem>
      <ElFormItem label="续签合同名称" prop="newName">
        <ElInput
          v-model="form.newName"
          maxlength="100"
          placeholder="请输入续签合同名称（2-100字）"
        />
      </ElFormItem>
      <ElFormItem label="续签合同金额(万元)">
        <ElInputNumber
          v-model="form.newAmount"
          :min="0"
          :precision="2"
          :controls="false"
          style="width: 100%"
        />
        <span class="unit-tip">万元，无变化可不填</span>
      </ElFormItem>
      <ElFormItem label="续签到期日期" prop="newExpiryDate">
        <ElDatePicker
          v-model="form.newExpiryDate"
          type="date"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="续签合同文件" prop="contractFile">
        <ElInput
          v-model="form.contractFile"
          placeholder="请输入续签合同文件名（PDF/Word）"
          clearable
        >
          <template #prepend
            ><ElIcon><Document /></ElIcon
          ></template>
        </ElInput>
      </ElFormItem>
      <ElFormItem label="续签说明">
        <ElInput
          v-model="form.note"
          type="textarea"
          :rows="3"
          maxlength="500"
          placeholder="选填续签说明"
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
  import { Document } from '@element-plus/icons-vue'
  import { renewContract } from '@/api/contractFlow'

  defineOptions({ name: 'RenewDialog' })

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
    newName: '',
    newAmount: undefined as number | undefined,
    newExpiryDate: '',
    contractFile: '',
    note: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    newName: [{ required: true, message: '请输入续签合同名称', trigger: 'blur' }],
    newExpiryDate: [{ required: true, message: '请选择续签到期日期', trigger: 'change' }],
    contractFile: [{ required: true, message: '请上传续签合同文件', trigger: 'blur' }]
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
      await renewContract({
        contractId: props.contractId,
        newName: form.newName,
        newAmount: form.newAmount,
        newExpiryDate: form.newExpiryDate,
        contractFile: form.contractFile,
        note: form.note || undefined,
        contractCode: props.contractCode,
        contractName: props.contractName
      })
      ElMessage.success('续签合同已提交审批')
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

  .unit-tip {
    margin-left: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
</style>
