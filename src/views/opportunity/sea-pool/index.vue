<!-- 公海池页面：公海商机筛选、列表、认领 -->
<template>
  <div class="sea-pool">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card annot-sea-pool-filter-main">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="商机名称">
          <ElInput v-model="filterForm.name" placeholder="输入商机名称" clearable />
        </ElFormItem>
        <ElFormItem label="商机来源">
          <ElSelect v-model="filterForm.source" placeholder="请选择" clearable>
            <ElOption
              v-for="s in SOURCE_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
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
      <div class="table-container">
        <ElTable
          class="annot-sea-pool-field-list"
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无公海商机数据"
        >
          <ElTableColumn prop="name" label="商机名称" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)">{{
                row.name
              }}</ElButton>
            </template>
          </ElTableColumn>
          <ElTableColumn
            prop="customerName"
            label="客户名称"
            min-width="180"
            show-overflow-tooltip
          />
          <ElTableColumn prop="source" label="商机来源" width="120" align="center">
            <template #default="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="budget" label="预算(万元)" width="120" align="right">
            <template #default="{ row }">{{
              row.budget ? row.budget.toLocaleString() : '-'
            }}</template>
          </ElTableColumn>
          <ElTableColumn prop="expectedCloseDate" label="预计签约时间" width="120" align="center" />
          <ElTableColumn prop="createTime" label="进入公海时间" width="160" align="center" />
          <ElTableColumn label="操作" width="210" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" class="annot-sea-pool-action-detail" @click="handleViewDetail(row as Opportunity)"
                >详情</ElButton
              >
              <ElButton link type="success" class="annot-sea-pool-action-claim" @click="handleClaim(row as Opportunity)">认领</ElButton>
              <ElButton link type="primary" @click="openHistory((row as Opportunity).id)"
                >操作日志</ElButton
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

    <!-- 线索详情抽屉（只读） -->
    <SeaPoolDetailDrawer v-model:open="detailVisible" :detail="currentRow" />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="opportunity"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getSeaPoolList,
    claimOpportunity,
    SOURCE_OPTIONS,
    sourceMap,
    type Opportunity
  } from '@/api/opportunity'
  import SeaPoolDetailDrawer from './components/SeaPoolDetailDrawer.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'OpportunitySeaPool' })

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({ name: '', source: undefined as number | undefined })

  // 线索详情抽屉：列表已返回完整商机数据，直接展示当前行，无需额外请求
  const detailVisible = ref(false)
  const currentRow = ref<Opportunity | null>(null)

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  /** 打开某商机的操作日志 */
  function openHistory(id: number) {
    historyId.value = id
    historyVisible.value = true
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getSeaPoolList({
        name: filterForm.name || undefined,
        source: filterForm.source,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取公海商机失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { name: '', source: undefined })
    handleSearch()
  }

  /** 查看线索详情 */
  function handleViewDetail(row: Opportunity) {
    currentRow.value = row
    detailVisible.value = true
  }

  async function handleClaim(row: Opportunity) {
    try {
      await ElMessageBox.confirm(`确认认领商机"${row.name}"吗？认领后将成为您的商机`, '提示', {
        type: 'warning'
      })
      await claimOpportunity(row.id)
      ElMessage.success('认领成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '认领失败')
    }
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .sea-pool {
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
