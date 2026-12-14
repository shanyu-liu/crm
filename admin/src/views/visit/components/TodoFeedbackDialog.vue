<!-- 待办反馈填写弹窗：自定义反馈文本 + 附件上传，拜访详情与工作台待办复用 -->
<!-- 提交由本组件直接调用接口，成功后 emit('success') 给父级刷新 -->
<template>
  <ElDialog
    :model-value="open"
    title="填写待办反馈"
    width="520px"
    append-to-body
    @update:model-value="handleClose"
  >
    <div v-if="todoContent" class="todo-summary">
      <span class="summary-label">待办任务</span>
      <span class="summary-text">{{ todoContent }}</span>
    </div>

    <!-- 反馈字段配置驱动（customer/visit_record/todo_feedback）；附件走插槽保留多文件上传逻辑 -->
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="customer"
      sub-page="visit_record"
      sub-module="todo_feedback"
      label-position="top"
      @loaded="onLoaded"
    >
      <!-- 附件字段约定：不走引擎 model 与校验，由本地 uploadFileList/feedbackAttachments 独立管理，
           提交时单独上送。故该字段在编排中应保持非必填（配为必填会因 model 恒空导致校验永不通过） -->
      <template #field:feedbackAttachments>
        <ElUpload
          class="feedback-upload"
          :file-list="uploadFileList"
          :auto-upload="false"
          :limit="5"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          :on-exceed="handleExceed"
        >
          <ElButton :icon="Upload">选择附件</ElButton>
          <template #tip>
            <FileUploadTip
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar"
              multiple
              :max-size-mb="UPLOAD_MAX_SIZE_MB"
              :max-count="5"
            />
          </template>
        </ElUpload>
      </template>
    </DynamicFormRuntime>
    <ElForm v-if="showAttachmentFallback" label-position="top" class="feedback-attachment-fallback">
      <ElFormItem label="反馈附件">
        <ElUpload
          class="feedback-upload"
          :file-list="uploadFileList"
          :auto-upload="false"
          :limit="5"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          :on-exceed="handleExceed"
        >
          <ElButton :icon="Upload">选择附件</ElButton>
          <template #tip
            ><FileUploadTip
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip,.rar"
              multiple
              :max-size-mb="UPLOAD_MAX_SIZE_MB"
              :max-count="5"
          /></template>
        </ElUpload>
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交反馈</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, type UploadFile, type UploadUserFile } from 'element-plus'
  import { Upload } from '@element-plus/icons-vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import {
    isUploadOversize,
    UPLOAD_MAX_SIZE_MB,
    uploadOversizeMessage
  } from '@/utils/uploadFormat'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { fieldKey } from '@/components/DynamicForm/fieldKey'
  import { submitVisitTodoFeedback, type VisitAttachment, type VisitTodo } from '@/api/visit'
  import { errorText } from '@/utils/errorText'

  defineOptions({ name: 'TodoFeedbackDialog' })

  const props = defineProps<{
    open: boolean
    /** 拜访记录 ID */
    visitId: number | null
    /** 待办任务 ID */
    todoId: number | null
    /** 待办内容（弹窗顶部展示，便于确认对象） */
    todoContent?: string
  }>()
  const emit = defineEmits<{
    (e: 'update:open', value: boolean): void
    (e: 'success', saved: VisitTodo): void
  }>()

  const submitting = ref(false)
  const uploadFileList = ref<UploadUserFile[]>([])
  // 附件走 file 字段插槽本地管理，不入引擎 model，提交时随反馈一起上送
  const feedbackAttachments = ref<VisitAttachment[]>([])
  const showAttachmentFallback = ref(false)

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  // 首次打开时 ElDialog 内容懒渲染，运行时组件尚未挂载，需等 @loaded 后再重置
  let pendingReset = false

  /** 重置反馈内容，避免残留上次录入 */
  function resetForm() {
    runtimeRef.value?.setModel({ feedback: '' })
    uploadFileList.value = []
    feedbackAttachments.value = []
  }

  // 打开时重置表单
  watch(
    () => props.open,
    (openVal) => {
      if (!openVal) return
      if (runtimeRef.value) resetForm()
      else pendingReset = true
    }
  )

  // 首开懒渲染完成后补做重置
  function onLoaded(fields: PlacementFieldItem[]) {
    // 按数据键判断（feedbackAttachments 是反馈记录的属性名）
    showAttachmentFallback.value = !fields.some(
      (field) => fieldKey(field) === 'feedbackAttachments'
    )
    if (pendingReset) {
      resetForm()
      pendingReset = false
    }
  }

  /** 附件变更：仅记录文件名/格式/大小，不真实上传 */
  function handleFileChange(file: UploadFile, fileList: UploadUserFile[]) {
    if (isUploadOversize(file.size)) {
      ElMessage.error(uploadOversizeMessage(file.name))
      uploadFileList.value = fileList.filter((f) => f.uid !== file.uid)
      syncAttachments()
      return
    }
    uploadFileList.value = fileList
    syncAttachments()
  }

  function handleFileRemove(_file: UploadFile, fileList: UploadUserFile[]) {
    uploadFileList.value = fileList
    syncAttachments()
  }

  function handleExceed() {
    ElMessage.warning('最多只能上传 5 个附件')
  }

  /** 同步上传列表到反馈附件字段 */
  function syncAttachments() {
    feedbackAttachments.value = uploadFileList.value.map((f) => {
      const name = f.name || ''
      const dotIndex = name.lastIndexOf('.')
      return {
        name,
        format: dotIndex > -1 ? name.slice(dotIndex + 1).toLowerCase() : '',
        size: f.size || 0
      }
    })
  }

  function handleClose(val: boolean) {
    emit('update:open', val)
  }

  /** 提交反馈：校验通过后调用接口，成功回抛保存结果 */
  async function handleSubmit() {
    if (props.visitId == null || props.todoId == null) {
      ElMessage.error('待办信息缺失，无法提交')
      return
    }
    const runtime = runtimeRef.value
    if (!runtime) return
    try {
      if (!(await runtime.validate())) return
      submitting.value = true
      // 读单个字段用 getValue：getModel 会剔除字段权限只读的键
      const feedback = String(runtime.getValue('feedback') ?? '')
      const { data } = await submitVisitTodoFeedback({
        visitId: props.visitId,
        todoId: props.todoId,
        feedback,
        feedbackAttachments: feedbackAttachments.value
      })
      ElMessage.success('反馈已提交')
      emit('success', data as VisitTodo)
      emit('update:open', false)
    } catch (error: unknown) {
      // 表单校验未通过（false）没有 message，不提示；仅服务端返回明确原因时提示
      const message = errorText(error, '')
      if (message) ElMessage.error(message)
    } finally {
      submitting.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .todo-summary {
    display: flex;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 18px;
    background: var(--el-fill-color-light);
    border-radius: 6px;

    .summary-label {
      flex-shrink: 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }

    .summary-text {
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .feedback-upload {
    width: 100%;

    .upload-tip {
      margin-left: 12px;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }
  .feedback-attachment-fallback {
    margin-top: 14px;
  }
</style>
