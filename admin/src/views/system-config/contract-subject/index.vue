<!-- 合同主体页面：维护收入合同签订时可选的我方签订主体，支持配置驱动列表、增删改、导入导出 -->
<template>
  <div class="contract-subject">
    <!-- 筛选栏 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="合同主体编号">
          <ElInput
            v-model="filter.code"
            placeholder="按合同主体编号搜索"
            clearable
            @keyup.enter="handleSearch"
          />
        </ElFormItem>
        <ElFormItem label="合同主体">
          <ElInput
            v-model="filter.contractSubject"
            placeholder="按合同主体名称搜索"
            clearable
            @keyup.enter="handleSearch"
          />
        </ElFormItem>
        <ElFormItem label="启用状态">
          <ElSelect v-model="filter.status" placeholder="全部状态" clearable>
            <ElOption
              v-for="o in subjectStatusOptions"
              :key="o.value"
              :label="o.label"
              :value="o.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="注册地">
          <ElInput v-model="filter.registerPlace" placeholder="按注册地搜索" clearable />
        </ElFormItem>
        <ElFormItem label="数据项代码">
          <ElInput v-model="filter.dataCode" placeholder="按数据项代码搜索" clearable />
        </ElFormItem>
        <ElFormItem label="财务编码">
          <ElInput v-model="filter.financeCode" placeholder="按财务编码搜索" clearable />
        </ElFormItem>
        <ElFormItem label="创建人">
          <RemotePersonSelect v-model="filter.creatorId" placeholder="请选择创建人" />
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filter.dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            clearable
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 列表 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <div class="header-actions">
          <ElButton v-if="can('export')" :icon="Document" :loading="exporting" @click="handleExport"
            >导出 Excel</ElButton
          >
          <ElButton v-if="can('import')" :icon="Upload" @click="handleOpenImport">
            批量导入
          </ElButton>
          <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
          <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd">
            新增合同主体
          </ElButton>
        </div>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「合同主体-列表列」编排，实时同步 -->
        <DynamicTable
          menu="system_config"
          sub-page="sys_contract_subject"
          sub-module="subject_list"
          :data="list"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :tag-maps="subjectTagMaps"
          :action-width="240"
          height="100%"
          empty-text="暂无合同主体"
          @columns-loaded="onColumnsLoaded"
        >
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('edit')"
              link
              type="primary"
              @click="handleEdit(row as ContractSubject)"
              >编辑</ElButton
            >
            <ElButton
              v-if="can('enable')"
              link
              type="primary"
              @click="handleToggleStatus(row as ContractSubject)"
            >
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="handleDelete(row as ContractSubject)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="contractSubject"
              :entity-id="(row as ContractSubject).id"
            />
          </template>
        </DynamicTable>
      </div>
      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchList"
          @current-change="fetchList"
        />
      </div>
    </ElCard>

    <!-- 新增/编辑弹窗 -->
    <SubjectFormDialog
      v-model:open="dialogVisible"
      :edit-data="editingSubject"
      @success="fetchList"
    />

    <!-- 批量导入对话框（字段就绪才挂载，避免空字段渲染） -->
    <ImportDialog
      v-if="subjectImportFields.length"
      v-model="importVisible"
      object-name="合同主体"
      :fields="subjectImportFields"
      :enrich="enrichSubjectRow"
      :submit-row="submitSubjectRow"
      @success="handleImportSuccess"
    />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, onMounted, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document, Upload } from '@element-plus/icons-vue'
  import {
    getContractSubjectList,
    updateContractSubjectStatus,
    deleteContractSubject,
    type ContractSubject
  } from '@/api/contractSubject'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import { useContractSubjectExport } from './exportConfig'
  import { loadSubjectImportFields, enrichSubjectRow, submitSubjectRow } from './importConfig'
  import SubjectFormDialog from './components/SubjectFormDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useDictOptions } from '@/composables/useDictOptions'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'ContractSubject' })

  // 按钮权限：编辑、启停、删除、操作日志全部无权限时隐藏操作列
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:contract-subject:${action}`)
  const hasAnyRowAction = computed(() =>
    ['edit', 'enable', 'delete', 'audit-log'].some((a) => can(a))
  )

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('contract-subject')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 启用状态选项与名称：取字典 contract_subject_status（启用/停用）
  const { options: subjectStatusOptions, labelMap: subjectStatusLabels } =
    useDictOptions('contract_subject_status')

  // 列表 tag 列配色：启用状态启用/停用（注入 DynamicTable 渲染带色标签；文案读字典，原文兜底）
  const subjectTagMaps = computed(() => ({
    status: {
      '1': { tagType: 'success' as const, label: subjectStatusLabels.value['1'] || '启用' },
      '0': { tagType: 'info' as const, label: subjectStatusLabels.value['0'] || '停用' }
    }
  }))

  const loading = ref(false)
  const list = ref<ContractSubject[]>([])
  const filter = reactive<{
    code: string
    contractSubject: string
    status: number | ''
    registerPlace: string
    dataCode: string
    financeCode: string
    /** 创建人人员档案编号（D82） */
    creatorId: number | null
    dateRange: [string, string] | undefined
  }>({
    code: '',
    contractSubject: '',
    status: '',
    registerPlace: '',
    dataCode: '',
    financeCode: '',
    creatorId: null,
    dateRange: undefined
  })
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })
  // 新增/编辑弹窗
  const dialogVisible = ref(false)
  const editingSubject = ref<ContractSubject | null>(null)

  // 批量导入
  const importVisible = ref(false)
  // 配置驱动的导入字段：从 subject_basic 编排派生，onMounted 异步拉取
  const subjectImportFields = ref<ImportFieldDef[]>([])

  /** 构造查询参数：列表与导出共用，避免筛选项两处维护漂移 */
  function buildQuery() {
    return {
      // 按合同主体编号模糊匹配：列表展示的是业务编号，数字 id 已不对外暴露
      code: filter.code || undefined,
      contractSubject: filter.contractSubject || undefined,
      status: filter.status === '' ? undefined : filter.status,
      registerPlace: filter.registerPlace || undefined,
      dataCode: filter.dataCode || undefined,
      financeCode: filter.financeCode || undefined,
      creatorId: filter.creatorId ?? undefined,
      startTime: filter.dateRange?.[0],
      endTime: filter.dateRange?.[1]
    }
  }

  /** 加载合同主体列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getContractSubjectList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      list.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取合同主体失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列与列表列一致,按当前筛选拉全量
  const { exporting, handleExport } = useContractSubjectExport(
    () => fetchAllPages((p) => getContractSubjectList({ ...buildQuery(), ...p })),
    listColumns,
    hiddenCodes,
    // 传 computed：导出时取到字典加载后的最新文案
    subjectTagMaps
  )

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    filter.code = ''
    filter.contractSubject = ''
    filter.status = ''
    filter.registerPlace = ''
    filter.dataCode = ''
    filter.financeCode = ''
    filter.creatorId = null
    filter.dateRange = undefined
    pagination.page = 1
    fetchList()
  }

  function handleAdd() {
    editingSubject.value = null
    dialogVisible.value = true
  }

  function handleEdit(row: ContractSubject) {
    editingSubject.value = row
    dialogVisible.value = true
  }

  /** 打开批量导入：字段未就绪时兜底加载，避免空字段渲染 */
  async function handleOpenImport() {
    if (!subjectImportFields.value.length) {
      subjectImportFields.value = await loadSubjectImportFields()
    }
    if (!subjectImportFields.value.length) {
      ElMessage.error('合同主体导入字段加载失败，请刷新页面后重试')
      return
    }
    importVisible.value = true
  }

  /** 批量导入结束后刷新列表 */
  function handleImportSuccess() {
    fetchList()
  }

  async function handleToggleStatus(row: ContractSubject) {
    const next = row.status === 1 ? 0 : 1
    try {
      await updateContractSubjectStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  async function handleDelete(row: ContractSubject) {
    try {
      await ElMessageBox.confirm(
        `确定删除合同主体「${row.subjectName}」吗？删除后将无法恢复。`,
        '提示',
        { type: 'warning' }
      )
      await deleteContractSubject(row.id)
      ElMessage.success('删除成功')
      // 删除当前页最后一条时回退一页
      if (list.value.length === 1 && pagination.page > 1) pagination.page--
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  onMounted(async () => {
    fetchList()
    // 拉取配置驱动的导入字段（对话框默认关闭，用户点开前通常已就绪）
    subjectImportFields.value = await loadSubjectImportFields()
  })
</script>

<style lang="scss" scoped>
  .contract-subject {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
    }

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        margin-bottom: 16px;

        .card-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .header-actions {
          display: flex;
          gap: 12px;
          margin-left: auto;
        }
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .pagination-container {
        flex-shrink: 0;
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
      }
    }
  }
</style>
