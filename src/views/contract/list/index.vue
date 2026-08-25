<!-- 合同列表页面：合同CRUD、详情（含收款计划、发票记录）、审批流程 -->
<template>
  <div class="contract-list">
    <!-- 状态 Tab：进行中(草稿/审批中/已生效/已到期/已终止) / 已作废，切换即重置分页并按状态拉取 -->
    <ElTabs v-model="activeTab" class="status-tabs" @tab-change="handleTabChange">
      <ElTabPane label="进行中" name="active" />
      <ElTabPane label="已作废" name="void" />
    </ElTabs>
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="合同编号">
          <ElInput v-model="filterForm.code" placeholder="输入合同编号" clearable />
        </ElFormItem>
        <ElFormItem label="合同名称">
          <ElInput v-model="filterForm.name" placeholder="输入合同名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.customerName" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElInput v-model="filterForm.ownerName" placeholder="输入负责人姓名" clearable />
        </ElFormItem>
        <ElFormItem label="合同状态">
          <ElSelect fit-input-width filterable v-model="filterForm.status" placeholder="请选择" clearable>
            <ElOption v-for="s in STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="起拟方式">
          <ElSelect fit-input-width filterable v-model="filterForm.draftMode" placeholder="请选择" clearable>
            <ElOption
              v-for="opt in DRAFT_MODE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="签订状态">
          <ElSelect fit-input-width filterable v-model="filterForm.signStatus" placeholder="请选择" clearable>
            <ElOption v-for="s in SIGN_STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建时间">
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
      <div class="table-header">
        <ElButton :icon="Download" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <!-- 新增仅进行中 Tab 可用，作废 Tab 为归档只读视图 -->
        <ElButton v-if="activeTab === 'active'" type="primary" :icon="Plus" @click="handleAdd"
          >新增合同</ElButton
        >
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
          @columns-loaded="onColumnsLoaded"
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
          <!-- 尾部操作列：详情/操作日志，不参与编排 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Contract)">详情</ElButton>
            <AuditLogButton entity-type="contract" :entity-id="(row as Contract).id" />
            <!-- 进行中 Tab：作废合同；作废 Tab：恢复合同 -->
            <ElButton
              v-if="activeTab === 'active'"
              link
              type="danger"
              @click="handleVoid(row as Contract)"
              >作废</ElButton
            >
            <ElButton
              v-if="activeTab === 'void'"
              link
              type="success"
              @click="handleRestore(row as Contract)"
              >恢复</ElButton
            >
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
    <!-- 作废抽屉：填写作废原因后置为已作废 -->
    <ContractVoidDrawer
      v-model:open="voidVisible"
      :contract-id="voidTargetId"
      @success="fetchList"
    />
    <!-- 新增合同弹窗：本页面弹出起拟，不跳转独立页面 -->
    <ContractCreateDialog v-model:open="createVisible" @success="fetchList" />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Download } from '@element-plus/icons-vue'
  import { getContractList, restoreContract, type Contract } from '@/api/contract'
  import ContractDetail from './components/ContractDetail.vue'
  import ContractVoidDrawer from './components/ContractVoidDrawer.vue'
  import ContractCreateDialog from './components/ContractCreateDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { CONTRACT_TYPE_MAP, useContractExport } from './exportConfig'
  import {
    STATUS_OPTIONS,
    statusTagMap,
    DRAFT_MODE_OPTIONS,
    DRAFT_MODE_MAP,
    draftModeTagMap,
    SIGN_STATUS_OPTIONS
  } from './constants'

  defineOptions({ name: 'ContractList' })

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('contract-list')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    syncColumns(columns)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  const loading = ref(false)
  const tableData = ref<Contract[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    code: '',
    name: '',
    customerName: '',
    ownerName: '',
    status: '',
    draftMode: '',
    signStatus: '',
    // 创建时间范围 [起, 止]，daterange 组件绑定
    dateRange: undefined as [string, string] | undefined
  })

  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  const createVisible = ref(false)
// 状态 Tab：active=进行中（草稿/审批中/已生效/已到期/已终止），void=已作废
  const activeTab = ref<'active' | 'void'>('active')
  // 作废抽屉状态
  const voidVisible = ref(false)
  const voidTargetId = ref<number | null>(null)

  async function fetchList() {
    loading.value = true
    try {
      // 作废 Tab 固定按「已作废」拉取；进行中 Tab 沿用筛选状态（mock 默认排除已作废）
      const { data } = await getContractList({
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        customerName: filterForm.customerName || undefined,
        status: activeTab.value === 'void' ? '已作废' : filterForm.status || undefined,
        draftMode: filterForm.draftMode || undefined,
        signStatus: filterForm.signStatus || undefined,
        ownerName: filterForm.ownerName || undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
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
      ownerName: '',
      status: '',
      draftMode: '',
      signStatus: '',
      dateRange: undefined
    })
    handleSearch()
  }

  // 切换状态 Tab：清空筛选状态并回到首页重新拉取
  function handleTabChange() {
    filterForm.status = ''
    pagination.page = 1
    fetchList()
  }

  // 作废合同：打开作废抽屉填写作废原因
  function handleVoid(row: Contract) {
    voidTargetId.value = row.id
    voidVisible.value = true
  }

  // 恢复合同：二次确认后还原至作废前状态
  async function handleRestore(row: Contract) {
    try {
      await ElMessageBox.confirm(
        `确认恢复合同「${row.name}」？将还原为作废前的状态。`,
        '恢复确认',
        { type: 'warning', confirmButtonText: '确认恢复', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    try {
      await restoreContract(row.id)
      ElMessage.success('已恢复合同')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '恢复合同失败')
    }
  }

  // 导出：主体列跟随「合同详情/基本信息」编排增删，前后固定系统列，配置见 exportConfig.ts；
  // 一对多明细（收款计划/发票/审批历史）各成一个 Sheet，通过合同编号+名称关联主表
  const { exporting, progressText, handleExport, loadExportColumns } = useContractExport(
    filterForm,
    () => activeTab.value === 'void'
  )

  // 新增合同：本页面弹出起拟弹窗，不跳转独立页面
  function handleAdd() {
    createVisible.value = true
  }

  function handleViewDetail(row: Contract) {
    currentId.value = row.id
    detailVisible.value = true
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

    // 状态 Tab：紧贴顶部，去除默认下边距
    .status-tabs {
      flex-shrink: 0;

      :deep(.el-tabs__header) {
        margin-bottom: 0;
      }
    }

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        padding: 12px 20px;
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
