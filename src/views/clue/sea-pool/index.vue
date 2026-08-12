<!-- 线索公海池页面：审核有效且无主的线索，供市场人员认领 -->
<template>
  <div class="clue-sea-pool">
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
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-toolbar">
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「线索公海/列表列」编排决定；customerName链接/地区派生走插槽 -->
        <DynamicTable
          menu="clue"
          sub-page="clue_sea"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          height="100%"
          empty-text="暂无公海线索数据"
          :action-width="200"
        >
          <!-- 客户名称：链接跳详情 -->
          <template #col:customerName="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">{{
              row.customerName
            }}</ElButton>
          </template>
          <!-- 地区：regionPath 数组 → 省市文本 -->
          <template #col:regionPath="{ row }">{{ formatClueRegion(row.regionPath) }}</template>
          <!-- 线索来源：按 sourceType 枚举展示（爬虫统一显示"爬虫线索"） -->
          <template #col:source="{ row }">{{ sourceTypeMap[row.sourceType] || '-' }}</template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Clue)">详情</ElButton>
            <ElButton link type="success" @click="handleClaim(row as Clue)">认领</ElButton>
            <ElButton link type="primary" @click="openHistory(row as Clue)">操作日志</ElButton>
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

    <!-- 线索详情抽屉 -->
    <ClueDetailDrawer v-model:open="detailVisible" :clue-id="currentId" @converted="fetchList" />
    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer v-model:open="historyVisible" entity-type="clue" :entity-id="historyId" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Download } from '@element-plus/icons-vue'
  import {
    getClueSeaPoolList,
    claimClue,
    formatClueRegion,
    sourceTypeMap,
    CLUE_SOURCE_TYPE_OPTIONS,
    type Clue
  } from '@/api/clue'
  import { useClueDerivedExport } from '../list/exportConfig'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ClueDetailDrawer from '../list/components/ClueDetailDrawer.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'ClueSeaPool' })

  const loading = ref(false)
  const tableData = ref<Clue[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    sourceType: undefined as number | undefined
  })

  // 详情抽屉
  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: Clue) {
    historyId.value = row.id
    historyVisible.value = true
  }

  /** 拉取公海线索列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getClueSeaPoolList({
        customerName: filterForm.customerName || undefined,
        sourceType: filterForm.sourceType,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取公海线索失败')
    } finally {
      loading.value = false
    }
  }

  // 导出配置驱动：主体列随字段编排动态变化，复用线索模块统一导出工厂
  const { exporting, progressText, handleExport, loadExportColumns } = useClueDerivedExport({
    fetchAll: async () => {
      const { data } = await getClueSeaPoolList({
        customerName: filterForm.customerName || undefined,
        sourceType: filterForm.sourceType,
        page: 1,
        pageSize: 99999
      })
      return data?.list || []
    },
    fileName: '线索公海池',
    createTimeLabel: '进入公海时间'
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { customerName: '', sourceType: undefined })
    handleSearch()
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Clue) {
    currentId.value = row.id
    detailVisible.value = true
  }

  /** 认领公海线索 */
  async function handleClaim(row: Clue) {
    try {
      await ElMessageBox.confirm(`确认认领线索「${row.customerName}」吗？`, '提示', {
        type: 'warning'
      })
      await claimClue(row.id)
      ElMessage.success('认领成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '认领失败')
    }
  }

  onMounted(() => {
    fetchList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .clue-sea-pool {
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
