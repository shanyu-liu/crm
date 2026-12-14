<!-- 知识库材料列表：突出检索与材料识别，选中后在侧栏预览 -->
<template>
  <div class="material-list-panel">
    <div class="panel-toolbar">
      <div class="filter-fields">
        <div class="keyword-filter">
          <span class="filter-label">关键词</span>
          <ElInput
            v-model="filterName"
            placeholder="搜索材料编号、名称或说明"
            clearable
            class="toolbar-search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #append>
              <ElButton :icon="Search" aria-label="搜索材料" @click="handleSearch" />
            </template>
          </ElInput>
        </div>
        <slot name="filter" />
      </div>
      <div class="toolbar-actions">
        <ElButton
          v-if="hasAuth('bidding:material:add')"
          type="primary"
          :icon="Plus"
          @click="uploadVisible = true"
          >上传材料</ElButton
        >
      </div>
    </div>

    <div class="library-content">
      <section class="results-pane" aria-label="材料列表">
        <div class="results-heading">
          <div>
            <h2>{{ currentCategoryName }}</h2>
            <span class="result-count">{{ pagination.total }} 份材料</span>
          </div>
          <ElButton text :icon="Refresh" :loading="loading" @click="fetchList">刷新</ElButton>
        </div>
        <div class="table-container">
          <DynamicTable
            menu="bidding"
            sub-page="bidding_material"
            sub-module="material_list_column"
            :data="tableData as unknown as Record<string, unknown>[]"
            :data-loading="loading"
            height="100%"
            :action-width="260"
            :row-class-name="materialRowClass"
            empty-text="没有找到材料，试试其他关键词或分类"
            @row-click="handleRowClick"
          >
            <template v-if="hasAnyRowAction" #actions="{ row }">
              <ElButton
                v-if="canDownload"
                link
                type="primary"
                @click.stop="handleDownloadRow(row as BiddingMaterial)"
              >
                下载
              </ElButton>
              <ElButton
                v-if="canDetail"
                link
                type="primary"
                @click.stop="handleDetail(row as BiddingMaterial)"
              >
                详情
              </ElButton>
              <ElButton
                v-if="hasAuth('bidding:material:delete')"
                link
                type="danger"
                @click.stop="handleDelete(row as BiddingMaterial)"
              >
                删除
              </ElButton>
              <AuditLogButton
                v-if="hasAuth('bidding:material:audit-log')"
                entity-type="biddingMaterial"
                :entity-id="(row as BiddingMaterial).id"
                text="操作日志"
              />
            </template>
          </DynamicTable>
        </div>
        <div class="pagination-container">
          <ElPagination
            v-model:current-page="pagination.page"
            v-model:page-size="pagination.pageSize"
            :total="pagination.total"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
            @size-change="fetchList"
            @current-change="fetchList"
          />
        </div>
      </section>

      <aside class="preview-pane" aria-label="材料快速预览">
        <template v-if="selectedMaterial">
          <div class="preview-heading">
            <span>快速预览</span>
          </div>
          <div class="preview-file-mark" :class="primaryFileKind">
            <ElIcon><Document /></ElIcon>
            <span>{{ primaryFileKind.toUpperCase() }}</span>
          </div>
          <h3 class="preview-title">{{ selectedMaterial.materialName }}</h3>
          <div class="preview-code">{{ selectedMaterial.materialCode }}</div>
          <div class="preview-actions">
            <ElButton
              type="primary"
              :icon="View"
              :disabled="!isPreviewable(primaryFileName)"
              @click="openPreview(primaryFileName)"
            >
              预览文件
            </ElButton>
            <ElButton
              v-if="canDownload"
              :icon="Download"
              @click="handleDownloadRow(selectedMaterial)"
              >下载</ElButton
            >
          </div>
          <ElDivider />
          <div class="preview-section-title">材料信息</div>
          <dl class="preview-meta">
            <div
              ><dt>所属分类</dt><dd>{{ selectedMaterial.categoryName || '未分类' }}</dd></div
            >
            <div
              ><dt>上传人</dt><dd>{{ selectedMaterial.uploader || '-' }}</dd></div
            >
            <div
              ><dt>上传时间</dt><dd>{{ selectedMaterial.uploadTime || '-' }}</dd></div
            >
            <div
              ><dt>文件大小</dt
              ><dd>{{ formatMaterialFileSize(selectedMaterial.fileSize || 0) }}</dd></div
            >
          </dl>
          <div class="preview-section-title attachment-title"
            >附件（{{ previewFiles.length }}）</div
          >
          <AttachmentListView :model-value="previewFiles.map((name) => ({ name }))" />
          <div class="preview-description">
            <div class="preview-section-title">材料说明</div>
            <p>{{ selectedMaterial.description || '暂无材料说明' }}</p>
          </div>
          <ElButton
            v-if="canDetail"
            class="detail-button"
            text
            type="primary"
            @click="handleDetail(selectedMaterial)"
          >
            查看详情 <ElIcon><ArrowRight /></ElIcon>
          </ElButton>
        </template>
        <ElEmpty v-else :image-size="92" description="选择一份材料查看摘要与附件" />
      </aside>
    </div>

    <!-- 上传弹窗 -->
    <UploadDialog v-model="uploadVisible" :categories="categories" @success="fetchList" />

    <!-- 材料详情抽屉（含基本信息就地编辑） -->
    <AssetDetailDrawer
      v-model="detailVisible"
      v-model:edit-mode="detailEditMode"
      title="材料详情"
      :field-location="{
        menu: 'bidding',
        subPage: 'bidding_material',
        subModule: 'material_detail'
      }"
      :entity="(detailTarget as unknown as Record<string, unknown>) || undefined"
      :attachments="detailAttachments"
      :download-disabled-reason="canDownload ? '' : NO_DOWNLOAD_TIP"
      :editable="hasAuth('bidding:material:edit')"
      :saving="detailEditRef?.submitting"
      @save="handleDetailSave"
    >
      <!-- 派生字段：所属分类兜底；文件大小单位改由列头「文件大小(KB)」承载，值只显纯数字，与列表列同名同格式 -->
      <template #detail:categoryName="{ entity }">{{ entity.categoryName || '-' }}</template>
      <template #detail:fileSize="{ entity }">{{ entity.fileSize }}</template>
      <!-- 编辑态：复用统一编辑表单 -->
      <template #edit>
        <MaterialInfoEdit
          v-if="detailEditMode"
          ref="detailEditRef"
          :material="detailTarget"
          :categories="categories"
          @success="handleEditSuccess"
        />
      </template>
    </AssetDetailDrawer>

    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref, reactive, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    Search,
    Plus,
    Document,
    View,
    Download,
    Refresh,
    ArrowRight
  } from '@element-plus/icons-vue'
  import {
    getMaterialList,
    getCategoryList,
    deleteMaterial,
    type BiddingMaterial,
    type MaterialCategory
  } from '@/api/biddingMaterial'
  import AssetDetailDrawer, {
    type DetailAttachment
  } from '@/components/AssetDetailDrawer/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { downloadFile, batchDownloadFiles } from '@/utils/fileAsset'
  import UploadDialog from './UploadDialog.vue'
  import MaterialInfoEdit from './MaterialInfoEdit.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { formatMaterialFileSize, getMaterialFileNames } from './materialLibrary'
  import { getFileKind, isPreviewable } from '@/utils/fileAsset'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'MaterialListPanel' })

  // 按钮权限：行内操作全部无权限时整列隐藏
  const { hasAuth } = useAuth()
  const canDetail = computed(() => hasAuth('bidding:material:detail'))
  const canDownload = computed(() => hasAuth('bidding:material:download'))
  const NO_DOWNLOAD_TIP = '无下载权限，请联系管理员'
  const hasAnyRowAction = computed(() =>
    ['download', 'detail', 'delete', 'audit-log'].some((a) => hasAuth(`bidding:material:${a}`))
  )

  const props = defineProps<{
    /** 当前选中的分类 id，0 表示全部 */
    categoryId: number
  }>()

  /** 取材料附件文件名清单（兼容早期无附件的兜底：用材料名 + pdf） */
  function resolveFileNames(row: BiddingMaterial): string[] {
    return getMaterialFileNames(row)
  }

  const loading = ref(false)
  const tableData = ref<BiddingMaterial[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterName = ref('')
  const categories = ref<MaterialCategory[]>([])
  const selectedMaterial = ref<BiddingMaterial | null>(null)
  const previewVisible = ref(false)
  const previewFile = ref<string>()
  const primaryFileName = computed(() =>
    selectedMaterial.value ? resolveFileNames(selectedMaterial.value)[0] : ''
  )
  const primaryFileKind = computed(() => getFileKind(primaryFileName.value))
  const previewFiles = computed(() =>
    selectedMaterial.value ? resolveFileNames(selectedMaterial.value) : []
  )
  const currentCategoryName = computed(() => {
    if (!props.categoryId) return '全部材料'
    return categories.value.find((category) => category.id === props.categoryId)?.name || '材料列表'
  })

  /** 加载分类（供上传弹窗分类下拉） */
  async function loadCategories() {
    try {
      const { data } = await getCategoryList()
      categories.value = data || []
    } catch {
      categories.value = []
    }
  }

  /** 拉取材料列表（按当前分类 + 名称筛选） */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getMaterialList({
        categoryId: props.categoryId || undefined,
        name: filterName.value || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
      selectedMaterial.value =
        tableData.value.find((row) => row.id === selectedMaterial.value?.id) ||
        tableData.value[0] ||
        null
    } catch (error: any) {
      ElMessage.error(error.message || '获取材料列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleRowClick(row: Record<string, unknown>) {
    selectedMaterial.value = row as unknown as BiddingMaterial
  }

  function materialRowClass({ row }: { row: Record<string, unknown> }) {
    return row.id === selectedMaterial.value?.id ? 'material-row-selected' : ''
  }

  function openPreview(fileName: string) {
    if (!isPreviewable(fileName)) {
      ElMessage.info('该文件类型暂不支持在线预览，请下载后查看')
      return
    }
    previewFile.value = fileName
    previewVisible.value = true
  }

  // 分类切换时回到第一页重新拉取
  watch(
    () => props.categoryId,
    () => {
      pagination.page = 1
      fetchList()
    }
  )

  // 上传弹窗
  const uploadVisible = ref(false)

  // 文件下载：材料库不设借阅，全员可直接下载；右侧材料摘要提供文件预览
  async function handleDownloadRow(row: BiddingMaterial) {
    const files = resolveFileNames(row)
    if (files.length === 1) {
      downloadFile(files[0])
      return
    }
    const count = await batchDownloadFiles(files)
    ElMessage.success(`已开始下载 ${count} 个附件`)
  }

  // 查看详情
  const detailVisible = ref(false)
  const detailTarget = ref<BiddingMaterial | null>(null)
  const detailAttachments = ref<DetailAttachment[]>([])

  /** 由材料数据渲染附件清单（支持多附件；详情字段走配置驱动 DynamicDetail + entity 渲染） */
  function renderDetail(row: BiddingMaterial) {
    const list = row.attachments || []
    detailAttachments.value = list.length
      ? list.map((a, i) => ({
          label: list.length > 1 ? `附件${i + 1}` : '材料文件',
          fileName: a.fileName
        }))
      : [{ label: '材料文件', fileName: resolveFileNames(row)[0] }]
  }

  // 详情内就地编辑
  const detailEditMode = ref(false)
  const detailEditRef = ref<InstanceType<typeof MaterialInfoEdit>>()

  function handleDetail(row: BiddingMaterial) {
    detailTarget.value = row
    detailEditMode.value = false
    renderDetail(row)
    detailVisible.value = true
  }

  /** 详情就地编辑：触发子组件提交 */
  function handleDetailSave() {
    detailEditRef.value?.submit()
  }

  /** 编辑成功：刷新当前详情展示、退出编辑态、刷新列表 */
  function handleEditSuccess(updated: BiddingMaterial) {
    detailTarget.value = updated
    renderDetail(updated)
    detailEditMode.value = false
    fetchList()
  }

  /** 删除材料（软删除进回收站） */
  async function handleDelete(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(
        `确定删除材料「${row.materialName}」吗？删除后可在回收站恢复。`,
        '提示',
        {
          type: 'warning'
        }
      )
      await deleteMaterial(row.id)
      ElMessage.success('已移入回收站')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  // 由父组件在页签激活时调用，触发首次加载
  function init() {
    loadCategories()
    fetchList()
  }

  defineExpose({ init, fetchList, loadCategories })
</script>

<style lang="scss" scoped>
  .material-list-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;

    .panel-toolbar {
      display: flex;
      flex-shrink: 0;
      gap: 16px;
      align-items: flex-end;
      justify-content: space-between;
      padding: 4px 0 18px;

      .filter-fields {
        display: flex;
        flex: 1;
        gap: 14px;
        align-items: flex-end;
        min-width: 0;

        .keyword-filter {
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 8px;
          min-width: 240px;
        }

        .filter-label {
          font-size: 13px;
          font-weight: 500;
          color: var(--el-text-color-regular);
        }

        .toolbar-search {
          width: 100%;

          :deep(.el-input__wrapper) {
            min-height: 40px;
          }
        }
      }

      .toolbar-actions {
        display: flex;
        flex-shrink: 0;
        gap: 8px;
      }
    }

    .library-content {
      display: grid;
      flex: 1;
      grid-template-columns: minmax(0, 1fr) 300px;
      gap: 16px;
      min-height: 0;
    }

    .results-pane,
    .preview-pane {
      min-width: 0;
      background: var(--el-bg-color);
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 8px;
    }

    .results-pane {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .results-heading {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px 12px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      h2 {
        margin: 0 0 4px;
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .result-count {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .table-container {
      flex: 1;
      min-height: 0;
      padding: 0 12px;
      overflow: hidden;

      :deep(.el-table__row) {
        cursor: pointer;
      }

      :deep(.material-row-selected > td) {
        background: var(--el-color-primary-light-9) !important;
      }
    }

    .pagination-container {
      display: flex;
      flex-shrink: 0;
      justify-content: flex-end;
      padding: 10px 12px;
      border-top: 1px solid var(--el-border-color-lighter);
    }

    .preview-pane {
      position: relative;
      display: flex;
      flex-direction: column;
      padding: 16px;
      overflow: auto;

      .preview-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 18px;
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .preview-file-mark {
        display: flex;
        width: 52px;
        height: 60px;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        margin-bottom: 12px;
        color: #fff;
        background: #e45757;
        border-radius: 6px;

        .el-icon {
          font-size: 23px;
        }

        span {
          font-size: 9px;
          font-weight: 700;
        }

        &.word {
          background: #3974c6;
        }
        &.excel {
          background: #29966a;
        }
        &.image {
          background: #8b68c8;
        }
        &.ppt {
          background: #d67d36;
        }
        &.archive,
        &.other {
          background: #788493;
        }
      }

      .preview-title {
        margin: 0 0 5px;
        font-size: 16px;
        font-weight: 600;
        line-height: 1.5;
        color: var(--el-text-color-primary);
        overflow-wrap: anywhere;
      }

      .preview-code {
        margin-bottom: 14px;
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }

      .preview-actions {
        display: flex;
        gap: 8px;

        :deep(.el-button) {
          margin-left: 0;
        }
      }

      :deep(.el-divider) {
        margin: 18px 0;
      }

      .preview-section-title {
        margin-bottom: 8px;
        font-size: 12px;
        font-weight: 600;
        color: var(--el-text-color-secondary);
      }

      .preview-meta {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px 8px;
        margin: 0;
        padding: 0;

        div {
          min-width: 0;
        }

        dt {
          margin-bottom: 3px;
          font-size: 11px;
          color: var(--el-text-color-secondary);
        }

        dd {
          margin: 0;
          overflow: hidden;
          font-size: 12px;
          color: var(--el-text-color-primary);
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }

      .attachment-title {
        margin-top: 20px;
      }

      .preview-description {
        margin-top: 20px;

        p {
          margin: 0;
          font-size: 12px;
          line-height: 1.6;
          color: var(--el-text-color-regular);
          overflow-wrap: anywhere;
        }
      }

      .detail-button {
        align-self: flex-start;
        margin-top: 20px;
        padding-left: 0;
      }
    }
  }

  @media (max-width: 1200px) {
    .material-list-panel .library-content {
      grid-template-columns: minmax(0, 1fr) 260px;
    }
  }

  @media (max-width: 980px) {
    .material-list-panel .library-content {
      display: flex;
      flex-direction: column;
      overflow: auto;
    }

    .material-list-panel .results-pane {
      flex: 0 0 460px;
    }

    .material-list-panel .preview-pane {
      display: flex;
      flex: 0 0 320px;
    }
  }

  @media (max-width: 680px) {
    .material-list-panel .panel-toolbar {
      align-items: stretch;
      flex-direction: column;

      .filter-fields {
        flex-wrap: wrap;
      }

      .toolbar-actions {
        justify-content: flex-end;
      }
    }
  }
</style>
