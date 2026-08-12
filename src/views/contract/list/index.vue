<!-- 合同列表页面：合同CRUD、详情（含收款计划、发票记录）、审批流程 -->
<template>
  <div class="contract-list">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="合同编号">
          <ElInput v-model="filterForm.code" placeholder="输入合同编号" clearable />
        </ElFormItem>
        <ElFormItem label="合同名称">
          <ElInput v-model="filterForm.name" placeholder="输入合同名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="合同状态">
          <ElSelect v-model="filterForm.status" placeholder="请选择" clearable>
            <ElOption v-for="s in STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="起拟方式">
          <ElSelect v-model="filterForm.draftMode" placeholder="请选择" clearable>
            <ElOption
              v-for="opt in DRAFT_MODE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="签订状态">
          <ElSelect v-model="filterForm.signStatus" placeholder="请选择" clearable>
            <ElOption v-for="s in SIGN_STATUS_OPTIONS" :key="s" :label="s" :value="s" />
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
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增合同</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「合同列表-列表列」编排，实时同步 -->
        <DynamicTable
          menu="contract"
          sub-page="contract_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :action-width="240"
          height="100%"
          empty-text="暂无合同数据"
        >
          <!-- name 列：可点跳合同详情（链接非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Contract)">{{
              row.name
            }}</ElButton>
          </template>
          <!-- contractType 列：合同类型枚举映射为文案 -->
          <template #col:contractType="{ row }">{{ CONTRACT_TYPE_MAP[row.contractType] || '-' }}</template>
          <!-- draftMode 列：起拟方式带色标签（label 取 DRAFT_MODE_MAP、色取 draftModeTagMap） -->
          <template #col:draftMode="{ row }">
            <ElTag :type="draftModeTagMap[row.draftMode]" size="small" disable-transitions>{{
              DRAFT_MODE_MAP[row.draftMode] || '-'
            }}</ElTag>
          </template>
          <!-- signStatus 列：已签订=success 否则 warning -->
          <template #col:signStatus="{ row }">
            <ElTag
              :type="row.signStatus === '已签订' ? 'success' : 'warning'"
              size="small"
              disable-transitions
              >{{ row.signStatus || '-' }}</ElTag
            >
          </template>
          <!-- legalReview 列：布尔转是/否 -->
          <template #col:legalReview="{ row }">{{ row.legalReview ? '是' : '否' }}</template>
          <!-- status 列：合同状态带色标签（label 取原值、色取 statusTagMap） -->
          <template #col:status="{ row }">
            <ElTag :type="statusTagMap[row.status]" size="small" disable-transitions>{{
              row.status
            }}</ElTag>
          </template>
          <!-- 尾部操作列：详情/操作日志/删除，不参与编排 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Contract)">详情</ElButton>
            <ElButton link type="primary" @click="openHistory(row as Contract)">操作日志</ElButton>
            <ElButton link type="danger" @click="handleDelete(row as Contract)">删除</ElButton>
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

    <!-- 详情抽屉（含收款计划、发票记录、续签/顺延） -->
    <ContractDetail v-model:open="detailVisible" :contract-id="currentId" @refresh="fetchList" />
    <!-- 新增合同弹窗：本页面弹出起拟，不跳转独立页面 -->
    <ContractCreateDialog v-model:open="createVisible" @success="fetchList" />
    <!-- 操作日志抽屉：展示当前合同的全流程操作日志 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="contract"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Download } from '@element-plus/icons-vue'
  import { getContractList, deleteContract, type Contract } from '@/api/contract'
  import ContractDetail from './components/ContractDetail.vue'
  import ContractCreateDialog from './components/ContractCreateDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import { CONTRACT_TYPE_MAP, useContractExport } from './exportConfig'
  import {
    STATUS_OPTIONS,
    statusTagMap,
    DRAFT_MODE_OPTIONS,
    DRAFT_MODE_MAP,
    draftModeTagMap,
    SIGN_STATUS_OPTIONS,
    CONTRACT_LIST_COLUMNS
  } from './constants'

  defineOptions({ name: 'ContractList' })

  // 枚举选项、标签配色、列显示配置统一由 constants.ts 提供
  const { checkList, reset: resetColumns } = useColumnSettings('contract-list', CONTRACT_LIST_COLUMNS)

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  const loading = ref(false)
  const tableData = ref<Contract[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    code: '',
    name: '',
    customerName: '',
    status: '',
    draftMode: '',
    signStatus: ''
  })

  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  const createVisible = ref(false)
  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getContractList({
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        status: filterForm.status || undefined,
        draftMode: filterForm.draftMode || undefined,
        signStatus: filterForm.signStatus || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取合同列表失败')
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
      code: '',
      name: '',
      customerName: '',
      status: '',
      draftMode: '',
      signStatus: ''
    })
    handleSearch()
  }

  // 导出：主体列跟随「合同详情/基本信息」编排增删，前后固定系统列，配置见 exportConfig.ts；
  // 一对多明细（收款计划/发票/审批历史）各成一个 Sheet，通过合同ID+名称关联主表
  const { exporting, progressText, handleExport, loadExportColumns } = useContractExport(filterForm)

  // 新增合同：本页面弹出起拟弹窗，不跳转独立页面
  function handleAdd() {
    createVisible.value = true
  }

  function handleViewDetail(row: Contract) {
    currentId.value = row.id
    detailVisible.value = true
  }

  // 打开操作日志抽屉
  function openHistory(row: Contract) {
    historyId.value = row.id
    historyVisible.value = true
  }

  async function handleDelete(row: Contract) {
    try {
      await ElMessageBox.confirm(`确定删除合同"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteContract(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  const route = useRoute()
  const router = useRouter()

  onMounted(() => {
    fetchList()
    // 拉取配置驱动的导出主体列（跟随基本信息编排）
    loadExportColumns()
    // 支持从线索详情等外部页面携带 detailId 跳转，自动打开对应合同详情
    const detailId = Number(route.query.detailId)
    if (detailId) {
      currentId.value = detailId
      detailVisible.value = true
      // 消费后清除 query，避免刷新页面重复弹出详情
      router.replace({ query: {} })
    }
  })
</script>

<style lang="scss" scoped>
  .contract-list {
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
        justify-content: flex-end;
        align-items: center;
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
