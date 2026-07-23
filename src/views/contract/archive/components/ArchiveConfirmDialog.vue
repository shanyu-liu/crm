<!-- 归档确认弹窗：档案管理员收到纸质合同后确认归档，录入档案编号与存放位置 -->
<template>
  <ElDialog v-model="visible" title="归档确认" width="560px" @closed="handleClosed">
    <ElDescriptions v-if="record" :column="2" border size="small" class="rec-info">
      <ElDescriptionsItem label="合同编号">{{ record.contractCode }}</ElDescriptionsItem>
      <ElDescriptionsItem label="纸质份数">{{ record.paperCount }}</ElDescriptionsItem>
      <ElDescriptionsItem label="合同名称" :span="2">{{ record.contractName }}</ElDescriptionsItem>
    </ElDescriptions>
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px" class="confirm-form">
      <ElFormItem label="实际接收份数" prop="receivedCount">
        <ElInputNumber v-model="form.receivedCount" :min="0" :max="99" style="width: 100%" />
      </ElFormItem>
      <ElFormItem label="档案编号" prop="archiveNo">
        <ElInput v-model="form.archiveNo" maxlength="50" placeholder="请输入归档后的档案编号" />
      </ElFormItem>
      <ElFormItem label="存放位置" prop="location">
        <ElInput v-model="form.location" maxlength="100" placeholder="请输入档案存放位置" />
      </ElFormItem>
      <ElFormItem label="归档备注">
        <ElInput
          v-model="form.archiveNote"
          type="textarea"
          :rows="3"
          maxlength="500"
          placeholder="选填归档备注"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确认归档</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { confirmArchive, type ArchiveRecord } from '@/api/contractFlow'

  defineOptions({ name: 'ArchiveConfirmDialog' })

  const props = defineProps<{ open: boolean; record: ArchiveRecord | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()

  const initialForm = () => ({
    receivedCount: 1,
    archiveNo: '',
    location: '',
    archiveNote: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    receivedCount: [{ required: true, message: '请输入实际接收份数', trigger: 'blur' }],
    archiveNo: [{ required: true, message: '请输入档案编号', trigger: 'blur' }],
    location: [{ required: true, message: '请输入存放位置', trigger: 'blur' }]
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val && props.record) {
        form.receivedCount = props.record.paperCount
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    if (!props.record) return
    try {
      await formRef.value?.validate()
      submitting.value = true
      await confirmArchive(props.record.id, {
        receivedCount: form.receivedCount,
        archiveNo: form.archiveNo,
        location: form.location,
        archiveNote: form.archiveNote || undefined
      })
      ElMessage.success('归档成功')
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
  .rec-info {
    margin-bottom: 16px;
  }
</style>
