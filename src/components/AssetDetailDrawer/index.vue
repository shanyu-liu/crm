<!-- 通用资料详情抽屉：展示字段信息 + 附件清单，附件支持在线预览、单个下载、批量下载 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    :title="title"
    size="620px"
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <div class="asset-detail">
      <!-- 字段信息 -->
      <ElDescriptions :column="2" border class="detail-descriptions">
        <ElDescriptionsItem
          v-for="(field, index) in fields"
          :key="index"
          :label="field.label"
          :span="field.span || 1"
        >
          {{ displayValue(field.value) }}
        </ElDescriptionsItem>
      </ElDescriptions>

      <!-- 明细子表（可选，如分支机构清单，支持导出） -->
      <div v-for="(table, tIndex) in detailTables || []" :key="tIndex" class="detail-table-block">
        <div class="detail-table-head">
          <span class="detail-table-title">{{ table.title }}（{{ table.rows.length }}）</span>
          <ElButton
            v-if="table.rows.length"
            type="primary"
            size="small"
            :icon="Download"
            @click="handleExportTable(table)"
          >
            导出 Excel
          </ElButton>
        </div>
        <ElTable v-if="table.rows.length" :data="table.rows" border size="small">
          <ElTableColumn
            v-for="col in table.columns"
            :key="col.prop"
            :prop="col.prop"
            :label="col.label"
            show-overflow-tooltip
          />
        </ElTable>
        <ElEmpty v-else :image-size="60" description="暂无明细" />
      </div>

      <!-- 附件清单 -->
      <div class="attachment-block">
        <div class="attachment-head">
          <span class="attachment-title">
            <ElIcon><Files /></ElIcon>
            附件资料（{{ validAttachments.length }}）
          </span>
          <ElButton
            v-if="validAttachments.length"
            type="primary"
            size="small"
            :icon="Download"
            @click="handleBatchDownload"
          >
            批量下载
          </ElButton>
        </div>

        <div v-if="validAttachments.length" class="attachment-list">
          <div v-for="(item, index) in validAttachments" :key="index" class="attachment-item">
            <div class="attachment-info">
              <ElTag size="small" type="info" disable-transitions>
                {{ FILE_KIND_LABEL[getFileKind(item.fileName)] }}
              </ElTag>
              <span class="attachment-label">{{ item.label }}</span>
              <span class="attachment-file">{{ item.fileName }}</span>
            </div>
            <div class="attachment-actions">
              <ElButton
                v-if="isPreviewable(item.fileName)"
                link
                type="primary"
                :icon="View"
                @click="handlePreview(item.fileName)"
              >
                预览
              </ElButton>
              <ElButton link type="primary" :icon="Download" @click="handleDownload(item.fileName)">
                下载
              </ElButton>
            </div>
          </div>
        </div>
        <ElEmpty v-else :image-size="80" description="暂无附件资料" />
      </div>
    </div>

    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Download, View, Files } from '@element-plus/icons-vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import {
    getFileKind,
    isPreviewable,
    FILE_KIND_LABEL,
    downloadFile,
    batchDownloadFiles
  } from '@/utils/fileAsset'
  import { exportRowsToExcel } from '@/utils/exportExcel'

  defineOptions({ name: 'AssetDetailDrawer' })

  /** 详情字段项 */
  export interface DetailField {
    label: string
    value: unknown
    /** 描述列跨度，默认 1 */
    span?: number
  }

  /** 附件项 */
  export interface DetailAttachment {
    label: string
    fileName?: string
  }

  /** 明细子表：以表格形式展示结构化子表数据，支持导出 Excel */
  export interface DetailTable {
    /** 表标题 */
    title: string
    /** 列定义（prop 对应行字段，label 为中文表头） */
    columns: { prop: string; label: string }[]
    /** 行数据 */
    rows: Record<string, unknown>[]
    /** 导出文件名（缺省用 title） */
    exportFileName?: string
  }

  const props = defineProps<{
    modelValue: boolean
    title: string
    fields: DetailField[]
    attachments?: DetailAttachment[]
    detailTables?: DetailTable[]
  }>()

  const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)

  /** 仅保留有文件名的附件 */
  const validAttachments = computed(() => (props.attachments || []).filter((a) => !!a.fileName))

  function displayValue(value: unknown): string {
    if (value === null || value === undefined || value === '') return '-'
    return String(value)
  }

  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  function handleDownload(fileName?: string) {
    downloadFile(fileName)
  }

  async function handleBatchDownload() {
    const files = validAttachments.value.map((a) => a.fileName)
    if (!files.length) {
      ElMessage.warning('当前记录暂无可下载的附件')
      return
    }
    const count = await batchDownloadFiles(files)
    ElMessage.success(`已开始下载 ${count} 个附件`)
  }

  function handleExportTable(table: DetailTable) {
    if (!table.rows.length) {
      ElMessage.warning('当前明细暂无可导出的数据')
      return
    }
    exportRowsToExcel(table.exportFileName || table.title, table.columns, table.rows)
    ElMessage.success('已开始导出')
  }
</script>

<style lang="scss" scoped>
  .asset-detail {
    .detail-descriptions {
      margin-bottom: 20px;
    }
  }

  .detail-table-block {
    margin-bottom: 20px;

    .detail-table-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;

      .detail-table-title {
        font-size: 14px;
        font-weight: 500;
        color: var(--el-text-color-primary);
      }
    }
  }

  .attachment-block {
    .attachment-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;

      .attachment-title {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 14px;
        font-weight: 500;
        color: var(--el-text-color-primary);
      }
    }

    .attachment-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .attachment-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      background: var(--el-fill-color-light);
      border-radius: 8px;

      .attachment-info {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1;

        .attachment-label {
          flex-shrink: 0;
          font-size: 13px;
          color: var(--el-text-color-regular);
        }

        .attachment-file {
          overflow: hidden;
          font-size: 13px;
          color: var(--el-text-color-secondary);
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }

      .attachment-actions {
        flex-shrink: 0;
      }
    }
  }
</style>
