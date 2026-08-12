<!-- 合同主体页面：维护收入合同签订时可选的我方签订主体，支持配置驱动列表、增删改、导入导出 -->
<template>
  <div class="contract-subject">
    <!-- 筛选栏 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :inline="true" class="filter-form">
        <ElFormItem label="数据项ID">
          <ElInput v-model="filter.id" placeholder="按数据项ID搜索" clearable @keyup.enter="handleSearch" />
        </ElFormItem>
        <ElFormItem label="数据项名称">
          <ElInput
            v-model="filter.subjectName"
            placeholder="按合同主体名称搜索"
            clearable
            @keyup.enter="handleSearch"
          />
        </ElFormItem>
        <ElFormItem label="启用状态">
          <ElSelect v-model="filter.status" placeholder="全部状态" clearable style="width: 140px">
            <ElOption label="启用" :value="1" />
            <ElOption label="停用" :value="0" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">查询</ElButton>
          <ElButton :icon="RefreshLeft" @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <!-- 列表 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <span class="card-title">合同主体</span>
        <div class="header-actions">
          <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
          <ElButton :icon="Upload" @click="handleOpenImport">批量导入</ElButton>
          <ElButton type="primary" :icon="Plus" @click="handleAdd">新增合同主体</ElButton>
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
          :tag-maps="subjectTagMaps"
          :action-width="240"
          height="100%"
          empty-text="暂无合同主体"
        >
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleEdit(row as ContractSubject)">编辑</ElButton>
            <ElButton link type="primary" @click="handleToggleStatus(row as ContractSubject)">
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <ElButton link type="primary" @click="openHistory(row as ContractSubject)"
              >操作日志</ElButton
            >
            <ElButton link type="danger" @click="handleDelete(row as ContractSubject)">删除</ElButton>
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
    <SubjectFormDialog v-model:open="dialogVisible" :edit-data="editingSubject" @success="fetchList" />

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

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="contractSubject"
      :entity-id="historyId"
    />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search, RefreshLeft, Document, Upload } from '@element-plus/icons-vue'
  import {
    getContractSubjectList,
    updateContractSubjectStatus,
    deleteContractSubject,
    type ContractSubject
  } from '@/api/contractSubject'
  import { useContractSubjectExport } from './exportConfig'
  import { loadSubjectImportFields, enrichSubjectRow, submitSubjectRow } from './importConfig'
  import SubjectFormDialog from './components/SubjectFormDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import type { ImportFieldDef } from '@/utils/importExcel'

  defineOptions({ name: 'ContractSubject' })

  // 列表 tag 列配色：启用状态启用/停用（注入 DynamicTable 渲染带色标签）
  const subjectTagMaps = {
    status: {
      '1': { tagType: 'success' as const, label: '启用' },
      '0': { tagType: 'info' as const, label: '停用' }
    }
  }

  const loading = ref(false)
  const list = ref<ContractSubject[]>([])
  const filter = reactive<{ id: string; subjectName: string; status: number | '' }>({
    id: '',
    subjectName: '',
    status: ''
  })
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })

  // 新增/编辑弹窗
  const dialogVisible = ref(false)
  const editingSubject = ref<ContractSubject | null>(null)

  // 批量导入
  const importVisible = ref(false)
  // 配置驱动的导入字段：从 subject_basic 编排派生，onMounted 异步拉取
  const subjectImportFields = ref<ImportFieldDef[]>([])

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)

  /** 加载合同主体列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getContractSubjectList({
        id: filter.id ? Number(filter.id) : undefined,
        subjectName: filter.subjectName || undefined,
        status: filter.status === '' ? undefined : filter.status,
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

  // 导出：配置驱动主体列(跟随「系统配置/合同主体信息」编排),按当前筛选拉全量
  const { exporting, handleExport, loadExportColumns } = useContractSubjectExport(async () => {
    const { data } = await getContractSubjectList({
      id: filter.id ? Number(filter.id) : undefined,
      subjectName: filter.subjectName || undefined,
      status: filter.status === '' ? undefined : filter.status,
      page: 1,
      pageSize: 99999
    })
    return data?.list || []
  })

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    filter.id = ''
    filter.subjectName = ''
    filter.status = ''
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
        `确定删除合同主体"${row.subjectName}"吗？删除后将无法恢复。`,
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

  /** 打开某合同主体的操作日志 */
  function openHistory(row: ContractSubject) {
    historyId.value = row.id
    historyVisible.value = true
  }

  onMounted(async () => {
    fetchList()
    loadExportColumns()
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
        justify-content: space-between;
        margin-bottom: 16px;

        .card-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .header-actions {
          display: flex;
          gap: 12px;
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

