<!-- 客户附件上传字段：支持多附件，点文件名可预览，原型阶段仅记录文件名与大小 -->
<template>
  <div class="customer-attachment-field">
    <ElUpload
      v-model:file-list="innerFiles"
      :auto-upload="false"
      :accept="accept"
      multiple
      :on-change="handleChange"
      :on-remove="handleRemove"
      :on-preview="handlePreview"
    >
      <ElButton :icon="Upload">选择文件</ElButton>
      <template #tip>
        <FileUploadTip :accept="accept" multiple :note="tip" />
      </template>
    </ElUpload>
    <!-- 点文件名预览：可预览类型弹窗，压缩包等不可预览的直接下载 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
  </div>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, type UploadUserFile, type UploadFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import type { CustomerAttachment } from '@/api/customer'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'

  defineOptions({ name: 'CustomerAttachmentField' })

  const props = withDefaults(
    defineProps<{
      modelValue?: CustomerAttachment[]
      accept?: string
      /** 保留旧参数兼容调用方，格式提示统一由 FileUploadTip 生成 */
      tip?: string
    }>(),
    {
      modelValue: () => [],
      accept: '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar',
      tip: ''
    }
  )
  const emit = defineEmits<{ 'update:modelValue': [value: CustomerAttachment[]] }>()

  // 单文件大小上限 50MB
  const MAX_SIZE = 50 * 1024 * 1024

  const innerFiles = ref<UploadUserFile[]>([])
  // 标记本次 modelValue 变化由自身 emit 触发，避免回写导致列表重建闪烁
  let selfEmit = false

  /** 由 modelValue 重建 ElUpload 列表 */
  function rebuild(list: CustomerAttachment[]) {
    innerFiles.value = list.map((f, i) => ({
      name: f.name,
      size: (f.size || 0) * 1024,
      uid: Date.now() + i,
      status: 'success'
    })) as UploadUserFile[]
  }

  /** 将当前 ElUpload 列表映射为附件数组并上抛 */
  function sync() {
    selfEmit = true
    emit(
      'update:modelValue',
      innerFiles.value.map((f) => ({
        name: f.name,
        size: Math.round((f.size || 0) / 1024)
      }))
    )
  }

  function handleChange(file: UploadFile) {
    if (file.raw && file.raw.size > MAX_SIZE) {
      ElMessage.error(`文件「${file.name}」超过 50MB，已移除`)
      innerFiles.value = innerFiles.value.filter((f) => f.uid !== file.uid)
    }
    sync()
  }

  function handleRemove() {
    sync()
  }

  // 预览弹窗状态
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)

  function handlePreview(file: UploadFile) {
    if (!isPreviewable(file.name)) {
      downloadFile(file.name)
      return
    }
    previewFile.value = file.name
    previewVisible.value = true
  }

  watch(
    () => props.modelValue,
    (val) => {
      if (selfEmit) {
        selfEmit = false
        return
      }
      rebuild(val || [])
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .customer-attachment-field {
    width: 100%;
  }
</style>
