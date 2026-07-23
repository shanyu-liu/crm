<!-- 爬虫商机审核页面：待审核商机筛选、列表、标记有效/无效、批量审核 -->
<template>
  <div class="crawler-audit">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form annot-crawler-audit-filter-main">
        <ElFormItem label="招标单位">
          <ElInput v-model="filterForm.customerName" placeholder="输入招标单位" clearable />
        </ElFormItem>
        <ElFormItem label="命中关键词">
          <ElInput v-model="filterForm.keywords" placeholder="输入关键词" clearable />
        </ElFormItem>
        <ElFormItem label="抓取时间">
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
      <div class="table-header annot-crawler-audit-action-batch-audit">
        <ElButton type="primary" plain :disabled="!selectedIds.length" @click="handleBatchValid">
          批量标记有效
        </ElButton>
        <ElButton type="warning" plain :disabled="!selectedIds.length" @click="handleBatchInvalid">
          批量标记无效
        </ElButton>
      </div>

      <div class="table-container">
        <ElTable
          class="annot-crawler-audit-field-columns"
          v-loading="loading"
          :data="tableData"
          border
          stripe
          height="100%"
          style="width: 100%"
          empty-text="暂无待审核商机数据"
          @selection-change="handleSelectionChange"
        >
          <ElTableColumn type="selection" width="50" align="center" />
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
          <ElTableColumn
            prop="crawlerKeywords"
            label="命中关键词"
            min-width="150"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.crawlerKeywords || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="budget" label="预算(万元)" width="110" align="right">
            <template #default="{ row }">{{
              row.budget ? row.budget.toLocaleString() : '-'
            }}</template>
          </ElTableColumn>
          <ElTableColumn prop="createTime" label="抓取时间" width="160" align="center" />
          <ElTableColumn
            prop="crawlerPlatform"
            label="来源平台"
            min-width="180"
            show-overflow-tooltip
          >
            <template #default="{ row }">{{ row.crawlerPlatform || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="290" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" class="annot-crawler-audit-action-detail" @click="handleViewDetail(row as Opportunity)"
                >详情</ElButton
              >
              <ElButton link type="success" class="annot-crawler-audit-action-mark-valid" @click="handleMarkValid(row as Opportunity)"
                >标记有效</ElButton
              >
              <ElButton link type="danger" @click="handleMarkInvalid(row as Opportunity)"
                >标记无效</ElButton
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

    <!-- 标记无效弹窗 -->
    <ElDialog
      v-model="invalidVisible"
      :title="invalidBatchMode ? `批量标记无效（${selectedIds.length}条）` : '标记无效'"
      width="520px"
      @closed="resetInvalidForm"
    >
      <ElForm ref="invalidFormRef" :model="invalidForm" :rules="invalidRules" label-width="90px" class="annot-crawler-audit-field-invalid-form">
        <ElFormItem label="无效原因" prop="invalidReason">
          <ElSelect
            v-model="invalidForm.invalidReason"
            placeholder="请选择无效原因"
            style="width: 100%"
          >
            <ElOption
              v-for="r in INVALID_REASONS"
              :key="r.value"
              :label="r.label"
              :value="r.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="原因说明">
          <ElInput
            v-model="invalidForm.invalidReasonDesc"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="补充说明判断依据"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="invalidVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmitInvalid"
          >确定</ElButton
        >
      </template>
    </ElDialog>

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
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Search } from '@element-plus/icons-vue'
  import {
    getCrawlerAuditList,
    markValid,
    markInvalid,
    batchAudit,
    INVALID_REASON_OPTIONS as INVALID_REASONS,
    type Opportunity
  } from '@/api/opportunity'
  import CrawlerDetailDrawer from './components/CrawlerDetailDrawer.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'OpportunityCrawlerAudit' })

  const loading = ref(false)
  const tableData = ref<Opportunity[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    customerName: '',
    keywords: '',
    dateRange: [] as string[]
  })
  const selectedIds = ref<number[]>([])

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

  const invalidVisible = ref(false)
  const submitLoading = ref(false)
  const invalidFormRef = ref<FormInstance>()
  const invalidTargetId = ref<number | null>(null)
  const invalidBatchMode = ref(false)
  const invalidForm = reactive({
    invalidReason: undefined as number | undefined,
    invalidReasonDesc: ''
  })
  const invalidRules: FormRules = {
    invalidReason: [{ required: true, message: '请选择无效原因', trigger: 'change' }]
  }

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCrawlerAuditList({
        customerName: filterForm.customerName || undefined,
        keywords: filterForm.keywords || undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取待审核商机失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, { customerName: '', keywords: '', dateRange: [] })
    handleSearch()
  }

  function handleSelectionChange(rows: Opportunity[]) {
    selectedIds.value = rows.map((r) => r.id)
  }

  function handleViewDetail(row: Opportunity) {
    currentRow.value = row
    detailVisible.value = true
  }

  async function handleMarkValid(row: Opportunity) {
    try {
      await ElMessageBox.confirm('确认该商机有效并转入公海池吗？', '提示', { type: 'warning' })
      await markValid(row.id)
      ElMessage.success('已标记为有效')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '操作失败')
    }
  }

  function handleMarkInvalid(row: Opportunity) {
    invalidBatchMode.value = false
    invalidTargetId.value = row.id
    invalidVisible.value = true
  }

  /** 打开批量标记无效弹窗（复用无效原因下拉，避免自由文本输入） */
  function handleBatchInvalid() {
    if (!selectedIds.value.length) return
    invalidBatchMode.value = true
    invalidTargetId.value = null
    invalidVisible.value = true
  }

  async function handleSubmitInvalid() {
    try {
      await invalidFormRef.value?.validate()
      submitLoading.value = true
      const payload = {
        invalidReason: invalidForm.invalidReason!,
        invalidReasonDesc: invalidForm.invalidReasonDesc
      }
      if (invalidBatchMode.value) {
        const { data } = await batchAudit(selectedIds.value, 'invalid', payload)
        ElMessage.success(`已处理${data?.count ?? selectedIds.value.length}条商机`)
      } else {
        await markInvalid(invalidTargetId.value!, payload)
        ElMessage.success('已标记为无效')
      }
      invalidVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetInvalidForm() {
    invalidFormRef.value?.resetFields()
    invalidTargetId.value = null
    invalidBatchMode.value = false
    Object.assign(invalidForm, { invalidReason: undefined, invalidReasonDesc: '' })
  }

  /** 批量标记有效 */
  async function handleBatchValid() {
    if (!selectedIds.value.length) return
    try {
      await ElMessageBox.confirm(
        `确认将选中的 ${selectedIds.value.length} 条商机标记为有效吗？`,
        '提示',
        {
          type: 'warning'
        }
      )
      const { data } = await batchAudit(selectedIds.value, 'valid')
      ElMessage.success(`已处理${data?.count ?? selectedIds.value.length}条商机`)
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '批量操作失败')
    }
  }

  onMounted(fetchList)
</script>

<style lang="scss" scoped>
  .crawler-audit {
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
  }
</style>
