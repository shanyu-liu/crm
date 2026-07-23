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

    <ElForm ref="formRef" :model="form" :rules="rules" label-width="130px" class="ext-form">
      <ElFormItem label="申请延期后到期日" prop="newDueDate">
        <ElDatePicker
          v-model="form.newDueDate"
          type="date"
          value-format="YYYY-MM-DD"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="延期原因" prop="reason">
        <ElInput
          v-model="form.reason"
          type="textarea"
          :rows="3"
          maxlength="1000"
          show-word-limit
          placeholder="请填写延期原因"
        />
      </ElFormItem>
    </ElForm>

    <!-- 历史延期记录 -->
    <div class="history-title">历史延期记录</div>
    <ElTable :data="history" size="small" border empty-text="暂无延期记录">
      <ElTableColumn prop="newDueDate" label="申请延期后到期日" width="150" align="center" />
      <ElTableColumn prop="reason" label="延期原因" min-width="180" show-overflow-tooltip />
      <ElTableColumn prop="status" label="状态" width="90" align="center">
        <template #default="{ row }">
          <ElTag :type="statusTag(row.status)" size="small" disable-transitions>{{
            row.status
          }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="applyTime" label="申请时间" width="160" align="center" />
    </ElTable>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交申请</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addExtension,
    getExtensionList,
    type BiddingFee,
    type FeeExtension
  } from '@/api/biddingFee'

  defineOptions({ name: 'ExtensionDialog' })

  const props = defineProps<{ open: boolean; fee: BiddingFee | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const history = ref<FeeExtension[]>([])

  const form = reactive({ newDueDate: '', reason: '' })
  const rules: FormRules = {
    newDueDate: [{ required: true, message: '请选择延期后到期日期', trigger: 'change' }],
    reason: [{ required: true, message: '请填写延期原因', trigger: 'blur' }]
  }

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
    if (!props.fee) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await addExtension({ feeId: props.fee.id, newDueDate: form.newDueDate, reason: form.reason })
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
    formRef.value?.resetFields()
    Object.assign(form, { newDueDate: '', reason: '' })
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
