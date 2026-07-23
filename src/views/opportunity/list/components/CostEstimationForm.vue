<!-- 成本测算弹窗：上传成本测算文件生成新版本，已有版本时即为重新测算 -->
<template>
  <ElDialog v-model="visible" :title="dialogTitle" width="560px" class="annot-oppo-list-action-cost-estimate" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="测算文件" prop="fileName">
        <ElUpload
          :auto-upload="false"
          :limit="1"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          accept=".xls,.xlsx,.pdf,.doc,.docx"
        >
          <ElButton :icon="Upload">选择文件</ElButton>
          <template #tip>
            <div class="upload-tip">支持 Excel/PDF/Word，单文件 ≤50MB</div>
          </template>
        </ElUpload>
      </ElFormItem>
      <ElFormItem label="版本说明">
        <ElInput
          v-model="form.remark"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          placeholder="本次测算依据和说明"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules, type UploadFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import { uploadCostEstimation } from '@/api/opportunity'

  defineOptions({ name: 'CostEstimationForm' })

  const props = defineProps<{
    open: boolean
    opportunityId: number | null
    /** 是否已存在测算版本：存在时为"重新测算" */
    hasEstimation?: boolean
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = () => ({ fileName: '', fileSize: 0, remark: '' })
  const form = reactive(initialForm())

  // 已有测算版本时为"重新测算"，否则为"发起测算"
  const dialogTitle = computed(() => (props.hasEstimation ? '重新测算' : '发起测算'))

  const formRules: FormRules = {
    fileName: [{ required: true, message: '请上传成本测算文件', trigger: 'change' }]
  }

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  /** 选择文件：校验大小并记录文件名与大小（KB） */
  function handleFileChange(file: UploadFile) {
    const raw = file.raw
    if (raw && raw.size > 50 * 1024 * 1024) {
      ElMessage.error('文件大小不得超过50MB')
      form.fileName = ''
      form.fileSize = 0
      return
    }
    form.fileName = file.name
    form.fileSize = Math.round((file.size || 0) / 1024)
  }

  function handleFileRemove() {
    form.fileName = ''
    form.fileSize = 0
  }

  async function handleSubmit() {
    if (!props.opportunityId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await uploadCostEstimation(props.opportunityId, {
        fileName: form.fileName,
        fileSize: form.fileSize,
        remark: form.remark
      })
      ElMessage.success(props.hasEstimation ? '新版本已上传' : '成本测算已提交')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>

<style lang="scss" scoped>
  .upload-tip {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
</style>
