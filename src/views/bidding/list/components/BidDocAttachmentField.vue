<!-- 标书附件上传字段：支持多附件，原型阶段仅记录文件名与大小，可预览/下载 -->
<template>
  <div class="bid-doc-attachment-field">
    <ElUpload
      v-model:file-list="innerFiles"
      :auto-upload="false"
      :accept="accept"
      multiple
      :on-change="handleChange"
      :on-remove="handleRemove"
    >
      <ElButton :icon="Upload">选择文件</ElButton>
      <template #tip>
        <div class="upload-tip">支持 PDF/Word/Excel/图片/压缩包，单文件 ≤50MB，可多选</div>
      </template>
    </ElUpload>
  </div>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, type UploadUserFile, type UploadFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import type { BidDocAttachment } from '@/api/bidDocument'

  defineOptions({ name: 'BidDocAttachmentField' })

  const props = withDefaults(
    defineProps<{
      modelValue?: BidDocAttachment[]
      /** 接受的文件类型 */
      accept?: string
    }>(),
    { modelValue: () => [], accept: '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar' }
  )
  const emit = defineEmits<{ 'update:modelValue': [value: BidDocAttachment[]] }>()

  // 单文件大小上限 50MB
  const MAX_SIZE = 50 * 1024 * 1024

  // ElUpload 内部文件列表（附件存 KB，转字节供 ElUpload 显示）
  const innerFiles = ref<UploadUserFile[]>([])
  // 标记本次 modelValue 变化由自身 emit 触发，避免回写导致列表重建闪烁
  let selfEmit = false

  /** 由 modelValue 重建 ElUpload 列表 */
  function rebuild(list: BidDocAttachment[]) {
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

  watch(
    () => props.modelValue,
    (val) => {
      // 自身 emit 引发的回写跳过重建，仅复位标记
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
  .bid-doc-attachment-field {
    width: 100%;

    .upload-tip {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }
  }
</style>
