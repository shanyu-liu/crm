<!-- 档案归档页面：归档记录查询、发起/批量归档、重新归档与删除（提交即归档，不走审批） -->
<template>
  <div class="contract-archive">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="归档编号">
          <ElInput
            v-model="filterForm.archiveNo"
            placeholder="输入归档编号，支持模糊搜索"
            clearable
          />
        </ElFormItem>
        <ElFormItem label="合同编号">
          <ElInput v-model="filterForm.contractCode" placeholder="输入合同编号" clearable />
        </ElFormItem>
        <ElFormItem label="合同名称">
          <RemoteNameSelect
            v-model="filterForm.contractName"
            :fetcher="searchContractNames"
            placeholder="请选择合同名称"
          />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <CustomerNameSelect v-model="filterForm.customerName" />
        </ElFormItem>
        <ElFormItem label="归档人">
          <!-- 可搜索下拉，显示「姓名（工号）」，选中值为人员档案编号（D1） -->
          <RemotePersonSelect v-model="filterForm.archivistId" placeholder="请选择归档人" />
        </ElFormItem>
        <ElFormItem label="归档类型">
          <ElSelect v-model="filterForm.archiveType" placeholder="全部" clearable>
            <ElOption label="原件" value="原件" />
            <ElOption label="扫描件" value="扫描件" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="归档时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            clearable
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>
    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <!-- 表格操作区：与其他列表页一致，独占一行靠右 -->
      <div class="table-header">
        <!-- 工具栏按钮按 contract:archive:* 按钮权限显隐 -->
        <ElButton
          v-if="can('export')"
          :icon="Download"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ElButton v-if="can('batch-archive')" :icon="Upload" @click="batchVisible = true"
          >批量归档</ElButton
        >
        <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="openApply"
          >发起归档</ElButton
        >
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「合同归档/列表列」编排决定 -->
        <DynamicTable
          menu="contract"
          sub-page="contract_archive"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          empty-text="暂无归档记录"
          :action-width="320"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 操作列：全部无权限时整列隐藏；记录均为已归档（提交即归档），重新归档与删除逐行可用 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('detail')"
              link
              type="primary"
              @click="openDetail(row as ArchiveRecord)"
              >详情</ElButton
            >
            <ElButton
              v-if="can('detail') && row.archiveType === '扫描件'"
              link
              type="primary"
              @click="showAttachments(row as ArchiveRecord)"
              >查看附件</ElButton
            >
            <ElButton
              v-if="can('re-archive')"
              link
              type="primary"
              @click="openReArchive(row as ArchiveRecord)"
              >重新归档</ElButton
            >
            <ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="handleDelete(row as ArchiveRecord)"
              >删除</ElButton
            >
            <!-- 「操作日志」作为整组行内操作的标注锚点（class 透传到组件根按钮） -->
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="contractArchive"
              :entity-id="(row as ArchiveRecord).id"
            />
          </template>
        </DynamicTable>
      </div>
      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @size-change="fetchList"
          @current-change="fetchList"
        />
      </div>
    </ElCard>

    <!-- 发起归档与重新归档共用：传入 record 即重新归档（关联合同、归档类型不可改） -->
    <ArchiveApplyDialog
      v-model:open="applyVisible"
      :record="reArchiveRecord"
      @success="fetchList"
    />
    <!-- 批量归档：与批量起拟同一交互（上传 → 匹配预览与确认 → 完成） -->
    <BatchArchiveDialog v-model:open="batchVisible" @success="fetchList" />
    <ElDrawer
      class="crm-detail-drawer"
      v-model="attachmentVisible"
      title="扫描件附件"
      size="1600px"
      append-to-body
    >
      <ElEmpty v-if="!selectedAttachments.length" description="暂无扫描件附件" />
      <div v-else class="archive-attachment-previews">
        <ElCard
          v-for="(name, index) in selectedAttachments"
          :key="`${name}-${index}`"
          shadow="never"
        >
          <template #header>
            <div class="attachment-preview-header">
              <span>{{ name }}</span>
              <ElTag size="small">{{ getFileExt(name).toUpperCase() || '文件' }}</ElTag>
            </div>
          </template>
          <div class="attachment-preview-content">
            <ElIcon><Document /></ElIcon>
            <span>{{ getFileKind(name) === 'image' ? '扫描件图片预览' : '扫描件文件预览' }}</span>
            <small>{{ name }}</small>
          </div>
        </ElCard>
      </div>
    </ElDrawer>
    <ArchiveDetailDrawer v-model:open="detailVisible" :archive-id="detailId" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download, Upload, Document } from '@element-plus/icons-vue'
  import { getArchiveList, deleteArchive, type ArchiveRecord } from '@/api/contractFlow'
  import { useArchiveExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import { searchContractNames } from '@/components/business/RemoteNameSelect/sources'
  import ArchiveApplyDialog from './components/ArchiveApplyDialog.vue'
  import BatchArchiveDialog from './components/BatchArchiveDialog.vue'
  import ArchiveDetailDrawer from './components/ArchiveDetailDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useAuth } from '@/composables/useAuth'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { getFileExt, getFileKind } from '@/utils/fileAsset'

  defineOptions({ name: 'ContractArchive' })

  // 按钮权限：行内操作全部无权限时整列隐藏
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`contract:archive:${action}`)
  const hasAnyRowAction = computed(() =>
    ['detail', 're-archive', 'delete', 'audit-log'].some((a) => can(a))
  )

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('contract-archive')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  const loading = ref(false)
  const tableData = ref<ArchiveRecord[]>([])
  const attachmentVisible = ref(false)
  const selectedAttachments = ref<string[]>([])

  function showAttachments(record: ArchiveRecord) {
    selectedAttachments.value = record.attachments || []
    attachmentVisible.value = true
  }
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    archiveNo: '',
    contractCode: '',
    contractName: '',
    customerName: '',
    // 归档人人员档案编号（D1 精确匹配）
    archivistId: null as number | null,
    archiveType: '',
    // 归档时间范围 [起, 止]，daterange 组件绑定
    dateRange: undefined as [string, string] | undefined
  })

  /** 构造查询参数：列表与导出共用，避免筛选项两处维护漂移 */
  function buildQuery() {
    return {
      archiveNo: filterForm.archiveNo || undefined,
      contractCode: filterForm.contractCode || undefined,
      contractName: filterForm.contractName || undefined,
      customerName: filterForm.customerName || undefined,
      archivistId: filterForm.archivistId ?? undefined,
      archiveType: filterForm.archiveType || undefined,
      startTime: filterForm.dateRange?.[0],
      endTime: filterForm.dateRange?.[1]
    }
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getArchiveList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取归档记录失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }
  function handleReset() {
    Object.assign(filterForm, {
      archiveNo: '',
      contractCode: '',
      contractName: '',
      customerName: '',
      archivistId: null,
      archiveType: '',
      dateRange: undefined
    })
    handleSearch()
  }

  // 导出：主表列跟随列表列（见 exportConfig.ts）
  const { exporting, progressText, handleExport } = useArchiveExport(
    () => fetchAllPages((p) => getArchiveList({ ...buildQuery(), ...p })),
    listColumns,
    hiddenCodes
  )

  // 发起归档 / 重新归档：同一弹窗，reArchiveRecord 为空即发起
  const applyVisible = ref(false)
  const reArchiveRecord = ref<ArchiveRecord | null>(null)
  function openApply() {
    reArchiveRecord.value = null
    applyVisible.value = true
  }
  function openReArchive(row: ArchiveRecord) {
    reArchiveRecord.value = row
    applyVisible.value = true
  }

  // 归档记录详情：按 id 打开只读抽屉，抽屉内取最新数据
  const detailVisible = ref(false)
  const detailId = ref<number | null>(null)
  function openDetail(row: ArchiveRecord) {
    detailId.value = row.id
    detailVisible.value = true
  }

  /** 删除归档记录：二次确认后删除，服务端按剩余记录同步所属合同的归档标记 */
  async function handleDelete(row: ArchiveRecord) {
    try {
      await ElMessageBox.confirm(
        `确定删除归档记录「${row.contractName}（${row.archiveType}归档）」吗？删除后不可恢复。`,
        '删除归档记录',
        { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
      )
      await deleteArchive(row.id)
      ElMessage.success('归档记录已删除')
      // 删掉当前页最后一条时回退一页，避免停在空页
      if (tableData.value.length === 1 && pagination.page > 1) pagination.page -= 1
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }

  // 批量归档：上传扫描件按文件名识别合同编号
  const batchVisible = ref(false)

  onMounted(() => {
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .contract-archive {
    // 筛选卡片 + 表格卡片分块骨架，与其他列表页共用
    @include listPageLayout;

    .archive-attachment-previews {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 16px;
    }

    .attachment-preview-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      overflow-wrap: anywhere;
    }

    .attachment-preview-content {
      display: flex;
      min-height: 320px;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      color: var(--el-text-color-secondary);
      background: var(--el-fill-color-light);

      .el-icon {
        font-size: 56px;
        color: var(--el-color-primary-light-3);
      }

      small {
        overflow-wrap: anywhere;
      }
    }

    // 表格操作区：独占一行靠右，与合同列表的 table-header 一致
    .table-card .table-header {
      display: flex;
      flex-shrink: 0;
      gap: 12px;
      align-items: center;
      justify-content: flex-end;
      margin-bottom: 16px;

      // flex 容器下清除 Element 相邻按钮默认 margin，间距统一由 gap 控制
      :deep(.el-button + .el-button) {
        margin-left: 0;
      }
    }
  }
</style>
