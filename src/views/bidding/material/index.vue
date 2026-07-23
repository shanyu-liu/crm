<!-- 标书材料库页面：材料筛选、列表、上传、复用、任务分工、删除 -->
<template>
  <div class="bidding-material">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="材料名称">
          <ElInput v-model="filterForm.name" placeholder="输入材料名称" clearable />
        </ElFormItem>
        <ElFormItem label="材料类型">
          <ElSelect v-model="filterForm.materialType" placeholder="请选择" clearable>
            <ElOption v-for="t in MATERIAL_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton type="primary" :icon="Plus" @click="uploadVisible = true">上传材料</ElButton>
        <ElButton plain :icon="CopyDocument" @click="openReuse">材料复用</ElButton>
        <ElButton
          plain
          type="primary"
          :icon="Download"
          :disabled="!selectedRows.length"
          @click="handleBatchDownload"
          >批量下载{{ selectedRows.length ? `(${selectedRows.length})` : '' }}</ElButton
        >
      </div>

      <div class="table-container">
        <ElTable
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无标书材料数据"
          @selection-change="handleSelectionChange"
        >
          <ElTableColumn type="selection" width="46" align="center" />
          <ElTableColumn prop="name" label="材料名称" min-width="200" show-overflow-tooltip />
          <ElTableColumn prop="materialType" label="材料类型" width="120" align="center">
            <template #default="{ row }">
              <ElTag :type="typeTagMap[row.materialType]" size="small" disable-transitions>
                {{ row.materialType }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="fileFormat" label="文件格式" width="100" align="center" />
          <ElTableColumn prop="fileSize" label="文件大小(KB)" width="110" align="right" />
          <ElTableColumn prop="description" label="材料说明" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.description || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="uploader" label="上传人" width="110" />
          <ElTableColumn prop="uploadTime" label="上传时间" width="160" align="center" />
          <ElTableColumn label="操作" width="340" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleDetail(row as BiddingMaterial)"
                >查看详情</ElButton
              >
              <ElButton link type="primary" @click="handlePreview(row as BiddingMaterial)"
                >预览</ElButton
              >
              <ElButton link type="primary" @click="handleDownloadRow(row as BiddingMaterial)"
                >下载</ElButton
              >
              <ElButton link type="primary" @click="openHistory((row as BiddingMaterial).id)"
                >操作日志</ElButton
              >
              <ElButton link type="danger" @click="handleDelete(row as BiddingMaterial)"
                >删除</ElButton
              >
            </template>
          </ElTableColumn>
        </ElTable>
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
    </ElCard>

    <!-- 上传材料弹窗 -->
    <ElDialog v-model="uploadVisible" title="上传标书材料" width="560px" @closed="resetUploadForm">
      <ElForm ref="uploadFormRef" :model="uploadForm" :rules="uploadRules" label-width="100px">
        <ElFormItem label="材料名称" prop="name">
          <ElInput v-model="uploadForm.name" placeholder="请输入材料名称" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="材料类型" prop="materialType">
          <ElSelect
            v-model="uploadForm.materialType"
            placeholder="请选择材料类型"
            style="width: 100%"
          >
            <ElOption v-for="t in MATERIAL_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="文件" prop="fileName">
          <ElUpload
            :auto-upload="false"
            :limit="1"
            :on-change="handleFileChange"
            :on-remove="handleFileRemove"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg"
          >
            <ElButton :icon="Upload">选择文件</ElButton>
            <template #tip>
              <div class="upload-tip">支持 PDF/Word/Excel/图片，单文件 ≤50MB</div>
            </template>
          </ElUpload>
        </ElFormItem>
        <ElFormItem label="材料说明">
          <ElInput
            v-model="uploadForm.description"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="请输入材料说明"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="uploadVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleUpload">确定</ElButton>
      </template>
    </ElDialog>

    <!-- 材料复用弹窗 -->
    <ElDialog v-model="reuseVisible" title="材料复用" width="640px">
      <ElTable :data="reuseCandidates" border height="360" @selection-change="handleReuseSelection">
        <ElTableColumn type="selection" width="50" align="center" />
        <ElTableColumn prop="name" label="材料名称" min-width="180" show-overflow-tooltip />
        <ElTableColumn prop="materialType" label="材料类型" width="110" align="center" />
        <ElTableColumn prop="uploadTime" label="上传时间" width="160" align="center" />
      </ElTable>
      <template #footer>
        <ElButton @click="reuseVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="reuseLoading" @click="handleReuse">确认复用</ElButton>
      </template>
    </ElDialog>

    <!-- 文件预览弹窗 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />

    <!-- 材料详情抽屉 -->
    <AssetDetailDrawer
      v-model="detailVisible"
      title="材料详情"
      :fields="detailFields"
      :attachments="detailAttachments"
    />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="biddingMaterial"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import {
    ElMessage,
    ElMessageBox,
    type FormInstance,
    type FormRules,
    type UploadFile
  } from 'element-plus'
  import { Search, Plus, Upload, CopyDocument, Download } from '@element-plus/icons-vue'
  import {
    getMaterialList,
    uploadMaterial,
    deleteMaterial,
    reuseMaterials,
    type BiddingMaterial
  } from '@/api/bidding'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import AssetDetailDrawer, {
    type DetailField,
    type DetailAttachment
  } from '@/components/AssetDetailDrawer/index.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import { downloadFile, batchDownloadFiles } from '@/utils/fileAsset'

  defineOptions({ name: 'BiddingMaterial' })

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  /** 打开某条材料的操作日志 */
  function openHistory(id: number) {
    historyId.value = id
    historyVisible.value = true
  }

  const FORMAT_EXT_MAP: Record<string, string> = {
    PDF: 'pdf',
    Word: 'docx',
    Excel: 'xlsx',
    图片: 'jpg'
  }

  /** 由材料名称与文件格式推导展示用文件名（mock 无独立文件名字段时兜底） */
  function resolveFileName(row: BiddingMaterial): string {
    const ext = FORMAT_EXT_MAP[row.fileFormat] || 'pdf'
    return `${row.name}.${ext}`
  }

  const MATERIAL_TYPES = ['企业资信', '技术资料', '业绩资料', '人员资料']
  const typeTagMap: Record<string, 'primary' | 'success' | 'warning' | 'info'> = {
    企业资信: 'primary',
    技术资料: 'success',
    业绩资料: 'warning',
    人员资料: 'info'
  }

  const loading = ref(false)
  const tableData = ref<BiddingMaterial[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({ name: '', materialType: '' })

  // 上传弹窗
  const uploadVisible = ref(false)
  const submitLoading = ref(false)
  const uploadFormRef = ref<FormInstance>()
  const initialUpload = () => ({
    name: '',
    materialType: '',
    fileName: '',
    fileFormat: '',
    fileSize: 0,
    description: ''
  })
  const uploadForm = reactive(initialUpload())
  const uploadRules: FormRules = {
    name: [{ required: true, message: '请输入材料名称', trigger: 'blur' }],
    materialType: [{ required: true, message: '请选择材料类型', trigger: 'change' }],
    fileName: [{ required: true, message: '请选择文件', trigger: 'change' }]
  }

  // 复用弹窗
  const reuseVisible = ref(false)
  const reuseLoading = ref(false)
  const reuseCandidates = ref<BiddingMaterial[]>([])
  const reuseSelectedIds = ref<number[]>([])

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getMaterialList({
        name: filterForm.name || undefined,
        materialType: filterForm.materialType || undefined,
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

  function handleReset() {
    Object.assign(filterForm, { name: '', materialType: '' })
    handleSearch()
  }

  /** 校验文件大小与格式，记录文件信息 */
  function handleFileChange(file: UploadFile) {
    const raw = file.raw
    if (raw && raw.size > 50 * 1024 * 1024) {
      ElMessage.error('文件大小不得超过50MB')
      uploadForm.fileName = ''
      return
    }
    uploadForm.fileName = file.name
    uploadForm.fileSize = Math.round((file.size || 0) / 1024)
    uploadForm.fileFormat = file.name.split('.').pop()?.toUpperCase() || ''
  }

  function handleFileRemove() {
    uploadForm.fileName = ''
    uploadForm.fileSize = 0
    uploadForm.fileFormat = ''
  }

  async function handleUpload() {
    try {
      await uploadFormRef.value?.validate()
      submitLoading.value = true
      await uploadMaterial({ ...uploadForm })
      ElMessage.success('材料上传成功')
      uploadVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetUploadForm() {
    uploadFormRef.value?.resetFields()
    Object.assign(uploadForm, initialUpload())
  }

  async function handleDelete(row: BiddingMaterial) {
    try {
      await ElMessageBox.confirm(`确定删除材料"${row.name}"吗？`, '提示', { type: 'warning' })
      await deleteMaterial(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  async function openReuse() {
    reuseVisible.value = true
    const { data } = await getMaterialList({ page: 1, pageSize: 100 })
    reuseCandidates.value = data?.list || []
  }

  function handleReuseSelection(rows: BiddingMaterial[]) {
    reuseSelectedIds.value = rows.map((r) => r.id)
  }

  async function handleReuse() {
    if (!reuseSelectedIds.value.length) {
      ElMessage.warning('请选择要复用的材料')
      return
    }
    try {
      reuseLoading.value = true
      const { data } = await reuseMaterials(null, reuseSelectedIds.value)
      ElMessage.success(`已复用${data?.count ?? reuseSelectedIds.value.length}份材料`)
      reuseVisible.value = false
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '复用失败')
    } finally {
      reuseLoading.value = false
    }
  }

  // 多选与批量下载
  const selectedRows = ref<BiddingMaterial[]>([])
  function handleSelectionChange(rows: BiddingMaterial[]) {
    selectedRows.value = rows
  }
  async function handleBatchDownload() {
    if (!selectedRows.value.length) {
      ElMessage.warning('请先勾选要下载的材料')
      return
    }
    const files = selectedRows.value.map((r) => resolveFileName(r))
    const count = await batchDownloadFiles(files)
    ElMessage.success(`已开始下载 ${count} 个材料`)
  }

  // 单条预览 / 下载
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)
  function handlePreview(row: BiddingMaterial) {
    previewFile.value = resolveFileName(row)
    previewVisible.value = true
  }
  function handleDownloadRow(row: BiddingMaterial) {
    downloadFile(resolveFileName(row))
  }

  // 查看详情
  const detailVisible = ref(false)
  const detailFields = ref<DetailField[]>([])
  const detailAttachments = ref<DetailAttachment[]>([])
  function handleDetail(row: BiddingMaterial) {
    detailFields.value = [
      { label: '材料名称', value: row.name, span: 2 },
      { label: '材料类型', value: row.materialType },
      { label: '文件格式', value: row.fileFormat },
      { label: '文件大小', value: `${row.fileSize} KB` },
      { label: '上传人', value: row.uploader },
      { label: '上传时间', value: row.uploadTime, span: 2 },
      { label: '材料说明', value: row.description, span: 2 }
    ]
    detailAttachments.value = [{ label: '材料文件', fileName: resolveFileName(row) }]
    detailVisible.value = true
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .bidding-material {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        padding: 12px 20px;
      }

      .filter-form {
        @include responsiveFilterForm();
      }
    }

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        flex-shrink: 0;
        margin-bottom: 16px;
        display: flex;
        gap: 12px;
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

    .upload-tip {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }
  }
</style>
