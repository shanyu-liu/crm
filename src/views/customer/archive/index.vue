<!-- 客户档案页面：客户档案的筛选、列表、增删改、层级关系配置、组织树查看 -->
<template>
  <div class="customer-archive">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="客户名称">
          <ElInput v-model="filterForm.name" placeholder="输入客户名称" clearable />
        </ElFormItem>
        <ElFormItem label="客户税号">
          <ElInput v-model="filterForm.taxNumber" placeholder="输入客户税号" clearable />
        </ElFormItem>
        <ElFormItem label="行业线">
          <ElSelect v-model="filterForm.industryLine" placeholder="请选择" clearable>
            <ElOption
              v-for="item in INDUSTRY_LINE_OPTIONS"
              :key="item"
              :label="item"
              :value="item"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="所属类别">
          <ElSelect v-model="filterForm.category" placeholder="请选择" clearable>
            <ElOption v-for="item in CATEGORY_OPTIONS" :key="item" :label="item" :value="item" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户类型">
          <ElSelect v-model="filterForm.customerType" placeholder="请选择" clearable>
            <ElOption
              v-for="item in CUSTOMER_TYPE_OPTIONS"
              :key="item"
              :label="item"
              :value="item"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户状态">
          <ElSelect v-model="filterForm.customerStatus" placeholder="请选择" clearable>
            <ElOption
              v-for="s in STATUS_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户等级">
          <ElSelect v-model="filterForm.customerGrade" placeholder="请选择" clearable>
            <ElOption v-for="g in GRADE_OPTIONS" :key="g.value" :label="g.label" :value="g.value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="客户来源">
          <ElSelect v-model="filterForm.source" placeholder="请选择" clearable>
            <ElOption
              v-for="s in SOURCE_OPTIONS"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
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
      <div class="table-header">
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">{{
          exporting && progressText ? progressText : '导出 Excel'
        }}</ElButton>
        <ElButton :icon="Upload" @click="handleOpenImport">批量导入</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增客户</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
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
          :action-width="300"
          height="100%"
          empty-text="暂无客户数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- name 列：可点跳客户全景 + 层级图标（非配置可表达，走列插槽逃生舱） -->
          <template #col:name="{ row }">
            <ElButton link type="primary" @click="handleViewPanorama(row as Customer)">
              <ElIcon v-if="row.level < 5" class="hierarchy-icon"><Share /></ElIcon>
              {{ row.name }}
            </ElButton>
          </template>
          <!-- source 列：来源枚举值映射为文案 -->
          <template #col:source="{ row }">{{ sourceMap[row.source] || '-' }}</template>
          <!-- 尾部操作列：详情/层级配置/组织树/删除 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleViewDetail(row as Customer)">详情</ElButton>
            <ElButton link type="primary" @click="handleConfigHierarchy(row as Customer)"
              >层级配置</ElButton
            >
            <ElButton link type="primary" @click="openOrgTree">组织树</ElButton>
            <ElButton link type="danger" @click="handleDelete(row as Customer)">删除</ElButton>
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
    <ElDialog v-model="dialogVisible" title="新增客户" width="640px">
      <CustomerInfoEdit v-if="dialogVisible" ref="editRef" :edit-data="null" @success="onAdded" />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="editRef?.submitting" @click="handleAddConfirm"
          >确定</ElButton
        >
      </template>
    </ElDialog>

    <!-- 层级关系配置对话框 -->
    <ElDialog v-model="hierarchyVisible" title="层级关系配置" width="520px">
      <ElForm label-width="100px">
        <ElFormItem label="当前客户">
          <span>{{ hierarchyCustomer?.name }}</span>
        </ElFormItem>
        <ElFormItem label="上级客户">
          <ElTreeSelect
            v-model="hierarchyParentId"
            :data="hierarchyTreeOptions"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择上级客户（最多5级）"
            clearable
            check-strictly
            :render-after-expand="false"
            style="width: 100%"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="hierarchyVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="hierarchySubmitLoading" @click="handleSubmitHierarchy"
          >确定</ElButton
        >
      </template>
    </ElDialog>

    <!-- 组织树查看抽屉 -->
    <OrgTreeDrawer v-model:open="orgTreeVisible" />

    <!-- 客户详情抽屉（含基本信息就地编辑） -->
    <CustomerDetailDrawer
      v-model:open="detailVisible"
      :customer-id="detailCustomerId"
      @refresh="fetchList"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Share, Document, Upload } from '@element-plus/icons-vue'
  import {
    getCustomerList,
    deleteCustomer,
    setCustomerParent,
    getCustomerTree,
    gradeTagMap,
    GRADE_OPTIONS,
    type Customer
  } from '@/api/customer'
  import { useCustomerExport } from './exportConfig'
  import OrgTreeDrawer from './components/OrgTreeDrawer.vue'
  import CustomerDetailDrawer from './components/CustomerDetailDrawer.vue'
  import CustomerInfoEdit from './components/CustomerInfoEdit.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    loadCustomerImportFields,
    preloadCustomerRefs,
    enrichCustomerRow,
    submitCustomerRow
  } from './importConfig'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import {
    INDUSTRY_LINE_OPTIONS,
    CATEGORY_OPTIONS,
    CUSTOMER_TYPE_OPTIONS,
    STATUS_OPTIONS,
    SOURCE_OPTIONS,
    statusTagMap,
    sourceMap
  } from './constants'

  defineOptions({ name: 'CustomerArchive' })

  const router = useRouter()

  // 列显示配置：重要字段默认显示，其余默认隐藏（运行时显隐，叠加在编排配置列之上）
  const { checkList, reset: resetColumns } = useColumnSettings('customer-archive', [
    { prop: 'id', label: '客户ID', defaultVisible: true },
    { prop: 'customerCode', label: '客户编码', defaultVisible: true },
    { prop: 'taxNumber', label: '客户税号', defaultVisible: false },
    { prop: 'category', label: '所属类别', defaultVisible: true },
    { prop: 'industryLine', label: '行业线', defaultVisible: true },
    { prop: 'customerType', label: '客户类型', defaultVisible: true },
    { prop: 'customerGrade', label: '客户等级', defaultVisible: true },
    { prop: 'customerStatus', label: '客户状态', defaultVisible: true },
    { prop: 'source', label: '客户来源', defaultVisible: false },
    { prop: 'departmentName', label: '所属部门', defaultVisible: false },
    { prop: 'parentName', label: '上级客户', defaultVisible: true },
    { prop: 'ownerName', label: '客户经理', defaultVisible: true },
    { prop: 'createTime', label: '创建时间', defaultVisible: true },
    { prop: 'updateTime', label: '更新时间', defaultVisible: true }
  ])

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() =>
    checkList.value.filter((c) => !c.checked).map((c) => c.prop)
  )

  // tag 列配色映射：等级/状态标签沿用页面既有色彩规则，注入 DynamicTable 渲染带色标签
  const listTagMaps = {
    customerGrade: gradeTagMap,
    customerStatus: statusTagMap
  }

  /** 配置列加载完成回调（预留：后续可据配置列动态构建列设置清单） */
  function onColumnsLoaded(_columns: PlacementFieldItem[]) {
    // 当前列设置清单静态维护，dictCode 与配置列对齐；此处预留扩展点
  }

  // 列表状态
  const loading = ref(false)
  const tableData = ref<Customer[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    name: '',
    taxNumber: '',
    industryLine: '',
    category: '',
    customerType: '',
    customerStatus: undefined as number | undefined,
    customerGrade: undefined as 'A' | 'B' | 'C' | undefined,
    source: undefined as number | undefined,
    dateRange: [] as string[]
  })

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
    importVisible.value = true
  }
  const editRef = ref<InstanceType<typeof CustomerInfoEdit>>()
  const hierarchySubmitLoading = ref(false)

  // 层级配置对话框
  const hierarchyVisible = ref(false)
  const hierarchyCustomer = ref<Customer | null>(null)
  const hierarchyParentId = ref<number | null>(null)
  const hierarchyTreeOptions = ref<Customer[]>([])

  // 组织树抽屉
  const orgTreeVisible = ref(false)

  // 客户详情抽屉
  const detailVisible = ref(false)
  const detailCustomerId = ref<number | null>(null)

  /** 加载客户列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getCustomerList({
        name: filterForm.name || undefined,
        taxNumber: filterForm.taxNumber || undefined,
        industryLine: filterForm.industryLine || undefined,
        category: filterForm.category || undefined,
        customerType: filterForm.customerType || undefined,
        customerStatus: filterForm.customerStatus,
        customerGrade: filterForm.customerGrade,
        source: filterForm.source,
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

  // 导出：封装于 useCustomerExport（格式化/固定列/动态主体列/Excel 编排见 exportConfig.ts）
  const { exporting, progressText, handleExport, loadExportColumns } = useCustomerExport(filterForm)
  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      name: '',
      taxNumber: '',
      industryLine: '',
      category: '',
      customerType: '',
      customerStatus: undefined,
      customerGrade: undefined,
      source: undefined,
      dateRange: []
    })
    handleSearch()
  }

  /** 排除指定客户及其子树，用于上级客户可选项 */
  function excludeSubtree(tree: Customer[], excludeId?: number): Customer[] {
    if (!excludeId) return tree
    return tree
      .filter((node) => node.id !== excludeId)
      .map((node) => ({
        ...node,
        children: node.children ? excludeSubtree(node.children, excludeId) : []
      }))
  }

  async function loadParentTree(excludeId?: number) {
    try {
      const { data } = await getCustomerTree()
      return excludeSubtree(data || [], excludeId)
    } catch (error: any) {
      ElMessage.warning(error.message || '上级客户列表加载失败')
      return []
    }
  }

  function handleAdd() {
    dialogVisible.value = true
  }

  /** 点击确定：触发新增子表单提交，成功后关闭 */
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
      await ElMessageBox.confirm(`确定删除客户"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteCustomer(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  async function handleConfigHierarchy(row: Customer) {
    hierarchyCustomer.value = row
    hierarchyParentId.value = row.parentId
    hierarchyTreeOptions.value = await loadParentTree(row.id)
    hierarchyVisible.value = true
  }

  async function handleSubmitHierarchy() {
    if (!hierarchyCustomer.value) return
    try {
      hierarchySubmitLoading.value = true
      await setCustomerParent(hierarchyCustomer.value.id, hierarchyParentId.value)
      ElMessage.success('层级关系已更新')
      hierarchyVisible.value = false
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '配置失败')
    } finally {
      hierarchySubmitLoading.value = false
    }
  }

  function openOrgTree() {
    orgTreeVisible.value = true
  }

  /** 跳转客户全景 */
  function handleViewPanorama(row: Customer) {
    router.push({ path: '/customer/panorama', query: { id: row.id } })
  }

  /** 打开客户详情抽屉 */
  function handleViewDetail(row: Customer) {
    detailCustomerId.value = row.id
    detailVisible.value = true
  }

  onMounted(async () => {
    fetchList()
    loadExportColumns()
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

      .hierarchy-icon {
        margin-right: 4px;
        vertical-align: middle;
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
