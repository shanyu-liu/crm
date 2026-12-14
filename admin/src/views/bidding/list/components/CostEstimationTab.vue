<!-- 招投标项目成本测算：版本历史、文件预览下载和新版本上传 -->
<template>
  <div v-loading="loading">
    <div class="tab-header">
      <ElTooltip
        v-if="costEstimationAction.visible"
        :disabled="!costEstimationAction.tooltip"
        :content="costEstimationAction.tooltip"
        placement="top"
      >
        <span class="cost-estimation-action">
          <ElButton
            :disabled="costEstimationAction.disabled"
            link
            type="primary"
            @click="formVisible = true"
          >
            {{ costEstimationAction.label }}
          </ElButton>
        </span>
      </ElTooltip>
      <AuditLogButton v-if="!hideLog" entity-type="biddingCost" :entity-id="biddingId" />
    </div>
    <DynamicTable
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="cost_estimation_column"
      :data="files as unknown as Record<string, unknown>[]"
      size="small"
      :stripe="false"
      :action-width="210"
      empty-text="暂无成本测算"
    >
      <template #col:version="{ row }">V{{ row.version }}</template>
      <template #col:fileSize="{ row }">{{ formatSize(row.fileSize as number) }}</template>
      <template #col:approvalStatus="{ row }">
        <ApprovalStatusBadge :status="row.approvalStatus || '历史版本'" />
      </template>
      <template #actions="{ row }">
        <ElButton
          v-if="isPreviewable(row.fileName as string)"
          link
          type="primary"
          @click="preview(row.fileName as string)"
          >预览</ElButton
        >
        <ElButton link type="primary" @click="downloadFile(row.fileName as string)">下载</ElButton>
        <ElButton
          v-if="row.approvalRequestId"
          link
          type="primary"
          @click="emit('view-approval', Number(row.approvalRequestId))"
        >
          查看审批
        </ElButton>
      </template>
    </DynamicTable>
    <CostEstimationForm
      v-model:open="formVisible"
      :bidding-id="biddingId"
      :readonly="readonly || hasPendingApproval"
      :has-estimation="files.length > 0"
      @success="handleSaved"
    />
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
  </div>
</template>

<script setup lang="ts">
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getBiddingCostEstimations, type CostEstimationFile } from '@/api/bidding'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'
  import { getCostEstimationAction } from './costEstimationAction'
  import CostEstimationForm from './CostEstimationForm.vue'

  // hideLog：父级无操作日志权限时收掉本区块的日志入口
  const props = defineProps<{ biddingId: number | null; readonly?: boolean; hideLog?: boolean }>()
  const emit = defineEmits<{
    'count-change': [count: number]
    updated: []
    'view-approval': [requestId: number]
  }>()
  const files = ref<CostEstimationFile[]>([])
  const hasPendingApproval = computed(() =>
    files.value.some((file) => file.approvalStatus === '审批中')
  )
  const costEstimationAction = computed(() =>
    getCostEstimationAction({
      readonly: !!props.readonly,
      hasPendingApproval: hasPendingApproval.value,
      fileCount: files.value.length
    })
  )
  const loading = ref(false)
  const formVisible = ref(false)
  const previewVisible = ref(false)
  const previewFile = ref<string>()
  let loadVersion = 0

  function formatSize(kb: number) {
    return kb >= 1024 ? `${(kb / 1024).toFixed(1)}MB` : `${kb || 0}KB`
  }

  function preview(fileName: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  async function loadFiles() {
    const version = ++loadVersion
    const id = props.biddingId
    if (!id) {
      loading.value = false
      return
    }
    loading.value = true
    try {
      const { data } = await getBiddingCostEstimations(id)
      if (version !== loadVersion) return
      files.value = data || []
      emit('count-change', files.value.length)
    } catch (error: unknown) {
      if (version === loadVersion) {
        ElMessage.error(error instanceof Error ? error.message : '获取成本测算失败')
      }
    } finally {
      if (version === loadVersion) loading.value = false
    }
  }

  function handleSaved() {
    loadFiles()
    emit('updated')
  }

  watch(
    () => props.biddingId,
    () => {
      files.value = []
      emit('count-change', 0)
      formVisible.value = false
      previewVisible.value = false
      loadFiles()
    },
    { immediate: true }
  )

  watch(
    () => props.readonly,
    (readonly) => {
      if (readonly) formVisible.value = false
    }
  )

  defineExpose({ reload: loadFiles })
</script>

<style scoped lang="scss">
  .tab-header {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-bottom: 12px;
  }

  .cost-estimation-action {
    display: inline-flex;
  }
</style>
