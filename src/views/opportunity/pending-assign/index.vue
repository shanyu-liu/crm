<!-- 待分配商机页面：展示自动分配未匹配到负责人的商机，由管理员手动分配 -->
<template>
  <div class="pending-assign">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="创建人">
          <ElSelect v-model="filterForm.creatorId" placeholder="请选择" clearable filterable>
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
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
      <!-- 批量操作栏 -->
      <div class="table-toolbar">
        <ElButton type="primary" :disabled="selectedRows.length === 0" @click="openBatchAssign">
          批量分配{{ selectedRows.length ? `（${selectedRows.length}）` : '' }}
        </ElButton>
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「待分配商机/列表列」编排决定；多选走引擎 selection，name/地域/budget 走插槽 -->
        <DynamicTable
          ref="tableRef"
          menu="opportunity"
          sub-page="opportunity_pending"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          selection
          height="100%"
          empty-text="暂无待分配商机"
          :action-width="160"
          @selection-change="handleSelectionChange"
        >
          <!-- 商机名称：链接跳详情 -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- 地域：由 regions 数组派生 -->
          <template #col:regionsText="{ row }">{{ formatRegionsText(row as Opportunity) }}</template>
          <!-- 商机金额：0 视作未填显示 '-'（保留原逻辑，非引擎 amount 的 "0"） -->
          <template #col:budget="{ row }">{{
            row.budget ? row.budget.toLocaleString() : '-'
          }}</template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)"
              >详情</ElButton
            >
            <ElButton link type="success" @click="openAssign(row as Opportunity)">分配</ElButton>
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
    <!-- 分配负责人弹窗（单条/批量共用） -->
    <ElDialog v-model="assignVisible" :title="isBatch ? '批量分配负责人' : '分配负责人'" width="420px" append-to-body>
      <ElForm label-width="90px">
        <ElFormItem :label="isBatch ? '已选商机' : '商机名称'">
          <span class="assign-oppo-name">{{
            isBatch ? `共 ${selectedRows.length} 条商机` : assignTarget?.name
          }}</span>
        </ElFormItem>
        <ElFormItem label="负责人" required>
          <ElSelect
            v-model="assignOwnerId"
            filterable
            placeholder="请选择负责人"
            style="width: 100%"
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="assignVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="assigning" @click="handleAssign">确认分配</ElButton>
      </template>
    </ElDialog>

    <!-- 商机详情抽屉 -->
    <OpportunityDetail v-model:open="detailVisible" :opportunity-id="currentId" />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Search, Download } from '@element-plus/icons-vue'
  import {
    getPendingAssignList,
    manualAssign,
    batchAssign,
    formatRegionsText,
    type Opportunity
  } from '@/api/opportunity'
  import { getUserList } from '@/api/organization'
  import { usePendingAssignExport } from './exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import OpportunityDetail from '../list/components/OpportunityDetail.vue'

  defineOptions({ name: 'OpportunityPendingAssign' })

  interface UserOption {
    id: number
    name: string
  }

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    name: '',
    customerName: '',
    creatorId: undefined as number | undefined
  })
  const userOptions = ref<UserOption[]>([])

  // 详情抽屉
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)

  // 表格多选
  const tableRef = ref()
  const selectedRows = ref<Opportunity[]>([])

  // 导出：配置驱动主体列(跟随商机 basic_info 编排增删) + 固定前后列，按当前筛选拉全量
  const { exporting, progressText, handleExport, loadExportColumns } =
    usePendingAssignExport(filterForm)

  // 分配弹窗（单条/批量共用，isBatch 区分）
  const assignVisible = ref(false)
  const assigning = ref(false)
  const assignTarget = ref<Opportunity | null>(null)
  const assignOwnerId = ref<number | undefined>(undefined)
  const isBatch = ref(false)

  /** 表格多选变化（DynamicTable 回传泛型行，断言为 Opportunity） */
  function handleSelectionChange(rows: Record<string, unknown>[]) {
    selectedRows.value = rows as unknown as Opportunity[]
  }

  /** 加载可分配的负责人选项 */
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 拉取待分配商机列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getPendingAssignList({
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        creatorId: filterForm.creatorId,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取待分配商机失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { name: '', customerName: '', creatorId: undefined })
    handleSearch()
  }

  /** 查看商机详情 */
  function handleViewDetail(row: Opportunity) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 打开单条分配弹窗 */
  function openAssign(row: Opportunity) {
    isBatch.value = false
    assignTarget.value = row
    assignOwnerId.value = undefined
    assignVisible.value = true
  }

  /** 打开批量分配弹窗 */
  function openBatchAssign() {
    if (selectedRows.value.length === 0) {
      ElMessage.warning('请先勾选待分配商机')
      return
    }
    isBatch.value = true
    assignTarget.value = null
    assignOwnerId.value = undefined
    assignVisible.value = true
  }

  /** 确认分配（单条/批量共用） */
  async function handleAssign() {
    if (!assignOwnerId.value) {
      ElMessage.warning('请选择负责人')
      return
    }
    const owner = userOptions.value.find((u) => u.id === assignOwnerId.value)
    try {
      assigning.value = true
      if (isBatch.value) {
        const ids = selectedRows.value.map((r) => r.id)
        await batchAssign(ids, assignOwnerId.value, owner?.name || '')
        ElMessage.success(`已分配 ${ids.length} 条商机`)
      } else {
        if (!assignTarget.value) return
        await manualAssign(assignTarget.value.id, assignOwnerId.value, owner?.name || '')
        ElMessage.success('分配成功')
      }
      assignVisible.value = false
      // 分配成功后清空勾选态，避免旧行对象残留导致重复分配
      tableRef.value?.clearSelection()
      selectedRows.value = []
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '分配失败')
    } finally {
      assigning.value = false
    }
  }

  onMounted(() => {
    loadUsers()
    fetchList()
    // 拉取配置驱动的导出主体列(跟随商机 basic_info 编排)
    loadExportColumns()
  })
</script>
<style lang="scss" scoped>
  .pending-assign {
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

    .assign-oppo-name {
      color: var(--el-text-color-primary);
      font-weight: 500;
    }
  }
</style>
