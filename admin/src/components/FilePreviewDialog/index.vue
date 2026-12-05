<!-- 文件在线预览弹窗：按文件类型模拟呈现预览（原型阶段无真实文件），支持下载 -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="`文件预览 - ${fileName || ''}`"
    width="720px"
    top="8vh"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <div v-if="fileName" class="file-preview">
      <!-- 不支持预览（如压缩包） -->
      <div v-if="!canPreview" class="preview-unsupported">
        <ElIcon class="unsupported-icon"><Files /></ElIcon>
        <p class="unsupported-text">该文件类型（{{ ext }}）暂不支持在线预览，请下载后查看</p>
      </div>

      <!-- 图片：模拟图片查看框 -->
      <div v-else-if="kind === 'image'" class="preview-image">
        <div class="image-frame">
          <ElIcon class="image-icon"><PictureFilled /></ElIcon>
          <span class="image-name">{{ fileName }}</span>
        </div>
      </div>

      <!-- PDF / Word：模拟文档页面 -->
      <div v-else-if="kind === 'pdf' || kind === 'word'" class="preview-doc">
        <div class="doc-page">
          <div class="doc-badge" :class="kind">{{ ext }}</div>
          <h3 class="doc-title">{{ fileName }}</h3>
          <p class="doc-meta">{{ kindLabel }} · 模拟预览</p>
          <div class="doc-lines">
            <span v-for="n in 8" :key="n" class="doc-line" :style="{ width: lineWidth(n) }" />
          </div>
        </div>
      </div>

      <!-- Excel：模拟表格 -->
      <div v-else-if="kind === 'excel'" class="preview-excel">
        <table class="excel-grid">
          <tbody>
            <tr v-for="r in 6" :key="r">
              <td v-for="c in 5" :key="c" :class="{ head: r === 1 }" />
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 其他可预览类型（PPT/未知）：通用占位 -->
      <div v-else class="preview-doc">
        <div class="doc-page">
          <div class="doc-badge other">{{ ext }}</div>
          <h3 class="doc-title">{{ fileName }}</h3>
          <p class="doc-meta">{{ kindLabel }} · 模拟预览</p>
        </div>
      </div>

      <ElAlert
        title="当前为原型演示预览，非真实文件内容，正式环境将呈现上传的实际文件"
        type="info"
        :closable="false"
        class="preview-tip"
      />
    </div>
    <ElEmpty v-else description="暂无可预览的文件" />

    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">关闭</ElButton>
      <ElButton v-if="fileName" type="primary" :icon="Download" @click="handleDownload">
        下载文件
      </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { Download, Files, PictureFilled } from '@element-plus/icons-vue'
  import {
    getFileKind,
    getFileExt,
    isPreviewable,
    FILE_KIND_LABEL,
    downloadFile,
    type FileKind
  } from '@/utils/fileAsset'

  defineOptions({ name: 'FilePreviewDialog' })

  const props = defineProps<{
    /** 弹窗显隐 */
    modelValue: boolean
    /** 待预览的文件名 */
    fileName?: string
  }>()

  const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

  const kind = computed<FileKind>(() => getFileKind(props.fileName))
  const ext = computed(() => getFileExt(props.fileName).toUpperCase() || '未知')
  const kindLabel = computed(() => FILE_KIND_LABEL[kind.value])
  const canPreview = computed(() => isPreviewable(props.fileName))

  /** 文档模拟行宽度，制造错落的文本效果 */
  function lineWidth(n: number): string {
    const widths = ['100%', '92%', '96%', '78%', '100%', '88%', '95%', '60%']
    return widths[(n - 1) % widths.length]
  }

  function handleDownload() {
    downloadFile(props.fileName)
  }
</script>

<style lang="scss" scoped>
  .file-preview {
    min-height: 320px;

    .preview-tip {
      margin-top: 16px;
    }
  }

  .preview-unsupported {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 0;
    color: var(--el-text-color-secondary);

    .unsupported-icon {
      font-size: 56px;
      margin-bottom: 16px;
    }

    .unsupported-text {
      margin: 0;
      font-size: 14px;
    }
  }

  .preview-image {
    .image-frame {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      height: 360px;
      background: var(--el-fill-color-light);
      border-radius: 8px;

      .image-icon {
        font-size: 88px;
        color: var(--el-color-primary-light-3);
      }

      .image-name {
        font-size: 14px;
        color: var(--el-text-color-regular);
      }
    }
  }
  .preview-doc {
    display: flex;
    justify-content: center;
    padding: 12px 0;

    .doc-page {
      position: relative;
      width: 460px;
      min-height: 340px;
      padding: 36px 40px;
      background: #fff;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 6px;
      box-shadow: 0 6px 20px rgb(0 0 0 / 8%);

      .doc-badge {
        display: inline-block;
        padding: 2px 10px;
        border-radius: 4px;
        font-size: 12px;
        color: #fff;
        background: var(--el-color-info);

        &.pdf {
          background: #e74c3c;
        }

        &.word {
          background: #2b579a;
        }
      }

      .doc-title {
        margin: 16px 0 4px;
        font-size: 16px;
        color: var(--el-text-color-primary);
        word-break: break-all;
      }

      .doc-meta {
        margin: 0 0 24px;
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      .doc-lines {
        display: flex;
        flex-direction: column;
        gap: 12px;

        .doc-line {
          height: 10px;
          border-radius: 3px;
          background: var(--el-fill-color);
        }
      }
    }
  }

  .preview-excel {
    display: flex;
    justify-content: center;
    padding: 12px 0;

    .excel-grid {
      width: 100%;
      border-collapse: collapse;

      td {
        height: 34px;
        border: 1px solid var(--el-border-color-lighter);

        &.head {
          background: var(--el-fill-color-light);
        }
      }
    }
  }
</style>
