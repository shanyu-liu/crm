<!-- 档案归档页面：归档审批记录查询、作废与恢复有效审批 -->
<template>
  <div class="contract-archive">
    <ElTabs v-model="activeTab" class="valid-tabs" @tab-change="handleTabChange">
      <ElTabPane label="有效归档" name="active" />
      <ElTabPane label="已作废" name="void" />
    </ElTabs>
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="档案编号">
          <ElInput v-model="filterForm.archiveNo" placeholder="输入档案编号" clearable />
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
        <ElFormItem label="档案管理员">
          <!-- 显示「姓名（工号）」，选中值为人员档案编号（D1） -->
          <RemotePersonSelect v-model="filterForm.archivistId" placeholder="请选择档案管理员" />
        </ElFormItem>
        <ElFormItem label="归档类型">
          <ElSelect v-model="filterForm.archiveType" placeholder="全部" clearable>
            <ElOption label="原件" value="原件" />
            <ElOption label="扫描件" value="扫描件" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="审批状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.status"
            placeholder="全部"
            clearable
          >
            <ElOption label="审批中" value="审批中" />
            <ElOption label="已通过" value="已通过" />
            <ElOption label="已驳回" value="已驳回" />
            <ElOption label="已撤回" value="已撤回" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="申请时间">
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
          >发起归档申请</ElButton
        >
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「合同归档/列表列」编排决定；status 条件色标签走插槽 -->
        <DynamicTable
          menu="contract"
          sub-page="contract_archive"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          empty-text="暂无归档记录"
          :action-width="260"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 归档状态即审批状态 -->
          <template #col:status="{ row }">
            <ElTag :type="archiveStatusTagType(row.status)" size="small" disable-transitions>
              {{ row.status }}
            </ElTag>
          </template>
          <template #col:voidStatus="{ row }">
            <ElTag :type="row.voidStatus === '已作废' ? 'danger' : 'success'" size="small">
              {{ row.voidStatus === '已作废' ? '已作废' : '有效' }}
            </ElTag>
          </template>
          <!-- 操作列：全部无权限时整列隐藏 -->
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
              v-if="can('void') && activeTab === 'active' && row.status === '已通过'"
              link
              type="danger"
              :disabled="row.voidApprovalStatus === '审批中'"
              @click="handleVoid(row as ArchiveRecord)"
            >
              {{ row.voidApprovalStatus === '审批中' ? '作废审批中' : '作废' }}
            </ElButton>
            <ElButton
              v-if="can('restore') && activeTab === 'void'"
              link
              type="success"
              :disabled="row.restoreStatus === '审批中'"
              @click="handleRestore(row as ArchiveRecord)"
            >
              {{ row.restoreStatus === '审批中' ? '恢复审批中' : '恢复有效' }}
            </ElButton>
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

    <ArchiveApplyDialog v-model:open="applyVisible" @success="fetchList" />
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
  import { Plus, Download, Upload } from '@element-plus/icons-vue'
  import {
    getArchiveList,
    voidArchive,
    restoreArchive,
    type ArchiveRecord
  } from '@/api/contractFlow'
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
  import { archiveStatusTagType } from './constants'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useAuth } from '@/composables/useAuth'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { Document } from '@element-plus/icons-vue'
  import { getFileExt, getFileKind } from '@/utils/fileAsset'

  defineOptions({ name: 'ContractArchive' })

  // 按钮权限：行内操作全部无权限时整列隐藏
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`contract:archive:${action}`)
  const hasAnyRowAction = computed(() =>
    ['detail', 'void', 'restore', 'audit-log'].some((a) => can(a))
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
  const activeTab = ref<'active' | 'void'>('active')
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
    // 档案管理员人员档案编号（D1 精确匹配）
    archivistId: null as number | null,
    archiveType: '',
    status: '',
    // 申请时间范围 [起, 止]，daterange 组件绑定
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
      status: filterForm.status || undefined,
      voidStatus: (activeTab.value === 'void' ? '已作废' : '正常') as '已作废' | '正常',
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
      status: '',
      dateRange: undefined
    })
    handleSearch()
  }

  // 导出：主表列跟随列表列（见 exportConfig.ts），审批历史子表随附
  const { exporting, progressText, handleExport } = useArchiveExport(
    () => fetchAllPages((p) => getArchiveList({ ...buildQuery(), ...p })),
    listColumns,
    hiddenCodes
  )

  // 归档申请
  const applyVisible = ref(false)
  function openApply() {
    applyVisible.value = true
  }

  function handleTabChange() {
    pagination.page = 1
    fetchList()
  }

  // 归档记录详情：按 id 打开只读抽屉，抽屉内取最新数据
  const detailVisible = ref(false)
  const detailId = ref<number | null>(null)
  function openDetail(row: ArchiveRecord) {
    detailId.value = row.id
    detailVisible.value = true
  }

  async function handleVoid(row: ArchiveRecord) {
    try {
      await ElMessageBox.confirm(
        '提交后将进入归档作废审批，审批通过后移入“已作废”。',
        '发起作废审批',
        {
          type: 'warning',
          confirmButtonText: '提交审批',
          cancelButtonText: '取消'
        }
      )
      await voidArchive(row.id)
      ElMessage.success('归档作废申请已提交审批')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }

  async function handleRestore(row: ArchiveRecord) {
    try {
      await ElMessageBox.confirm(
        '提交后将进入恢复有效审批，审批通过后该归档记录恢复有效。',
        '发起恢复有效审批',
        {
          type: 'warning',
          confirmButtonText: '提交审批',
          cancelButtonText: '取消'
        }
      )
      await restoreArchive(row.id)
      ElMessage.success('恢复有效申请已提交审批')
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

    .valid-tabs {
      flex-shrink: 0;
      margin-bottom: -16px;
    }
  }
</style>
