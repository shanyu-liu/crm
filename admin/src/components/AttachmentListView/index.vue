<!-- 附件只读列表（全系统共用）：展示多个附件，支持预览（可预览类型）与下载 -->
<template>
  <div v-if="files.length" class="attachment-list-view">
    <span v-for="(f, i) in files" :key="i" class="attachment-list-view__item">
      <ElIcon><Document /></ElIcon>
      <span class="attachment-list-view__name">{{ f.name }}</span>
      <ElButton
        v-if="isPreviewable(f.name)"
        link
        type="primary"
        @click="handlePreview(f.name)"
        >预览</ElButton
      >
      <!-- 下载受限时置灰并悬停提示原因；包 span 是因禁用态 ElButton 不冒泡鼠标事件，提示会失效 -->
      <ElTooltip
        :disabled="!downloadDisabledReason"
        :content="downloadDisabledReason"
        placement="top"
      >
        <span class="attachment-list-view__action">
          <ElButton
            link
            type="primary"
            :disabled="!!downloadDisabledReason"
            @click="downloadFile(f.name)"
            >下载</ElButton
          >
        </span>
      </ElTooltip>
    </span>
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
  </div>
  <span v-else>-</span>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { Document } from '@element-plus/icons-vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'

  defineOptions({ name: 'AttachmentListView' })

  /** 附件项：各模块附件结构都至少带 name；单文件字段存文件名字符串 */
  type AttachmentLike = { name: string; size?: number }

  const props = defineProps<{
    modelValue?: AttachmentLike[] | string | null
    /** 下载受限原因：传了则下载置灰并悬停提示该原因，预览不受影响（如证照借阅前可先预览） */
    downloadDisabledReason?: string
  }>()

  // 兼容单文件字符串字段（如资信财务的审计报告），统一为列表
  const files = computed<AttachmentLike[]>(() => {
    const v = props.modelValue
    if (Array.isArray(v)) return v.filter((f) => f?.name)
    return typeof v === 'string' && v ? [{ name: v }] : []
  })

  // 预览弹窗状态
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)

  function handlePreview(fileName: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

</script>

<style lang="scss" scoped>
  .attachment-list-view {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: center;

    &__item {
      display: inline-flex;
      gap: 4px;
      align-items: center;
    }

    // 下载按钮外包的 span（供禁用态 Tooltip 触发）保持 flex，与预览按钮同样垂直居中
    &__action {
      display: inline-flex;
    }

    &__name {
      color: var(--el-text-color-regular);
    }

  }
</style>
