<template>
  <div class="organization-position">
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="岗位名称">
          <ElInput
            v-model="filterForm.keyword"
            placeholder="输入岗位名称"
            clearable
            class="filter-input"
          />
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton :icon="Document" :loading="exporting" @click="handleExport">导出 Excel</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增</ElButton>
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽来自「组织管理/职位管理/职位信息」编排 -->
        <DynamicTable
          menu="organization"
          sub-page="org_position"
          sub-module="position_list"
          :data="tableData"
          :data-loading="loading"
          :action-width="210"
          height="100%"
          empty-text="暂无岗位数据"
        >
          <!-- 尾部操作列：编辑/操作日志/删除 -->
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleEdit(row as PositionItem)">编辑</ElButton>
            <ElButton link type="primary" @click="openHistory(row as PositionItem)"
              >操作日志</ElButton
            >
            <ElButton link type="danger" @click="handleDelete(row as PositionItem)">删除</ElButton>
          </template>
        </DynamicTable>
      </div>
    </ElCard>

    <ElDialog v-model="dialogVisible" :title="dialogTitle" width="500px" @closed="resetForm">
      <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <ElFormItem label="岗位名称" prop="name">
          <ElInput v-model="form.name" placeholder="请输入岗位名称" maxlength="50" />
        </ElFormItem>
        <ElFormItem label="岗位描述">
          <ElInput
            v-model="form.description"
            type="textarea"
            :rows="3"
            placeholder="请输入岗位描述"
            maxlength="200"
          />
        </ElFormItem>
        <ElFormItem label="排序">
          <ElInputNumber v-model="form.orderNum" :min="0" :max="9999" style="width: 100%" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDialog>

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="position"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Search, Plus, Document } from '@element-plus/icons-vue'
  import type { FormInstance, FormRules } from 'element-plus'
  import { getPositionList, addPosition, updatePosition, deletePosition } from '@/api/organization'
  import { usePositionExport } from './exportConfig'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'OrganizationPosition' })

  interface PositionItem {
    id: number
    name: string
    description: string | null
    orderNum: number
    createTime: string
  }

  const filterForm = reactive({ keyword: '' })
  const loading = ref(false)
  const tableData = ref<PositionItem[]>([])

  const dialogVisible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const form = reactive({
    id: undefined as number | undefined,
    name: '',
    description: '',
    orderNum: 0
  })
  const dialogTitle = computed(() => (form.id ? '编辑岗位' : '新增岗位'))

  const formRules: FormRules = {
    name: [{ required: true, message: '请输入岗位名称', trigger: 'blur' }]
  }

  async function loadList() {
    loading.value = true
    try {
      const { data } = await getPositionList({
        keyword: filterForm.keyword || undefined,
        pageSize: 100
      })
      tableData.value = data?.list || []
    } catch {
      ElMessage.error('加载岗位列表失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：配置驱动主体列(跟随「组织管理/职位信息」编排),按筛选拉全量
  const { exporting, handleExport, loadExportColumns } = usePositionExport(filterForm)

  function handleSearch() {
    loadList()
  }

  function handleAdd() {
    dialogVisible.value = true
  }

  function handleEdit(row: PositionItem) {
    Object.assign(form, {
      id: row.id,
      name: row.name,
      description: row.description || '',
      orderNum: row.orderNum
    })
    dialogVisible.value = true
  }

  async function handleDelete(row: PositionItem) {
    try {
      await ElMessageBox.confirm(`确定要删除岗位"${row.name}"吗？`, '提示', { type: 'warning' })
      await deletePosition(row.id)
      ElMessage.success('删除成功')
      loadList()
    } catch (error: any) {
      if (error !== 'cancel') ElMessage.error(error.message || '删除失败')
    }
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      const data = {
        name: form.name,
        description: form.description || undefined,
        orderNum: form.orderNum
      }
      if (form.id) {
        await updatePosition({ id: form.id, ...data })
      } else {
        await addPosition(data)
      }
      ElMessage.success(form.id ? '更新成功' : '新增成功')
      dialogVisible.value = false
      loadList()
    } catch (error: any) {
      if (error !== false) ElMessage.error(error.message || '操作失败')
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, { id: undefined, name: '', description: '', orderNum: 0 })
  }

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: PositionItem) {
    historyId.value = row.id
    historyVisible.value = true
  }

  onMounted(() => {
    loadList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .organization-position {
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
      display: flex;
      flex-direction: column;
      overflow: hidden;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        padding: 16px;
      }

      .table-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 16px;
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }
    }
  }
</style>
