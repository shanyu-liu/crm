<!-- 招标文件标签页：上传招标文件、文件列表预览/下载，数据按当前项目过滤 -->
<template>
  <div class="document-tab">
    <div class="block-header">
      <span class="block-title">招标文件</span>
      <!-- 右侧操作区：父组件通过 header-extra 插槽注入「操作日志」，排在上传按钮之后 -->
      <div class="header-actions">
        <!-- 作废项目为归档只读视图：收掉上传入口 -->
        <ElButton v-if="!readonly" link type="primary" @click="openUpload">上传招标文件</ElButton>
        <slot name="header-extra" />
      </div>
    </div>
    <!-- 招标文件表：列走配置驱动,操作走#actions -->
    <DynamicTable
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="document_column"
      :data="documents as unknown as Record<string, unknown>[]"
      size="small"
      :stripe="false"
      :action-width="160"
      empty-text="暂无招标文件"
    >
      <!-- 作废状态：读取时按作废申请派生 -->
      <template #col:voidStatus="{ row }">
        <VoidStatusTag :status="row.voidStatus as string" />
      </template>
      <template #actions="{ row }">
        <ElButton
          v-if="isPreviewable(row.fileName as string)"
          link
          type="primary"
          @click="handlePreview(row.fileName as string)"
          >预览</ElButton
        >
        <ElButton link type="primary" @click="downloadFile(row.fileName as string)">下载</ElButton>
        <!-- 作废（需审批，不提供删除）：正常文件发起申请；审批由审批人在工作台审批中心处理。作废项目只读收掉 -->
        <template v-if="!readonly">
          <ElButton
            v-if="row.voidStatus === '正常' || !row.voidStatus"
            link
            type="danger"
            @click="openVoid(row)"
            >作废</ElButton
          >
        </template>
      </template>
    </DynamicTable>

    <!-- 作废申请弹窗 -->
    <VoidApprovalDialog
      v-model="voidVisible"
      target-type="document"
      :target-id="voidDoc?.id ?? null"
      :target-label="voidDoc ? `${voidDoc.docType}「${voidDoc.fileName}」` : ''"
      hint="作废后若为最新一份文件，项目的投标截止/开标/公告发布时间将回退到上一份有效文件"
      @success="onDocChanged"
    />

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
      <ElForm ref="uploadFormRef" :model="uploadForm" :rules="uploadRules" label-width="112px">
        <ElFormItem label="文件类型" prop="docType">
          <ElSelect
            fit-input-width
            filterable
            v-model="uploadForm.docType"
            placeholder="请选择文件类型"
            style="width: 100%"
          >
            <ElOption v-for="t in DOC_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <!-- 项目时间信息取自招标文件，随文件一并填写并回写项目。
             开标时间只在基本信息里完善，此处不录入 -->
        <ElFormItem label="投标截止时间" prop="bidDeadline">
          <ElDatePicker
            v-model="uploadForm.bidDeadline"
            type="datetime"
            placeholder="请选择投标截止时间"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="公告发布时间">
          <ElDatePicker
            v-model="uploadForm.announceTime"
            type="date"
            placeholder="请选择公告发布时间"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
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
            ref="uploadRef"
            :auto-upload="false"
            :limit="1"
            :on-change="handleFileChange"
            :on-remove="handleFileRemove"
            accept=".pdf,.doc,.docx,.zip,.rar"
          >
            <ElButton :icon="Upload">选择文件</ElButton>
            <template #tip>
              <FileUploadTip accept=".pdf,.doc,.docx,.zip,.rar" />
            </template>
          </ElUpload>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="uploadVisible = false">关闭</ElButton>
        <ElButton type="primary" :loading="uploadSubmitting" @click="handleUpload"
          >上传文件</ElButton
        >
      </template>
    </ElDialog>
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import {
    ElMessage,
    type FormInstance,
    type FormRules,
    type UploadFile,
    type UploadInstance
  } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import { getDocumentList, uploadDocument, type BiddingDocument } from '@/api/bidding'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import VoidApprovalDialog from './VoidApprovalDialog.vue'
  import VoidStatusTag from './VoidStatusTag.vue'

  defineOptions({ name: 'DocumentTab' })

  // readonly：只读模式（项目作废），收掉上传入口
  const props = withDefaults(defineProps<{ biddingId: number | null; readonly?: boolean }>(), {
    readonly: false
  })
  // count-change：上报招标文件条数，供详情抽屉 Tab 标题显示括号数字
  // bidding-updated：上传时回写了项目时间字段，通知父级重新加载详情
  const emit = defineEmits<{ 'count-change': [count: number]; 'bidding-updated': [] }>()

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
  // 文件选择控件自带已选列表，resetFields 清不到，关闭时需单独清空
  const uploadRef = ref<UploadInstance>()
  const initialUpload = () => ({
    docType: '',
    fileName: '',
    fileSize: 0,
    description: '',
    bidDeadline: '',
    announceTime: ''
  })
  const uploadForm = reactive(initialUpload())
  // 投标截止时间必填：任何状态都可修改（不再按投标进度冻结）
  const uploadRules = computed<FormRules>(() => ({
    docType: [{ required: true, message: '请选择文件类型', trigger: 'change' }],
    fileName: [{ required: true, message: '请选择文件', trigger: 'change' }],
    bidDeadline: [{ required: true, message: '请选择投标截止时间', trigger: 'change' }]
  }))

  /** 打开上传弹窗：两个时间字段不预填，每份文件按自身内容录入 */
  function openUpload() {
    uploadForm.bidDeadline = ''
    uploadForm.announceTime = ''
    uploadVisible.value = true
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
      ElMessage.error(`文件「${file.name}」超过 50MB，已移除`)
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
      await uploadDocument({
        biddingId: props.biddingId,
        docType: uploadForm.docType,
        fileName: uploadForm.fileName,
        fileSize: uploadForm.fileSize,
        description: uploadForm.description,
        bidDeadline: uploadForm.bidDeadline,
        // 公告发布时间不再预填，留空则不传、沿用项目已有值（不传以免清掉）
        ...(uploadForm.announceTime ? { announceTime: uploadForm.announceTime } : {})
      })
      ElMessage.success('文件上传成功')
      // 成功即关闭（@closed 会重置表单），避免连点重复上传
      uploadVisible.value = false
      loadDocuments()
      emit('bidding-updated')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      uploadSubmitting.value = false
    }
  }

  // 作废申请弹窗（审批在工作台审批中心处理）
  const voidVisible = ref(false)
  const voidDoc = ref<BiddingDocument | null>(null)

  function openVoid(row: Record<string, unknown>) {
    voidDoc.value = row as unknown as BiddingDocument
    voidVisible.value = true
  }

  /** 作废申请提交后会新增审批流程、文件转为作废审批中，故刷新列表后通知父级重拉详情 */
  function onDocChanged() {
    loadDocuments()
    emit('bidding-updated')
  }

  function resetUploadForm() {
    uploadFormRef.value?.resetFields()
    uploadRef.value?.clearFiles()
    Object.assign(uploadForm, initialUpload())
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
  }
</style>
