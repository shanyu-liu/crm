<!-- 成本测算弹窗：上传成本测算文件生成新版本，已有版本时即为重新测算 -->
<template>
  <ElDialog v-model="visible" :title="dialogTitle" width="560px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="测算文件" prop="fileName">
        <ElUpload
          :auto-upload="false"
          :limit="1"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          v-model:file-list="fileList"
          accept=".xls,.xlsx,.pdf,.doc,.docx"
        >
          <ElButton :icon="Upload">选择文件</ElButton>
          <template #tip>
            <FileUploadTip accept=".xls,.xlsx,.pdf,.doc,.docx" :max-size-mb="50" />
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
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">提交审批</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import {
    ElMessage,
    type FormInstance,
    type FormRules,
    type UploadFile,
    type UploadUserFile
  } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import { uploadBiddingCostEstimation } from '@/api/bidding'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'

  defineOptions({ name: 'CostEstimationForm' })

  const props = defineProps<{
    open: boolean
    biddingId: number | null
    readonly?: boolean
    /** 是否已存在测算版本：存在时为"重新测算" */
    hasEstimation?: boolean
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const fileList = ref<UploadUserFile[]>([])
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
    const badFormat = !/\.(xlsx?|pdf|docx?)$/i.test(file.name)
    const oversize = !!raw && raw.size > 50 * 1024 * 1024
    if (badFormat || oversize) {
      // 格式与大小分开提示；超限提示与全系统口径一致
      ElMessage.error(
        badFormat ? '仅支持 Excel、PDF、Word 文件' : `文件「${file.name}」超过 50MB，已移除`
      )
      form.fileName = ''
      form.fileSize = 0
      fileList.value = []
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
    if (!props.biddingId || props.readonly || submitLoading.value) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await uploadBiddingCostEstimation(props.biddingId, {
        fileName: form.fileName,
        fileSize: form.fileSize,
        remark: form.remark
      })
      ElMessage.success('成本测算已提交审批，可在工作台查看审批进度')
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
    fileList.value = []
  }
</script>

<style lang="scss" scoped></style>
