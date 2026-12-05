<!-- 开标结果附件区域：只负责展示和链接增删，文件校验与数据同步仍由父表单处理 -->
<template>
  <section class="result-section result-attachments">
    <div class="section-heading">
      <h3>附件材料</h3>
      <FileUploadTip :accept="accept" multiple />
    </div>
    <ElRow :gutter="20">
      <ElCol :xs="24" :sm="12">
        <ElFormItem
          label="开标一览表"
          prop="openSummaryAttachments"
          :required="summaryRequired"
          class="attachment-item"
        >
          <ElUpload
            class="attachment-upload"
            v-model:file-list="summaryFiles"
            :auto-upload="false"
            multiple
            :accept="accept"
            :on-change="(file) => emit('summary-change', file)"
            :on-remove="(file, list) => emit('summary-remove', file, list)"
          >
            <ElButton :icon="Upload" type="primary" plain>选择文件</ElButton>
            <template #tip>
              <FileUploadTip
                :accept="accept"
                multiple
                :note="summaryRequired ? '请上传开标一览表' : '按需上传开标一览表'"
              />
            </template>
          </ElUpload>
        </ElFormItem>
      </ElCol>
      <ElCol :xs="24" :sm="12">
        <ElFormItem label="附件" class="attachment-item">
          <ElUpload
            class="attachment-upload"
            v-model:file-list="resultFiles"
            :auto-upload="false"
            multiple
            :accept="accept"
            :on-change="(file) => emit('result-change', file)"
            :on-remove="(file, list) => emit('result-remove', file, list)"
          >
            <ElButton :icon="Upload" type="primary" plain>选择文件</ElButton>
            <template #tip
              ><FileUploadTip :accept="accept" multiple note="可补充开标记录、评标报告等材料"
            /></template>
          </ElUpload>
        </ElFormItem>
      </ElCol>
    </ElRow>
    <ElFormItem label="公示链接/附件" class="publish-item">
      <div class="publish-field">
        <div class="publish-links">
          <div v-for="(_, index) in publishLinks" :key="index" class="publish-link-row">
            <ElInput
              v-model="publishLinks[index]"
              maxlength="200"
              placeholder="请输入公示链接或说明"
              :aria-label="`公示链接或说明 ${index + 1}`"
            />
            <ElButton
              :icon="Delete"
              :disabled="publishLinks.length <= 1"
              :aria-label="`删除第 ${index + 1} 条公示链接`"
              title="删除链接"
              @click="removePublishLink(index)"
            />
          </div>
          <ElButton link type="primary" :icon="Plus" @click="addPublishLink">添加链接</ElButton>
        </div>
        <ElUpload
          class="publish-upload"
          v-model:file-list="publishFiles"
          :auto-upload="false"
          multiple
          :accept="accept"
          :on-change="(file) => emit('publish-change', file)"
          :on-remove="(file, list) => emit('publish-remove', file, list)"
        >
          <ElButton :icon="Upload">上传公示附件</ElButton>
          <template #tip
            ><FileUploadTip :accept="accept" multiple note="链接与附件均为选填，可同时添加"
          /></template>
        </ElUpload>
      </div>
    </ElFormItem>
  </section>
</template>

<script setup lang="ts">
  import { Upload, Plus, Delete } from '@element-plus/icons-vue'
  import type { UploadFile, UploadUserFile } from 'element-plus'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'

  defineProps<{ summaryRequired: boolean }>()
  const summaryFiles = defineModel<UploadUserFile[]>('summaryFiles', { required: true })
  const resultFiles = defineModel<UploadUserFile[]>('resultFiles', { required: true })
  const publishFiles = defineModel<UploadUserFile[]>('publishFiles', { required: true })
  const publishLinks = defineModel<string[]>('publishLinks', { required: true })
  const emit = defineEmits<{
    'summary-change': [file: UploadFile]
    'summary-remove': [file: UploadFile, list: UploadUserFile[]]
    'result-change': [file: UploadFile]
    'result-remove': [file: UploadFile, list: UploadUserFile[]]
    'publish-change': [file: UploadFile]
    'publish-remove': [file: UploadFile, list: UploadUserFile[]]
  }>()
  const accept = '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg'

  /** 链接至少保留一行输入，附件与链接独立编辑。 */
  function addPublishLink() {
    publishLinks.value = [...publishLinks.value, '']
  }

  function removePublishLink(index: number) {
    if (publishLinks.value.length <= 1) return
    publishLinks.value = publishLinks.value.filter((_, i) => i !== index)
  }
</script>

<style lang="scss" scoped>
  .attachment-item {
    flex: 1;
    min-width: 0;
    padding: 16px;
    background: var(--el-fill-color-lighter);
    border: 1px dashed var(--el-border-color);
    border-radius: 8px;

    :deep(.el-upload) {
      display: block;
    }
  }

  .result-attachments :deep(.el-col) {
    display: flex;
  }

  .attachment-upload {
    width: 100%;
    min-width: 0;
  }

  .result-attachments :deep(.el-upload) {
    max-width: 100%;
  }

  .result-attachments :deep(.el-upload-list__item-name) {
    min-width: 0;
  }

  .publish-field {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 20px;
    width: 100%;
  }

  .publish-links {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
    min-width: 0;
  }

  .publish-link-row {
    display: flex;
    gap: 8px;
    width: 100%;

    .el-input {
      min-width: 0;
    }

    .el-button {
      flex-shrink: 0;
      width: 36px;
      padding: 0;
    }
  }

  .publish-upload {
    min-width: 0;
    padding-left: 20px;
    border-left: 1px solid var(--el-border-color-lighter);
  }

  @media (width <= 767px) {
    .publish-field {
      grid-template-columns: minmax(0, 1fr);
    }

    .publish-upload {
      padding-top: 16px;
      padding-left: 0;
      border-top: 1px solid var(--el-border-color-lighter);
      border-left: 0;
    }
  }
</style>
