<!-- 客户档案页面：客户档案的筛选、列表、增删改（上级客户在详情的基本信息里维护） -->
<template>
  <div class="customer-archive">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="客户编号">
          <ElInput v-model="filterForm.code" placeholder="输入客户编号" clearable />
        </ElFormItem>
        <ElFormItem label="客户名称">
          <RemoteNameSelect
            v-model="filterForm.name"
            :fetcher="searchCustomerArchiveNames"
            placeholder="请选择客户名称"
          />
        </ElFormItem>
        <ElFormItem label="客户税号">
          <ElInput v-model="filterForm.taxNumber" placeholder="输入客户税号" clearable />
        </ElFormItem>
        <ElFormItem label="行业线">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.industryLine"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="item in industryLineOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="所属类别">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.category"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="item in categoryOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户类型">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.customerType"
            placeholder="请选择"
            clearable
          >
            <ElOption
              v-for="item in customerTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.customerStatus"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户等级">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.customerGrade"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="g in gradeOptions" :key="g.value" :label="g.label" :value="g.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="审批状态">
          <ElSelect v-model="filterForm.approvalStatus" placeholder="请选择" clearable>
            <ElOption v-for="status in CUSTOMER_APPROVAL_LABELS" :key="status" :value="status" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户来源">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.source"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="s in sourceOptions" :key="s.value" :label="s.label" :value="s.value" />
          </ElSelect>
        </ElFormItem>
        <!-- 客户经理：主客户经理或协同归属（含协同部门下的在职人员）命中即算 -->
        <ElFormItem label="客户经理">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.ownerIds"
            multiple
            collapse-tags
            collapse-tags-tooltip
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="u in managerOptions" :key="u.id" :label="u.name" :value="u.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户所在地">
          <!-- 与线索、商机、区域市场人员映射共用省市字典；可只选到省 -->
          <ElCascader
            v-model="filterForm.regionPath"
            :options="CHINA_REGIONS"
            :props="{ checkStrictly: true }"
            placeholder="请选择省份/城市"
            clearable
            filterable
          />
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>
    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮：按 customer:archive:* 按钮权限显隐 -->
        <ElButton
          v-if="can('export')"
          :icon="Document"
          :loading="exporting"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ElButton v-if="can('import')" :icon="Upload" @click="handleOpenImport">批量导入</ElButton>
        <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd"
          >新增客户</ElButton
        >
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「客户档案-列表列」编排，实时同步 -->
        <DynamicTable
          menu="customer"
          sub-page="customer_list"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :tag-maps="listTagMaps"
          :hidden-codes="hiddenCodes"
          :action-width="220"
          height="100%"
          empty-text="暂无客户数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- name 列：有 customer:archive:detail 时可点开客户详情，否则显示纯文本（非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton
              v-if="can('detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Customer)"
            >
              {{ row.name }}
            </ElButton>
            <span v-else>{{ row.name }}</span>
          </template>
          <template #col:approvalStatus="{ row }">
            <ApprovalStatusTag :record="row as Customer" />
          </template>
          <!-- source 列：来源枚举值映射为文案 -->
          <template #col:source="{ row }">{{ sourceLabels[row.source] || '-' }}</template>
          <!-- 客户所在地（候选列）：记录按 province/city 存储，拼成「省 / 市」，与导出同口径 -->
          <template #col:region="{ row }">{{
            formatCustomerRegion(row as Customer) || '-'
          }}</template>
          <!-- 尾部操作列：详情/删除/操作日志按按钮权限显示；全部无权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('detail')"
              link
              type="primary"
              @click="handleViewDetail(row as Customer)"
              >详情</ElButton
            >
            <ElButton v-if="can('delete')" link type="danger" @click="handleDelete(row as Customer)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="customer"
              :entity-id="(row as Customer).id"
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

    <!-- 新增客户对话框（编辑已合并进详情抽屉） -->
    <!-- 批量导入对话框 -->
    <!-- v-if 守卫：字段就绪才挂载（useExcelImport 解构即固化 fields 引用，不能传空数组） -->
    <ImportDialog
      v-if="customerImportFields.length"
      v-model="importVisible"
      object-name="客户档案"
      :fields="customerImportFields"
      :preload="preloadCustomerRefs"
      :enrich="enrichCustomerRow"
      :submit-row="submitCustomerRow"
      @success="handleImportSuccess"
    />
    <ElDrawer v-model="dialogVisible" title="新增客户" size="1600px">
      <CustomerInfoEdit v-if="dialogVisible" ref="editRef" :edit-data="null" @success="onAdded" />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editRef?.submitting" @click="handleAddConfirm"
          >确定</ElButton
        >
      </template>
    </ElDrawer>

    <!-- 客户详情抽屉（含基本信息就地编辑） -->
    <CustomerDetailDrawer
      v-model:open="detailVisible"
      :customer-id="detailCustomerId"
      @refresh="fetchList"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onActivated, onDeactivated, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document, Upload } from '@element-plus/icons-vue'
  import {
    getCustomerList,
    deleteCustomer,
    getManagerOptions,
    gradeTagMap,
    type Customer,
    type ManagerOption
  } from '@/api/customer'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { useCustomerExport } from './exportConfig'
  import CustomerDetailDrawer from './components/CustomerDetailDrawer.vue'
  import CustomerInfoEdit from './components/CustomerInfoEdit.vue'
  import { CUSTOMER_APPROVAL_LABELS } from '@/api/customerApproval'
  import ApprovalStatusTag from './components/ApprovalStatusTag.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemoteNameSelect from '@/components/business/RemoteNameSelect/index.vue'
  import { searchCustomerArchiveNames } from '@/components/business/RemoteNameSelect/sources'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    loadCustomerImportFields,
    preloadCustomerRefs,
    enrichCustomerRow,
    submitCustomerRow
  } from './importConfig'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { CUSTOMER_ENUM, toStatusTagMap } from './constants'
  import { formatCustomerRegion } from './components/customerRegion'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'CustomerArchive' })

  // 按钮权限：工具栏与行内按钮按 customer:archive:* 显隐；行内操作全部无权限时整列隐藏
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`customer:archive:${action}`)
  const hasAnyRowAction = computed(() => ['detail', 'delete', 'audit-log'].some((a) => can(a)))

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('customer-archive')

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 筛选候选与列文案均取枚举字典：options 只含启用项，labelMap 含停用项（历史记录照常回显）
  const { options: industryLineOptions } = useDictOptions(CUSTOMER_ENUM.industryLine)
  const { options: categoryOptions } = useDictOptions(CUSTOMER_ENUM.category)
  const { options: customerTypeOptions } = useDictOptions(CUSTOMER_ENUM.type)
  const { options: statusOptions, labelMap: statusLabels } = useDictOptions(CUSTOMER_ENUM.status)
  const { options: gradeOptions } = useDictOptions(CUSTOMER_ENUM.grade)
  const { options: sourceOptions, labelMap: sourceLabels } = useDictOptions(CUSTOMER_ENUM.source)

  // tag 列配色映射：等级/状态标签沿用页面既有色彩规则，注入 DynamicTable 渲染带色标签
  const listTagMaps = computed(() => ({
    customerGrade: gradeTagMap,
    customerStatus: toStatusTagMap(statusLabels.value)
  }))

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 列表状态
  const loading = ref(false)
  const tableData = ref<Customer[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    code: '',
    name: '',
    taxNumber: '',
    industryLine: '',
    category: '',
    customerType: '',
    customerStatus: undefined as number | undefined,
    approvalStatus: '',
    customerGrade: undefined as 'A' | 'B' | 'C' | undefined,
    source: undefined as number | undefined,
    // 客户经理多选，空数组不限
    ownerIds: [] as number[],
    // 客户所在地省市路径（可只选到省，空数组不限）
    regionPath: [] as string[],
    dateRange: [] as string[]
  })
  // 客户经理筛选候选：全部人员
  const managerOptions = ref<ManagerOption[]>([])

  // 新增对话框（编辑已合并进详情抽屉）
  const dialogVisible = ref(false)
  const importVisible = ref(false)
  // 配置驱动的导入字段：从 basic_info 编排派生，onMounted 异步拉取（与导出列同步机制）
  const customerImportFields = ref<ImportFieldDef[]>([])

  /** 批量导入结束后刷新列表 */
  function handleImportSuccess() {
    fetchList()
  }

  /** 打开批量导入：字段未就绪时兜底加载，避免空字段渲染 */
  async function handleOpenImport() {
    if (!customerImportFields.value.length) {
      customerImportFields.value = await loadCustomerImportFields()
    }
    if (!customerImportFields.value.length) {
      ElMessage.error('客户导入字段加载失败，请刷新页面后重试')
      return
    }
    importVisible.value = true
  }
  const editRef = ref<InstanceType<typeof CustomerInfoEdit>>()

  // 客户详情抽屉
  const detailVisible = ref(false)
  const detailCustomerId = ref<number | null>(null)

  /** 加载客户列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCustomerList({
        code: filterForm.code || undefined,
        name: filterForm.name || undefined,
        taxNumber: filterForm.taxNumber || undefined,
        industryLine: filterForm.industryLine || undefined,
        category: filterForm.category || undefined,
        customerType: filterForm.customerType || undefined,
        customerStatus: filterForm.customerStatus,
        approvalStatus: filterForm.approvalStatus || undefined,
        customerGrade: filterForm.customerGrade,
        source: filterForm.source,
        ownerIds: filterForm.ownerIds?.length ? filterForm.ownerIds : undefined,
        regionPath: filterForm.regionPath?.length ? filterForm.regionPath : undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取客户列表失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列跟随列表列（见 exportConfig.ts）
  const { exporting, progressText, handleExport } = useCustomerExport(
    filterForm,
    listColumns,
    hiddenCodes
  )
  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      code: '',
      name: '',
      taxNumber: '',
      industryLine: '',
      category: '',
      customerType: '',
      customerStatus: undefined,
      approvalStatus: '',
      customerGrade: undefined,
      source: undefined,
      ownerIds: [],
      regionPath: [],
      dateRange: []
    })
    handleSearch()
  }

  function handleAdd() {
    dialogVisible.value = true
  }

  /** 点击确定：触发新增子表单提交（审批人由服务端取默认值），成功后关闭 */
  async function handleAddConfirm() {
    const ok = await editRef.value?.submit()
    if (ok) dialogVisible.value = false
  }

  /** 新增成功回调：刷新列表 */
  function onAdded() {
    fetchList()
  }

  async function handleDelete(row: Customer) {
    try {
      await ElMessageBox.confirm(`确定删除客户「${row.name}」吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteCustomer(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  /** 打开客户详情抽屉：无 customer:archive:detail 时入口不生效 */
  function handleViewDetail(row: Customer) {
    if (!can('detail')) return
    detailCustomerId.value = row.id
    detailVisible.value = true
  }

  let refreshOnReturn = false
  onDeactivated(() => {
    refreshOnReturn = true
  })
  onActivated(() => {
    if (refreshOnReturn) {
      refreshOnReturn = false
      fetchList()
    }
  })

  onMounted(async () => {
    fetchList()
    fetchAllPages((p) => getManagerOptions(undefined, p))
      .then((list) => (managerOptions.value = list))
      .catch(() => (managerOptions.value = []))
    // 拉取配置驱动的导入字段（对话框默认关闭，用户点开前通常已就绪）
    customerImportFields.value = await loadCustomerImportFields()
  })
</script>

<style lang="scss" scoped>
  .customer-archive {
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
