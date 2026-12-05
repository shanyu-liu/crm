import { ref } from 'vue'
import { downloadFile, isPreviewable } from '@/utils/fileAsset'

/**
 * 附件预览状态：可预览类型打开 FilePreviewDialog，压缩包等不可预览类型直接下载
 * 配合 `<FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />` 使用
 */
export function useFilePreview() {
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)

  /** 预览指定文件名 */
  function openFilePreview(fileName?: string) {
    if (!fileName) return
    if (!isPreviewable(fileName)) {
      downloadFile(fileName)
      return
    }
    previewFile.value = fileName
    previewVisible.value = true
  }

  return { previewVisible, previewFile, openFilePreview }
}
