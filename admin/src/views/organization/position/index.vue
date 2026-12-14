<template>
  <div class="organization-position">
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="岗位名称">
          <ElInput v-model="filterForm.keyword" placeholder="输入岗位名称" clearable />
        </ElFormItem>
        <ElFormItem label="岗位状态">
          <ElSelect v-model="filterForm.status" placeholder="全部" clearable>
            <ElOption label="启用" :value="1" />
            <ElOption label="禁用" :value="0" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="创建时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            clearable
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 org:position:* 按钮权限显隐 -->
        <ElButton v-if="can('export')" :icon="Document" :loading="exporting" @click="handleExport"
          >导出 Excel</ElButton
        >
        <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd">新增</ElButton>
      </div>

      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽来自「组织管理/职位管理/职位信息」编排 -->
        <DynamicTable
          menu="organization"
          sub-page="org_position"
          sub-module="position_list"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :action-width="210"
          height="100%"
          empty-text="暂无岗位数据"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 尾部操作列：编辑/操作日志/删除；无任一行内权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('edit')"
              link
              type="primary"
              @click="handleEdit(row as PositionItem)"
              >编辑</ElButton
            >
            <ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="handleDelete(row as PositionItem)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="position"
              :entity-id="(row as PositionItem).id"
            />
          </template>
        </DynamicTable>
      </div>
    </ElCard>

    <ElDrawer v-model="dialogVisible" :title="dialogTitle" size="1600px" @closed="resetForm">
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
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Document } from '@element-plus/icons-vue'
  import type { FormInstance, FormRules } from 'element-plus'
  import { getPositionList, addPosition, updatePosition, deletePosition } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import FilterBar from '@/components/FilterBar/index.vue'
  import { usePositionExport } from './exportConfig'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'OrganizationPosition' })

  // 按钮权限：org:position:{动作}，超管由 hasAuth 内部放行
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`org:position:${action}`)
  const hasAnyRowAction = computed(() => ['edit', 'delete', 'audit-log'].some((a) => can(a)))

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('organization-position')

  // 列表已加载的列：同时供「字段配置」与导出使用，导出列与列表列一模一样
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  interface PositionItem {
    id: number
    name: string
    description: string | null
    orderNum: number
    createTime: string
  }

  const filterForm = reactive({
    keyword: '',
    status: '' as number | '',
    dateRange: undefined as [string, string] | undefined
  })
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
      // 岗位页不分页，按筛选翻页拉全量
      tableData.value = await fetchAllPages((p) =>
        getPositionList({
          keyword: filterForm.keyword || undefined,
          status: filterForm.status === '' ? undefined : Number(filterForm.status),
          startTime: filterForm.dateRange?.[0],
          endTime: filterForm.dateRange?.[1],
          ...p
        })
      )
    } catch {
      ElMessage.error('加载岗位列表失败')
    } finally {
      loading.value = false
    }
  }

  // 导出：主表列与列表列一致,按筛选拉全量
  const { exporting, handleExport } = usePositionExport(filterForm, listColumns, hiddenCodes)

  function handleSearch() {
    loadList()
  }

  function handleReset() {
    filterForm.keyword = ''
    filterForm.status = ''
    filterForm.dateRange = undefined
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

  onMounted(() => {
    loadList()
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
