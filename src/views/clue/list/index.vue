<!-- 线索列表页：爬虫抓取与手工录入的线索统一管理，支持筛选、录入、查看、删除 -->
<template>
  <div class="clue-list">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="线索来源">
          <ElSelect v-model="filterForm.sourceType" placeholder="请选择" clearable>
            <ElOption
              v-for="opt in CLUE_SOURCE_TYPE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="分配状态">
          <ElSelect v-model="filterForm.assignStatus" placeholder="请选择" clearable>
            <ElOption
              v-for="o in CLUE_ASSIGN_STATUS_OPTIONS"
              :key="o.value"
              :label="o.label"
              :value="o.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect v-model="filterForm.ownerId" placeholder="请选择" clearable filterable>
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect v-model="filterForm.creatorName" placeholder="请选择" clearable filterable>
            <ElOption v-for="name in creatorOptions" :key="name" :label="name" :value="name" />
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
      <div class="table-toolbar">
        <ElButton type="primary" :icon="Plus" @click="openCreate">新增线索</ElButton>
        <ElButton :icon="Upload" @click="importVisible = true">批量导入</ElButton>
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「线索列表/列表列」编排决定；派生列(地区/转化状态)与链接列走插槽 -->
        <DynamicTable
          menu="clue"
          sub-page="clue_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          height="100%"
          empty-text="暂无线索"
          :action-width="300"
        >
          <!-- 客户名称：链接跳详情 -->
          <template #col:customerName="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">{{
              row.customerName
            }}</ElButton>
          </template>
          <!-- 地区：由 regionPath 数组派生 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"，不细分平台） -->
          <template #col:source="{ row }">{{ sourceTypeMap[row.sourceType] || '-' }}</template>
          <!-- 关联来源：合同到期→合同ID/名称，投标未中标→项目ID/名称，可点击跳转对应详情 -->
          <template #col:sourceRef="{ row }">
            <ElButton
              v-if="(row.sourceType === 3 || row.sourceType === 4) && row.sourceRefId"
              link
              type="primary"
              @click="handleViewSourceRef(row as Clue)"
              >{{ formatSourceRef(row as Clue) }}</ElButton
            >
            <span v-else>-</span>
          </template>
          <!-- 转化状态：converted 布尔派生 -->
          <template #col:converted="{ row }">
            <ElTag v-if="row.converted" size="small" type="success" disable-transitions
              >已转商机</ElTag
            >
            <span v-else>-</span>
          </template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">详情</ElButton>
            <ElButton
              link
              type="success"
              :disabled="row.converted"
              @click="handleConvert(row as Clue)"
              >{{ row.converted ? '已转商机' : '转商机' }}</ElButton
            >
            <ElButton link type="primary" @click="openHistory(row as Clue)">操作日志</ElButton>
            <ElButton link type="danger" @click="handleDelete(row as Clue)">删除</ElButton>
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
    </ElCard>

    <!-- 手工录入弹窗 -->
    <ClueForm v-model:open="formVisible" @success="handleFormSuccess" />
    <!-- 线索详情抽屉 -->
    <ClueDetailDrawer v-model:open="detailVisible" :clue-id="currentId" @converted="fetchList" />
    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer v-model:open="historyVisible" entity-type="clue" :entity-id="historyId" />
    <!-- 批量导入对话框 -->
    <ImportDialog
      v-model="importVisible"
      object-name="线索"
      :fields="CLUE_IMPORT_FIELDS"
      :preload="preloadClueRefs"
      :enrich="enrichClueRow"
      :submit-row="submitClueRow"
      @success="handleImportSuccess"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Download, Upload } from '@element-plus/icons-vue'
  import {
    getClueList,
    getClueCreatorOptions,
    deleteClue,
    convertClueToOpportunity,
    formatClueRegion,
    clueAssignStatusMap,
    sourceTypeMap,
    CLUE_ASSIGN_STATUS_OPTIONS,
    CLUE_SOURCE_TYPE_OPTIONS,
    type Clue
  } from '@/api/clue'
  import { getUserList } from '@/api/organization'
  import { useClueExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ClueForm from './components/ClueForm.vue'
  import ClueDetailDrawer from './components/ClueDetailDrawer.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import {
    CLUE_IMPORT_FIELDS,
    preloadClueRefs,
    enrichClueRow,
    submitClueRow
  } from './importConfig'

  defineOptions({ name: 'ClueList' })

  interface UserOption {
    id: number
    name: string
  }

  const router = useRouter()

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    sourceType: undefined as number | undefined,
    assignStatus: undefined as number | undefined,
    ownerId: undefined as number | undefined,
    creatorName: undefined as string | undefined
  })
  const userOptions = ref<UserOption[]>([])
  // 创建人筛选选项（从现有线索去重，含「系统爬虫」「系统」等非人员账户）
  const creatorOptions = ref<string[]>([])

  // 配置驱动表格标签配色：分配状态列（assignStatus）走 tagMaps，沿用既有 clueAssignStatusMap 色彩
  const listTagMaps = { assignStatus: clueAssignStatusMap }

  // 录入弹窗 / 详情抽屉 / 批量导入
  const formVisible = ref(false)
  const detailVisible = ref(false)
  const importVisible = ref(false)
  const currentId = ref<number | null>(null)
  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: Clue) {
    historyId.value = row.id
    historyVisible.value = true
  }

  /** 批量导入结束后刷新列表 */
  function handleImportSuccess() {
    fetchList()
  }

  /** 加载负责人下拉选项 */
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 加载创建人筛选下拉选项（从现有线索去重） */
  async function loadCreators() {
    try {
      const { data } = await getClueCreatorOptions()
      creatorOptions.value = data || []
    } catch {
      creatorOptions.value = []
    }
  }

  /** 关联来源列展示文本：合同到期→合同名，投标未中标→项目名，兜底显示 ID */
  function formatSourceRef(row: Clue) {
    if (row.sourceType === 3) return row.sourceRefName || `合同#${row.sourceRefId}`
    if (row.sourceType === 4) return row.sourceRefName || `项目#${row.sourceRefId}`
    return '-'
  }

  /** 点击关联来源跳转：合同到期→合同列表、投标未中标→招投标列表，带 detailId 自动打开对应详情 */
  function handleViewSourceRef(row: Clue) {
    if (!row.sourceRefId) return
    const routeName = row.sourceType === 3 ? 'ContractList' : 'BiddingList'
    router.push({ name: routeName, query: { detailId: String(row.sourceRefId) } })
  }

  /** 拉取线索列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getClueList({
        customerName: filterForm.customerName || undefined,
        sourceType: filterForm.sourceType,
        assignStatus: filterForm.assignStatus,
        ownerId: filterForm.ownerId,
        creatorName: filterForm.creatorName || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取线索列表失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主体列跟随「线索列表/线索录入」编排增删，前后固定系统列，配置见 exportConfig.ts；
  // 跟进记录成一个 Sheet，通过线索ID+客户名称关联主表
  const { exporting, progressText, handleExport, loadExportColumns } = useClueExport(filterForm)

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      customerName: '',
      sourceType: undefined,
      assignStatus: undefined,
      ownerId: undefined,
      creatorName: undefined
    })
    handleSearch()
  }

  /** 打开手工录入弹窗 */
  function openCreate() {
    formVisible.value = true
  }

  /** 录入成功后刷新列表 */
  function handleFormSuccess() {
    fetchList()
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Clue) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 线索转商机（二次确认，成功后刷新列表） */
  async function handleConvert(row: Clue) {
    try {
      await ElMessageBox.confirm(
        `确定将线索「${row.customerName}」转为商机吗？转化后可在商机模块继续跟进。`,
        '转商机',
        { type: 'warning' }
      )
      await convertClueToOpportunity(row.id)
      ElMessage.success('已转为商机')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '转商机失败')
      }
    }
  }

  /** 删除线索（二次确认） */
  async function handleDelete(row: Clue) {
    try {
      await ElMessageBox.confirm(`确定删除线索「${row.customerName}」吗？`, '提示', {
        type: 'warning'
      })
      await deleteClue(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(error.message || '删除失败')
      }
    }
  }

  onMounted(() => {
    loadUsers()
    loadCreators()
    fetchList()
    // 拉取配置驱动的导出主体列（跟随线索录入编排）
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .clue-list {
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

      .table-toolbar {
        margin-bottom: 12px;
        flex-shrink: 0;
        display: flex;
        justify-content: flex-end;
        gap: 12px;

        // flex 容器下清除 Element 相邻按钮默认 margin，间距统一由 gap 控制
        :deep(.el-button + .el-button) {
          margin-left: 0;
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
  }
</style>
