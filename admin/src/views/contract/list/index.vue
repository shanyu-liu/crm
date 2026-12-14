<!-- 合同列表页面：合同新增/详情（含收款计划、发票记录）、流程作废/合同作废/合同终止 -->
<template>
  <div class="contract-list">
    <!-- 筛选卡片：9 种合同状态（含作废/终止）统一按状态筛选，不再单设作废 Tab -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="合同编号">
          <ElInput v-model="filterForm.code" placeholder="输入合同编号" clearable />
        </ElFormItem>
        <ElFormItem label="合同名称">
          <RemoteNameSelect
            v-model="filterForm.name"
            :fetcher="searchContractNames"
            placeholder="请选择合同名称"
          />
        </ElFormItem>
        <ElFormItem label="所属客户">
          <CustomerNameSelect v-model="filterForm.customerName" />
        </ElFormItem>
        <ElFormItem label="合同经办人">
          <!-- 显示「姓名（工号）」，选中值为人员档案编号（D1） -->
          <RemotePersonSelect v-model="filterForm.ownerId" placeholder="请选择合同经办人" />
        </ElFormItem>
        <ElFormItem label="合同类型">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.contractType"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="t in CONTRACT_TYPES" :key="t" :label="t" :value="t" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="合同状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.status"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="s in STATUS_OPTIONS" :key="s" :label="s" :value="s" />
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
        <!-- 按合同字段扩展的筛选项（收起态折叠在首行之后） -->
        <ContractFilterFields :form="filterForm" />
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 contract:list:* 按钮权限显隐 -->
        <ElButton
          v-if="can('export')"
          :icon="Download"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ElButton v-if="can('import')" :icon="Upload" @click="handleOpenImport">批量起拟</ElButton>
        <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd"
          >新增合同</ElButton
        >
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
          :wrap-codes="['archiveStatus', 'status']"
          :action-width="280"
          height="100%"
          empty-text="暂无合同数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- name 列：可点跳合同详情（链接非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton
              v-if="can('detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Contract)"
              >{{ row.name }}</ElButton
            >
            <span v-else>{{ row.name }}</span>
          </template>
          <!-- status 列：合同流程状态；归档信息由紧邻的独立列展示 -->
          <template #col:status="{ row }">
            <div class="contract-status-tags">
              <ElTag
                :type="statusTagMap[getContractStatusDisplay(row.status)]"
                :style="{
                  color: statusColorMap[getContractStatusDisplay(row.status)],
                  borderColor: `color-mix(in srgb, ${statusColorMap[getContractStatusDisplay(row.status)]} 28%, white)`,
                  backgroundColor: `color-mix(in srgb, ${statusColorMap[getContractStatusDisplay(row.status)]} 10%, white)`
                }"
                size="small"
                disable-transitions
                >{{ getContractStatusDisplay(row.status) }}</ElTag
              >
              <ApprovalStatusBadge v-if="row.pendingAction" :status="row.pendingAction" />
            </div>
          </template>
          <!-- 到期日期列：取有效到期日（顺延审批通过后为顺延到期日期），与筛选、导出同口径 -->
          <template #col:expiryDate="{ row }">
            {{ contractDueDate(row as Contract) || '-' }}
          </template>
          <template #col:archiveStatus="{ row }">
            <div class="archive-status-tags">
              <ElTag
                v-for="label in getContractArchiveLabels(row as Contract)"
                :key="label"
                type="success"
                size="small"
                disable-transitions
              >
                {{ label }}
              </ElTag>
              <ElTag
                v-if="!getContractArchiveLabels(row as Contract).length"
                type="info"
                size="small"
                disable-transitions
              >
                未归档
              </ElTag>
            </div>
          </template>
          <!-- 尾部操作列：按合同状态与按钮权限显示可执行动作，不参与编排；全部无权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ContractRowActions
              :row="row as Contract"
              @detail="handleViewDetail"
              @void="openVoid"
              @terminate="openTerminate"
            />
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
    <!-- 作废抽屉：process=流程作废（直接生效）/ apply=发起合同作废审批 -->
    <ContractVoidDrawer
      v-model:open="voidVisible"
      :contract-id="voidTargetId"
      :mode="voidMode"
      @success="fetchList"
    />
    <!-- 终止抽屉：填写终止原因后发起合同终止审批 -->
    <ContractTerminateDrawer
      v-model:open="terminateVisible"
      :contract-id="voidTargetId"
      @success="fetchList"
    />
    <!-- 新增合同弹窗：本页面弹出起拟，不跳转独立页面 -->
    <ContractCreateDialog v-model:open="createVisible" @success="fetchList" />

    <!-- 批量起拟：Excel 导入合同，入库为「未提交」，后续在详情补全后送审 -->
    <ImportDialog
      v-model="importVisible"
      object-name="合同"
      :fields="contractImportFields"
      :preload="preloadContractRefs"
      :enrich="enrichContractRow"
      :submit-row="submitContractRow"
      @success="fetchList"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, onActivated, computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { Plus, Download, Upload } from '@element-plus/icons-vue'
  import { getContractList, type Contract } from '@/api/contract'
  import {
    CONTRACT_TYPES,
    getContractArchiveLabels,
    getContractStatusDisplay,
    contractDueDate
  } from '@/config/contractRules'
  import ContractDetail from './components/ContractDetail.vue'
  import ContractVoidDrawer from './components/ContractVoidDrawer.vue'
  import ContractTerminateDrawer from './components/ContractTerminateDrawer.vue'
  import ContractCreateDialog from './components/ContractCreateDialog.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import {
    loadContractImportFields,
    preloadContractRefs,
    enrichContractRow,
    submitContractRow
  } from '@/views/contract/draft/importConfig'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import ContractRowActions from './components/ContractRowActions.vue'
  import { useAuth } from '@/composables/useAuth'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import CustomerNameSelect from '@/components/business/CustomerNameSelect/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import { searchContractNames } from '@/components/business/RemoteNameSelect/sources'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useContractExport, buildContractQuery, createContractFilterForm } from './exportConfig'
  import ContractFilterFields from './components/ContractFilterFields.vue'
  import { STATUS_OPTIONS, statusTagMap, statusColorMap } from './constants'

  defineOptions({ name: 'ContractList' })

  // 按钮权限：行内操作全部无权限时整列隐藏；详情抽屉内的按钮由 ContractDetail 按同一组权限判定
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`contract:list:${action}`)
  const hasAnyRowAction = computed(() =>
    ['detail', 'process-void', 'void', 'terminate', 'audit-log'].some((a) => can(a))
  )

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings('contract-list')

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
  const tableData = ref<Contract[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  // 筛选表单：初始值与重置共用 createContractFilterForm，新增筛选项只改 exportConfig 一处
  const filterForm = reactive(createContractFilterForm())

  const detailVisible = ref(false)
  const currentId = ref<number | null>(null)
  const createVisible = ref(false)
  const importVisible = ref(false)
  // 批量起拟导入字段：交付信息枚举列选项取自枚举字典，每次打开现拉（字典缓存命中时不发请求）
  const contractImportFields = ref<ImportFieldDef[]>([])

  /** 打开批量起拟：先拉取带字典选项的导入字段，失败不打开，避免模板缺下拉选项 */
  async function handleOpenImport() {
    try {
      contractImportFields.value = await loadContractImportFields()
      importVisible.value = true
    } catch {
      ElMessage.error('导入字段加载失败，请稍后重试')
    }
  }
  // 作废/终止抽屉状态（共用目标合同 id）
  const voidVisible = ref(false)
  const voidMode = ref<'process' | 'apply'>('process')
  const terminateVisible = ref(false)
  const voidTargetId = ref<number | null>(null)

  async function fetchList() {
    loading.value = true
    try {
      // 查询参数与导出共用 buildContractQuery，两处口径不漂移
      const { data } = await getContractList({
        ...buildContractQuery(filterForm),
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
    Object.assign(filterForm, createContractFilterForm())
    handleSearch()
  }

  // 作废：process=流程作废（未提交/已驳回，直接生效）；apply=发起合同作废审批（审批通过且未归档）
  function openVoid(row: Contract, mode: 'process' | 'apply') {
    voidTargetId.value = row.id
    voidMode.value = mode
    voidVisible.value = true
  }

  // 终止：已生效合同发起终止审批（已归档合同不能作废，只能走终止）
  function openTerminate(row: Contract) {
    voidTargetId.value = row.id
    terminateVisible.value = true
  }

  // 导出：主表列跟随列表列（见 exportConfig.ts）；
  // 一对多明细（收款计划/发票/审批历史）各成一个 Sheet，通过合同编号+名称关联主表
  const { exporting, progressText, handleExport } = useContractExport(
    filterForm,
    listColumns,
    hiddenCodes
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
  })

  /**
   * 消费外部页面携带的 detailId，自动打开对应合同详情
   *
   * 必须挂 onActivated 而非 onMounted：本页 keepAlive: true，访问过一次后再从
   * 线索/招投标详情跳进来不会重新挂载，挂 onMounted 的话 detailId 没人消费，
   * 表现为「只跳到了合同菜单、详情打不开」。onActivated 在首次挂载与每次激活都会触发。
   */
  onActivated(() => {
    const detailId = Number(route.query.detailId)
    if (!detailId) return
    // 无详情权限时只消费 query，不打开详情
    if (can('detail')) {
      currentId.value = detailId
      detailVisible.value = true
    }
    // 消费后清除 query，避免刷新页面重复弹出详情
    router.replace({ query: {} })
  })
</script>

<style lang="scss" scoped>
  .contract-list {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .contract-status-tags {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }

    .archive-status-tags {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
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
