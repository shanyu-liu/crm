<!-- 招标文件标签页：上传招标文件并OCR识别、文件列表预览/下载，数据按当前项目过滤 -->
<template>
  <div class="document-tab">
    <div class="block-header">
      <span class="block-title">招标文件</span>
      <!-- 右侧操作区：父组件通过 header-extra 插槽注入「操作日志」，与上传按钮同行横排 -->
      <div class="header-actions">
        <slot name="header-extra" />
        <ElButton link type="primary" @click="uploadVisible = true">上传招标文件</ElButton>
      </div>
    </div>
    <!-- 招标文件表：列走配置驱动,ocrConfidence派生百分比走插槽,操作走#actions -->
    <DynamicTable
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="document_column"
      :data="documents as unknown as Record<string, unknown>[]"
      size="small"
      :stripe="false"
      :action-width="120"
      empty-text="暂无招标文件"
    >
      <template #col:ocrConfidence="{ row }">{{ ((row.ocrConfidence as number) * 100).toFixed(0) }}%</template>
      <template #actions="{ row }">
        <ElButton
          v-if="isPreviewable(row.fileName as string)"
          link
          type="primary"
          @click="handlePreview(row.fileName as string)"
          >预览</ElButton
        >
        <ElButton link type="primary" @click="downloadFile(row.fileName as string)">下载</ElButton>
      </template>
    </DynamicTable>

    <!-- 文件预览弹窗 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />

    <!-- 上传招标文件弹窗：锁定当前项目 -->
    <ElDialog
      v-model="uploadVisible"
      title="上传招标文件"
      width="580px"
      append-to-body
      @closed="resetUploadForm"
    >
      <ElForm ref="uploadFormRef" :model="uploadForm" :rules="uploadRules" label-width="100px">
        <ElFormItem label="文件类型" prop="docType">
          <ElSelect fit-input-width filterable v-model="uploadForm.docType" placeholder="请选择文件类型" style="width: 100%">
            <ElOption v-for="t in DOC_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="文件说明">
          <ElInput
            v-model="uploadForm.description"
            type="textarea"
            :rows="2"
            maxlength="500"
            placeholder="请输入文件说明"
          />
        </ElFormItem>
        <!-- 附件字段放在表单最下方 -->
        <ElFormItem label="文件" prop="fileName">
          <ElUpload
            :auto-upload="false"
            :limit="1"
            :on-change="handleFileChange"
            :on-remove="handleFileRemove"
            accept=".pdf,.doc,.docx,.zip,.rar"
          >
            <ElButton :icon="Upload">选择文件</ElButton>
            <template #tip>
              <div class="upload-tip">支持 PDF/Word/压缩包，单文件 ≤50MB，上传后自动OCR识别</div>
            </template>
          </ElUpload>
        </ElFormItem>
        <!-- OCR 识别结果展示 -->
        <ElAlert
          v-if="ocrResult"
          title="OCR识别结果（置信度<80%字段请人工复核）"
          type="info"
          :closable="false"
          class="ocr-alert"
        >
          <ul class="ocr-list">
            <li>招标单位：{{ ocrResult.bidUnit }}</li>
            <li>项目金额：{{ ocrResult.amount }} 万元</li>
            <li>投标截止：{{ ocrResult.bidDeadline }}</li>
            <li>开标时间：{{ ocrResult.openTime }}</li>
            <li>保证金：{{ ocrResult.bondAmount }} 万元</li>
            <li>识别置信度：{{ (ocrResult.confidence * 100).toFixed(0) }}%</li>
          </ul>
        </ElAlert>
      </ElForm>
      <template #footer>
        <ElButton @click="uploadVisible = false">关闭</ElButton>
        <ElButton type="primary" :loading="uploadSubmitting" @click="handleUpload"
          >上传并识别</ElButton
        >
      </template>
    </ElDialog>
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules, type UploadFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import { getDocumentList, uploadDocument, type BiddingDocument } from '@/api/bidding'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'DocumentTab' })

  const props = defineProps<{ biddingId: number | null }>()
  // 向父级上报招标文件条数，供详情抽屉 Tab 标题显示括号数字
  const emit = defineEmits<{ 'count-change': [count: number] }>()

  const documents = ref<BiddingDocument[]>([])

  // 文件预览
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)

  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  // 上传表单
  const DOC_TYPES = ['招标公告', '招标文件', '补充文件', '答疑文件']
  const uploadVisible = ref(false)
  const uploadSubmitting = ref(false)
  const uploadFormRef = ref<FormInstance>()
  const ocrResult = ref<Record<string, any> | null>(null)
  const initialUpload = () => ({ docType: '', fileName: '', fileSize: 0, description: '' })
  const uploadForm = reactive(initialUpload())
  const uploadRules: FormRules = {
    docType: [{ required: true, message: '请选择文件类型', trigger: 'change' }],
    fileName: [{ required: true, message: '请选择文件', trigger: 'change' }]
  }

  // 加载本项目招标文件列表
  async function loadDocuments() {
    if (!props.biddingId) {
      documents.value = []
      return
    }
    try {
      const { data } = await getDocumentList(props.biddingId)
      documents.value = data || []
    } catch {
      documents.value = []
    }
  }

  function handleFileChange(file: UploadFile) {
    const raw = file.raw
    if (raw && raw.size > 50 * 1024 * 1024) {
      ElMessage.error('文件大小不得超过50MB')
      uploadForm.fileName = ''
      return
    }
    uploadForm.fileName = file.name
    uploadForm.fileSize = Math.round((file.size || 0) / 1024)
  }

  function handleFileRemove() {
    uploadForm.fileName = ''
    uploadForm.fileSize = 0
  }

  async function handleUpload() {
    if (!props.biddingId) return
    try {
      await uploadFormRef.value?.validate()
      uploadSubmitting.value = true
      const { data } = await uploadDocument({
        biddingId: props.biddingId,
        docType: uploadForm.docType,
        fileName: uploadForm.fileName,
        fileSize: uploadForm.fileSize,
        description: uploadForm.description
      })
      ocrResult.value = data?.ocrResult || null
      ElMessage.success('文件上传成功，OCR识别完成')
      loadDocuments()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      uploadSubmitting.value = false
    }
  }

  function resetUploadForm() {
    uploadFormRef.value?.resetFields()
    Object.assign(uploadForm, initialUpload())
    ocrResult.value = null
  }

  // biddingId 变化时（切换项目/打开详情）重新拉取文件列表
  watch(() => props.biddingId, loadDocuments, { immediate: true })

  // 列表条数变化时上报父级（Tab 标题括号数字）
  watch(
    () => documents.value.length,
    (count) => emit('count-change', count),
    { immediate: true }
  )

  // 暴露刷新方法，供父组件在重新加载详情时主动同步
  defineExpose({ reload: loadDocuments })
</script>

<style lang="scss" scoped>
  .document-tab {
    .block-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;

      .block-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      // 右侧操作按钮横排容器
      .header-actions {
        display: flex;
        align-items: center;
      }
    }

    .upload-tip {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    .ocr-alert {
      margin-top: 12px;

      .ocr-list {
        margin: 8px 0 0;
        padding-left: 18px;
        line-height: 1.8;
      }
    }
  }
</style>
