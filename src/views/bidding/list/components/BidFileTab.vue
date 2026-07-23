<!-- 投标文件标签页：人工上传投标文件、送审、审核（通过/驳回）、版本与操作日志全留存 -->
<template>
  <div class="bid-file-tab">
    <div class="block-header">
      <span class="block-title">投标文件（{{ files.length }} 个版本）</span>
      <div>
        <ElButton link type="primary" @click="logVisible = true">操作日志</ElButton>
        <ElButton link type="primary" @click="uploadVisible = true">上传投标文件</ElButton>
      </div>
    </div>
    <ElTable :data="files" border size="small" empty-text="暂无投标文件">
      <ElTableColumn prop="fileType" label="文件类型" width="120" />
      <ElTableColumn prop="fileName" label="文件名" min-width="220" show-overflow-tooltip />
      <ElTableColumn prop="version" label="版本" width="70" align="center">
        <template #default="{ row }">V{{ row.version }}</template>
      </ElTableColumn>
      <ElTableColumn prop="reviewStatus" label="审核状态" width="100" align="center">
        <template #default="{ row }">
          <ElTag :type="statusTagMap[row.reviewStatus]" size="small" disable-transitions>
            {{ row.reviewStatus }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="uploader" label="上传人" width="100" />
      <ElTableColumn prop="uploadTime" label="上传时间" width="160" align="center" />
      <ElTableColumn label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <ElButton
            v-if="row.reviewStatus === '草稿' || row.reviewStatus === '已驳回'"
            link
            type="primary"
            @click="handleSubmit(row as BidFile)"
            >送审</ElButton
          >
          <ElButton
            v-if="row.reviewStatus === '待审核'"
            link
            type="success"
            @click="openReview(row as BidFile)"
            >审核</ElButton
          >
          <ElButton link type="primary" @click="handlePreview(row.fileName)">预览</ElButton>
          <ElButton link type="primary" @click="downloadFile(row.fileName)">下载</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>

    <!-- 已驳回文件的审核意见提示 -->
    <ElAlert
      v-if="latestRejected"
      class="reject-alert"
      type="warning"
      :closable="false"
      :title="`最近驳回：${latestRejected.fileType} V${latestRejected.version}`"
      :description="latestRejected.reviewComment"
    />

    <!-- 上传投标文件弹窗 -->
    <ElDialog
      v-model="uploadVisible"
      title="上传投标文件"
      width="580px"
      append-to-body
      @closed="resetUploadForm"
    >
      <ElForm ref="uploadFormRef" :model="uploadForm" :rules="uploadRules" label-width="90px">
        <ElFormItem label="文件类型" prop="fileType">
          <ElSelect v-model="uploadForm.fileType" placeholder="请选择文件类型" style="width: 100%">
            <ElOption v-for="t in FILE_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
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
              <div class="upload-tip">支持 PDF/Word/压缩包，单文件 ≤50MB，每次上传生成新版本</div>
            </template>
          </ElUpload>
        </ElFormItem>
        <ElFormItem label="版本说明">
          <ElInput
            v-model="uploadForm.remark"
            type="textarea"
            :rows="2"
            maxlength="500"
            placeholder="请输入本版本说明"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="uploadVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="uploadSubmitting" @click="handleUpload">上传</ElButton>
      </template>
    </ElDialog>

    <!-- 审核弹窗 -->
    <ElDialog v-model="reviewVisible" title="审核投标文件" width="520px" append-to-body>
      <ElForm ref="reviewFormRef" :model="reviewForm" :rules="reviewRules" label-width="90px">
        <ElFormItem label="审核文件">
          <span>{{ currentFile?.fileType }} V{{ currentFile?.version }}</span>
        </ElFormItem>
        <ElFormItem label="审核结果" prop="pass">
          <ElRadioGroup v-model="reviewForm.pass">
            <ElRadio :value="true">通过</ElRadio>
            <ElRadio :value="false">驳回</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem :label="reviewForm.pass ? '审核意见' : '驳回意见'" prop="comment">
          <ElInput
            v-model="reviewForm.comment"
            type="textarea"
            :rows="3"
            maxlength="500"
            :placeholder="reviewForm.pass ? '可填写审核意见（选填）' : '请填写驳回原因（必填）'"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="reviewVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="reviewSubmitting" @click="handleReview">提交</ElButton>
      </template>
    </ElDialog>

    <!-- 操作日志弹窗 -->
    <ElDialog v-model="logVisible" title="投标文件操作日志" width="640px" append-to-body>
      <ElTimeline v-if="logs.length">
        <ElTimelineItem
          v-for="log in logs"
          :key="log.id"
          :timestamp="log.createTime"
          placement="top"
        >
          <div class="log-item">
            <ElTag :type="actionTagMap[log.action]" size="small" disable-transitions>
              {{ log.action }}
            </ElTag>
            <span class="log-file">{{ log.fileName }}（V{{ log.version }}）</span>
          </div>
          <div class="log-detail">{{ log.detail }}</div>
          <div class="log-operator">操作人：{{ log.operator }}</div>
        </ElTimelineItem>
      </ElTimeline>
      <ElEmpty v-else description="暂无操作日志" :image-size="60" />
    </ElDialog>

    <!-- 文件预览弹窗 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules, type UploadFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import {
    getBidFileList,
    uploadBidFile,
    submitBidFile,
    reviewBidFile,
    getBidFileLogs,
    type BidFile,
    type BidFileLog
  } from '@/api/bidding'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { downloadFile } from '@/utils/fileAsset'

  defineOptions({ name: 'BidFileTab' })

  const props = defineProps<{ biddingId: number | null }>()

  const FILE_TYPES = ['技术标', '商务标', '资格标', '完整投标文件']
  const statusTagMap: Record<string, 'info' | 'warning' | 'success' | 'danger'> = {
    草稿: 'info',
    待审核: 'warning',
    已通过: 'success',
    已驳回: 'danger'
  }
  const actionTagMap: Record<string, 'primary' | 'warning' | 'success' | 'danger'> = {
    上传: 'primary',
    送审: 'warning',
    审核通过: 'success',
    审核驳回: 'danger'
  }

  const files = ref<BidFile[]>([])
  const logs = ref<BidFileLog[]>([])

  // 顶部驳回提示：仅当某文件类型的最新版本仍处于「已驳回」时展示，
  // 已被新版本覆盖（如已通过/待审核）的历史驳回不再提示
  const latestRejected = computed(() => {
    const latestByType = new Map<string, BidFile>()
    // files 已按上传时间倒序，每种类型首次出现即为最新版本
    for (const f of files.value) {
      if (!latestByType.has(f.fileType)) latestByType.set(f.fileType, f)
    }
    return (
      [...latestByType.values()].find(
        (f) => f.reviewStatus === '已驳回' && f.reviewComment
      ) || null
    )
  })

  // 加载本项目投标文件版本列表
  async function loadFiles() {
    if (!props.biddingId) {
      files.value = []
      return
    }
    try {
      const { data } = await getBidFileList(props.biddingId)
      files.value = data || []
    } catch {
      files.value = []
    }
  }

  // 加载操作日志
  async function loadLogs() {
    if (!props.biddingId) return
    try {
      const { data } = await getBidFileLogs(props.biddingId)
      logs.value = data || []
    } catch {
      logs.value = []
    }
  }

  // 上传弹窗
  const uploadVisible = ref(false)
  const uploadSubmitting = ref(false)
  const uploadFormRef = ref<FormInstance>()
  const initialUpload = () => ({ fileType: '', fileName: '', fileSize: 0, remark: '' })
  const uploadForm = reactive(initialUpload())
  const uploadRules: FormRules = {
    fileType: [{ required: true, message: '请选择文件类型', trigger: 'change' }],
    fileName: [{ required: true, message: '请选择文件', trigger: 'change' }]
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
      await uploadBidFile({
        biddingId: props.biddingId,
        fileType: uploadForm.fileType,
        fileName: uploadForm.fileName,
        fileSize: uploadForm.fileSize,
        remark: uploadForm.remark
      })
      ElMessage.success('投标文件上传成功')
      uploadVisible.value = false
      loadFiles()
      loadLogs()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      uploadSubmitting.value = false
    }
  }

  function resetUploadForm() {
    uploadFormRef.value?.resetFields()
    Object.assign(uploadForm, initialUpload())
  }

  // 送审
  async function handleSubmit(row: BidFile) {
    try {
      await submitBidFile(row.id)
      ElMessage.success('已提交审核')
      loadFiles()
      loadLogs()
    } catch (error: any) {
      ElMessage.error(error.message || '送审失败')
    }
  }

  // 审核弹窗
  const reviewVisible = ref(false)
  const reviewSubmitting = ref(false)
  const reviewFormRef = ref<FormInstance>()
  const currentFile = ref<BidFile | null>(null)
  const reviewForm = reactive({ pass: true, comment: '' })
  // 驳回时审核意见必填
  const reviewRules: FormRules = {
    comment: [
      {
        validator: (_rule, value, callback) => {
          if (!reviewForm.pass && !String(value || '').trim()) {
            callback(new Error('驳回时必须填写审核意见'))
          } else {
            callback()
          }
        },
        trigger: 'blur'
      }
    ]
  }

  function openReview(row: BidFile) {
    currentFile.value = row
    reviewForm.pass = true
    reviewForm.comment = ''
    reviewVisible.value = true
  }

  async function handleReview() {
    if (!currentFile.value) return
    try {
      await reviewFormRef.value?.validate()
      reviewSubmitting.value = true
      await reviewBidFile(currentFile.value.id, {
        pass: reviewForm.pass,
        comment: reviewForm.comment
      })
      ElMessage.success(reviewForm.pass ? '审核通过' : '已驳回')
      reviewVisible.value = false
      loadFiles()
      loadLogs()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      reviewSubmitting.value = false
    }
  }

  // 操作日志弹窗
  const logVisible = ref(false)

  // 文件预览
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)
  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  // biddingId 变化时重新拉取文件与日志
  watch(
    () => props.biddingId,
    () => {
      loadFiles()
      loadLogs()
    },
    { immediate: true }
  )

  // 暴露刷新方法供父组件重开同一项目时同步
  defineExpose({ reload: () => {
    loadFiles()
    loadLogs()
  } })
</script>

<style lang="scss" scoped>
  .bid-file-tab {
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
    }

    .reject-alert {
      margin-top: 12px;
    }

    .upload-tip {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    .log-item {
      display: flex;
      align-items: center;
      gap: 8px;

      .log-file {
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }

    .log-detail {
      margin: 4px 0;
      color: var(--el-text-color-regular);
    }

    .log-operator {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }
</style>
