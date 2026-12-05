<!-- 单文件上传字段：原型阶段不做真实传输，仅记录所选文件名（值仍为字符串，兼容存量数据） -->
<template>
  <div class="file-upload-field">
    <ElUpload
      v-model:file-list="fileList"
      :auto-upload="false"
      :accept="acceptExts"
      :limit="1"
      :disabled="disabled"
      :on-change="handleChange"
      :on-remove="handleRemove"
      :on-exceed="handleExceed"
    >
      <ElButton :icon="Upload" :disabled="disabled">{{
        modelValue ? '重新选择' : '选择文件'
      }}</ElButton>
      <template #tip>
        <FileUploadTip :accept="acceptExts" :max-size-mb="50" />
      </template>
    </ElUpload>
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage, type UploadFile, type UploadRawFile, type UploadUserFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'

  defineOptions({ name: 'FileUploadField' })

  const props = defineProps<{
    modelValue?: string
    /** 支持的文件类型说明文本，如「PDF/图片」「pdf/word/excel」，同时据此限定可选扩展名 */
    accept?: string
    disabled?: boolean
  }>()

  const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

  // 单文件大小上限 50MB
  const MAX_SIZE = 50 * 1024 * 1024

  // 类型说明关键字 → 扩展名
  const EXT_MAP: Record<string, string> = {
    pdf: '.pdf',
    word: '.doc,.docx',
    excel: '.xls,.xlsx',
    图片: '.png,.jpg,.jpeg'
  }

  /** 由类型说明文本推导 ElUpload 的 accept；无法识别时不限制 */
  const acceptExts = computed(() => {
    const keys = (props.accept || '').toLowerCase().split('/')
    const exts = keys.map((k) => EXT_MAP[k.trim()]).filter(Boolean)
    return exts.length ? exts.join(',') : undefined
  })

  const fileList = ref<UploadUserFile[]>([])

  /** 由文件名重建已选列表（编辑回填存量数据、拒收超限文件后复位都走这里） */
  function rebuild(name?: string) {
    fileList.value = name ? [{ name, status: 'success', uid: Date.now() }] : []
  }

  watch(() => props.modelValue, rebuild, { immediate: true })

  /** 校验大小后记录文件名；超限则丢弃并恢复原文件 */
  function pick(file: UploadRawFile | undefined, name: string) {
    if (file && file.size > MAX_SIZE) {
      ElMessage.error(`文件「${name}」超过 50MB，请重新选择`)
      rebuild(props.modelValue)
      return
    }
    // 同名重选时 modelValue 不变、watch 不触发，这里主动重建保持单文件
    rebuild(name)
    emit('update:modelValue', name)
  }

  function handleChange(file: UploadFile) {
    pick(file.raw, file.name)
  }

  function handleRemove() {
    rebuild('')
    emit('update:modelValue', '')
  }

  // 已有文件时再选：直接替换
  function handleExceed(files: File[]) {
    const f = files[0]
    if (f) pick(f as UploadRawFile, f.name)
  }
</script>

<style lang="scss" scoped>
  .file-upload-field {
    width: 100%;
  }
</style>
