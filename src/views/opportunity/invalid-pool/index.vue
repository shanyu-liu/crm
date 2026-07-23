<!-- 无效商机池页面：无效商机筛选、列表、详情、重新标记有效 -->
<template>
  <div class="invalid-pool">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form annot-invalid-pool-filter-main">
        <ElFormItem label="招标单位">
          <ElInput v-model="filterForm.customerName" placeholder="输入招标单位" clearable />
        </ElFormItem>
        <ElFormItem label="无效原因">
          <ElSelect v-model="filterForm.invalidReason" placeholder="请选择" clearable>
            <ElOption
              v-for="r in INVALID_REASONS"
              :key="r.value"
              :label="r.label"
              :value="r.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="标记时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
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
          class="annot-invalid-pool-field-list"
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无无效商机数据"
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
            label="招标单位"
            min-width="180"
            show-overflow-tooltip
          />
          <ElTableColumn prop="invalidReason" label="无效原因" width="120" align="center">
            <template #default="{ row }">
              <ElTag type="danger" size="small" disable-transitions>
                {{ invalidReasonMap[row.invalidReason] || '-' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            prop="invalidReasonDesc"
            label="原因说明"
            min-width="180"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.invalidReasonDesc || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn
            prop="crawlerPlatform"
            label="来源平台"
            min-width="160"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.crawlerPlatform || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="updateTime" label="标记时间" width="160" align="center" />
          <ElTableColumn class="annot-invalid-pool-field-actions" label="操作" width="250" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleViewDetail(row as Opportunity)"
                >详情</ElButton
              >
              <ElButton link type="success" class="annot-invalid-pool-action-remark-valid" @click="handleRemarkValid(row as Opportunity)"
                >重新标记有效</ElButton
              >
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

    <!-- 详情抽屉 -->
    <CrawlerDetailDrawer v-model:open="detailVisible" :detail="currentRow" />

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
    getInvalidList,
    remarkValid,
    INVALID_REASON_OPTIONS as INVALID_REASONS,
    invalidReasonMap,
    type Opportunity
  } from '@/api/opportunity'
  import CrawlerDetailDrawer from '../crawler-audit/components/CrawlerDetailDrawer.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'OpportunityInvalidPool' })

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    invalidReason: undefined as number | undefined,
    dateRange: [] as string[]
  })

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
      const { data } = await getInvalidList({
        customerName: filterForm.customerName || undefined,
        invalidReason: filterForm.invalidReason,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取无效商机失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { customerName: '', invalidReason: undefined, dateRange: [] })
    handleSearch()
  }

  function handleViewDetail(row: Opportunity) {
    currentRow.value = row
    detailVisible.value = true
  }

  async function handleRemarkValid(row: Opportunity) {
    try {
      await ElMessageBox.confirm(`确认将商机"${row.name}"重新标记为有效并转入公海池吗？`, '提示', {
        type: 'warning'
      })
      await remarkValid(row.id)
      ElMessage.success('已重新标记为有效')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .invalid-pool {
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
