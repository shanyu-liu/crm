<!-- 合同记录录入弹窗：新增发票，由详情抽屉通过 ref 唤起 -->
<template>
  <!-- 新增发票弹窗 -->
  <ElDialog v-model="invoiceVisible" title="新增发票记录" width="480px" @closed="resetInvoiceForm">
    <ElForm ref="invoiceFormRef" :model="invoiceForm" :rules="invoiceRules" label-width="100px">
      <ElFormItem label="发票号码" prop="invoiceNo">
        <ElInput v-model="invoiceForm.invoiceNo" placeholder="请输入发票号码" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="开票金额(万元)" prop="amount">
        <ElInputNumber
          v-model="invoiceForm.amount"
          :min="0"
          :precision="2"
          placeholder="万元"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="开票日期" prop="invoiceDate">
        <ElDatePicker
          v-model="invoiceForm.invoiceDate"
          type="date"
          placeholder="请选择开票日期"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="税率" prop="taxRate">
        <ElInputNumber
          v-model="invoiceForm.taxRate"
          :min="0"
          :max="1"
          :step="0.01"
          :precision="2"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="备注">
        <ElInput v-model="invoiceForm.remark" type="textarea" :rows="2" maxlength="200" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="invoiceVisible = false">取消</ElButton>
      <ElButton type="primary" :loading="invoiceLoading" @click="handleAddInvoice">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addInvoice } from '@/api/contract'

  defineOptions({ name: 'ContractRecordDialogs' })

  const props = defineProps<{ contractId: number | null }>()
  // 发票新增后触发 refresh，父级重新加载详情
  const emit = defineEmits<{ (e: 'refresh'): void }>()

  // 发票
  const invoiceVisible = ref(false)
  const invoiceLoading = ref(false)
  const invoiceFormRef = ref<FormInstance>()
  const invoiceForm = reactive({
    invoiceNo: '',
    amount: undefined as number | undefined,
    invoiceDate: '',
    taxRate: 0.06,
    remark: ''
  })
  const invoiceRules: FormRules = {
    invoiceNo: [{ required: true, message: '请输入发票号码', trigger: 'blur' }],
    amount: [{ required: true, message: '请输入开票金额', trigger: 'blur' }],
    invoiceDate: [{ required: true, message: '请选择开票日期', trigger: 'change' }],
    taxRate: [{ required: true, message: '请输入税率', trigger: 'blur' }]
  }

  /** 打开新增发票弹窗 */
  function openInvoice() {
    invoiceVisible.value = true
  }

  async function handleAddInvoice() {
    if (!props.contractId) return
    try {
      await invoiceFormRef.value?.validate()
      invoiceLoading.value = true
      await addInvoice({ contractId: props.contractId, ...invoiceForm })
      ElMessage.success('发票记录已添加')
      invoiceVisible.value = false
      emit('refresh')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      invoiceLoading.value = false
    }
  }

  function resetInvoiceForm() {
    invoiceFormRef.value?.resetFields()
    Object.assign(invoiceForm, {
      invoiceNo: '',
      amount: undefined,
      invoiceDate: '',
      taxRate: 0.06,
      remark: ''
    })
  }

  defineExpose({ openInvoice })
</script>
