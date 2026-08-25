<!-- 材料管理主表：按分类展示已通过材料，支持搜索、上传、详情、预览、下载、借阅申请、删除、操作日志 -->
<template>
  <div class="material-list-panel">
    <!-- 工具栏：搜索 + 操作按钮 -->
    <div class="panel-toolbar">
      <ElInput
        v-model="filterName"
        placeholder="输入材料名称/说明搜索"
        clearable
        class="toolbar-search"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      >
        <template #append>
          <ElButton :icon="Search" @click="handleSearch" />
        </template>
      </ElInput>
      <div class="toolbar-actions">
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ElButton type="primary" :icon="Plus" @click="uploadVisible = true">上传材料</ElButton>
      </div>
    </div>

    <!-- 材料表格：列表列走配置驱动,categoryName/description兜底走引擎,操作走#actions -->
    <div class="table-container">
      <DynamicTable
        menu="bidding"
        sub-page="bidding_material"
        sub-module="material_list_column"
        :data="tableData as unknown as Record<string, unknown>[]"
        :data-loading="loading"
        height="100%"
        :action-width="330"
        empty-text="暂无材料数据"
      >
        <template #actions="{ row }">
          <ElButton link type="primary" @click="handleDetail(row as BiddingMaterial)"
            >查看详情</ElButton
          >
          <ElButton link type="primary" @click="handlePreview(row as BiddingMaterial)"
            >预览</ElButton
          >
          <ElButton link type="primary" @click="handleDownloadRow(row as BiddingMaterial)"
            >下载</ElButton
          >
          <ElButton link type="primary" @click="handleBorrow(row as BiddingMaterial)"
            >借阅</ElButton
          >
          <AuditLogButton entity-type="biddingMaterial" :entity-id="(row as BiddingMaterial).id" />
          <ElButton link type="danger" @click="handleDelete(row as BiddingMaterial)"
            >删除</ElButton
          >
        </template>
      </DynamicTable>
    </div>

    <!-- 分页 -->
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

    <!-- 上传弹窗 -->
    <UploadDialog v-model="uploadVisible" :categories="categories" @success="fetchList" />

    <!-- 借阅申请弹窗 -->
    <BorrowApplyDialog
      v-model="borrowVisible"
      :material-id="borrowTarget?.id ?? null"
      :material-name="borrowTarget?.name ?? ''"
    />

    <!-- 文件预览弹窗 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />

    <!-- 材料详情抽屉（含基本信息就地编辑） -->
    <AssetDetailDrawer
      v-model="detailVisible"
      v-model:edit-mode="detailEditMode"
      title="材料详情"
      :field-location="{ menu: 'bidding', subPage: 'bidding_material', subModule: 'material_detail' }"
      :entity="(detailTarget as unknown as Record<string, unknown>) || undefined"
      :attachments="detailAttachments"
      editable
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

  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Document } from '@element-plus/icons-vue'
  import {
    getMaterialList,
    getCategoryList,
    deleteMaterial,
    type BiddingMaterial,
    type MaterialCategory
  } from '@/api/biddingMaterial'
  import { useExcelExport } from '@/composables/useExcelExport'
  import {
    fetchExportColumns,
    type ExportFormatterMap
  } from '@/components/DynamicForm/exportColumns'
  import type { ExportColumn } from '@/utils/exportExcel'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import AssetDetailDrawer, {
    type DetailAttachment
  } from '@/components/AssetDetailDrawer/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { downloadFile, batchDownloadFiles } from '@/utils/fileAsset'
  import UploadDialog from './UploadDialog.vue'
  import BorrowApplyDialog from './BorrowApplyDialog.vue'
  import MaterialInfoEdit from './MaterialInfoEdit.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'MaterialListPanel' })

  const props = defineProps<{
    /** 当前选中的分类 id，0 表示全部 */
    categoryId: number
  }>()

  /** 取材料附件文件名清单（兼容早期无附件的兜底：用材料名 + pdf） */
  function resolveFileNames(row: BiddingMaterial): string[] {
    const names = (row.attachments || []).map((a) => a.fileName).filter(Boolean)
    return names.length ? names : [`${row.name}.pdf`]
  }

  const loading = ref(false)
  const tableData = ref<BiddingMaterial[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterName = ref('')
  const categories = ref<MaterialCategory[]>([])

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

  // 分类切换时回到第一页重新拉取
  watch(
    () => props.categoryId,
    () => {
      pagination.page = 1
      fetchList()
    }
  )

  // 导出：配置驱动主体列(跟随 material_edit 编排增删) + 固定前后系统列（材料为扁平实体，无子明细）
  const materialFormatters: ExportFormatterMap = {
    categoryId: (_v, row) => (row.categoryName as string) ?? ''
  }
  const materialLeadColumns: ExportColumn[] = [{ prop: 'code', label: '材料编号' }]
  const materialTailColumns: ExportColumn[] = [
    { prop: 'fileFormat', label: '文件格式' },
    { prop: 'fileSize', label: '文件大小(KB)' },
    { prop: 'uploader', label: '上传人' },
    { prop: 'uploadTime', label: '上传时间' },
    { prop: 'auditStatus', label: '审核状态' },
    { prop: 'auditor', label: '审核人' },
    { prop: 'auditTime', label: '审核时间' },
    { prop: 'auditRemark', label: '审核意见' }
  ]
  const exportMainColumns = ref<ExportColumn[]>([])
  const buildExportColumns = (): ExportColumn[] => [
    ...materialLeadColumns,
    ...exportMainColumns.value,
    ...materialTailColumns
  ]
  const { exporting, progressText, handleExport } = useExcelExport<BiddingMaterial>({
    fetchAll: async () => {
      const { data } = await getMaterialList({
        categoryId: props.categoryId || undefined,
        name: filterName.value || undefined,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    columns: buildExportColumns,
    fileName: '标书材料库'
  })
  // 拉取配置驱动的导出主体列(跟随 material_edit 编排)
  async function loadExportColumns() {
    exportMainColumns.value = await fetchExportColumns(
      { menu: 'bidding', subPage: 'bidding_material', subModule: 'material_edit' },
      materialFormatters
    )
  }

  // 上传弹窗
  const uploadVisible = ref(false)

  // 借阅申请弹窗
  const borrowVisible = ref(false)
  const borrowTarget = ref<BiddingMaterial | null>(null)
  function handleBorrow(row: BiddingMaterial) {
    borrowTarget.value = row
    borrowVisible.value = true
  }

  // 文件预览 / 下载
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)
  function handlePreview(row: BiddingMaterial) {
    // 多附件时预览首个文件，其余可在详情抽屉逐个预览
    previewFile.value = resolveFileNames(row)[0]
    previewVisible.value = true
  }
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
        `确定删除材料"${row.name}"吗？删除后可在回收站恢复。`,
        '提示',
        { type: 'warning' }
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
    loadExportColumns()
  }

  defineExpose({ init, fetchList, loadCategories })
</script>

<style lang="scss" scoped>
  .material-list-panel {
    height: 100%;
    display: flex;
    flex-direction: column;

    .panel-toolbar {
      flex-shrink: 0;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;

      .toolbar-search {
        width: 260px;
      }

      .toolbar-actions {
        display: flex;
        gap: 12px;
      }
    }

    .table-container {
      flex: 1;
      overflow: hidden;
    }

    .pagination-container {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
      flex-shrink: 0;
    }
  }
</style>


