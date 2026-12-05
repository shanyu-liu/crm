<template>
  <div class="bidding-unit-subject">
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="投标主体编号"
          ><ElInput
            v-model="filter.biddingSubjectId"
            placeholder="单行输入"
            clearable
            @keyup.enter="handleSearch"
        /></ElFormItem>
        <ElFormItem label="投标主体名称"
          ><ElInput
            v-model="filter.biddingSubjectName"
            placeholder="单行输入"
            clearable
            @keyup.enter="handleSearch"
        /></ElFormItem>
        <ElFormItem label="启用状态"
          ><ElSelect v-model="filter.status" placeholder="全部状态" clearable
            ><ElOption label="启用" :value="1" /><ElOption label="停用" :value="0" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="数据项代码"
          ><ElInput
            v-model="filter.dataCode"
            placeholder="按数据项代码搜索"
            clearable
            @keyup.enter="handleSearch"
        /></ElFormItem>
        <ElFormItem label="财务编码"
          ><ElInput
            v-model="filter.financeCode"
            placeholder="按财务编码搜索"
            clearable
            @keyup.enter="handleSearch"
        /></ElFormItem>
        <ElFormItem label="创建人"
          ><ElInput
            v-model="filter.creatorName"
            placeholder="按创建人搜索"
            clearable
            @keyup.enter="handleSearch"
        /></ElFormItem>
        <ElFormItem label="创建时间"
          ><ElDatePicker
            v-model="filter.dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            clearable
        /></ElFormItem>
      </FilterBar>
    </ElCard>
    <ElCard shadow="never" class="table-card">
      <div class="table-header"
        ><div class="header-actions"
          ><ElButton :icon="Document" :loading="exporting" @click="handleExport"
            >导出 Excel</ElButton
          ><ElButton :icon="Upload" @click="handleImport">批量导入</ElButton
          ><ColumnSettings v-model="checkList" @reset="resetColumns" /><ElButton
            type="primary"
            :icon="Plus"
            @click="handleAdd"
            >新增投标单位主体</ElButton
          ></div
        ></div
      >
      <div class="table-container">
        <ElTable v-loading="loading" :data="list" height="100%" stripe>
          <ElTableColumn
            v-if="visible('id')"
            prop="id"
            label="投标主体编号"
            width="150"
            align="center"
          /><ElTableColumn
            v-if="visible('subjectName')"
            prop="subjectName"
            label="投标主体名称"
            min-width="220"
            align="center"
            show-overflow-tooltip
          /><ElTableColumn
            v-if="visible('dataCode')"
            prop="dataCode"
            label="数据项代码"
            min-width="160"
            align="center"
          /><ElTableColumn
            v-if="visible('status')"
            prop="status"
            label="启用状态"
            width="110"
            align="center"
            ><template #default="{ row }"
              ><ElTag :type="row.status === 1 ? 'success' : 'info'">{{
                row.status === 1 ? '启用' : '停用'
              }}</ElTag></template
            ></ElTableColumn
          >
          <ElTableColumn
            v-if="visible('financeCode')"
            prop="financeCode"
            label="财务编码"
            min-width="120"
            align="center"
          /><ElTableColumn
            v-if="visible('remark')"
            prop="remark"
            label="备注"
            min-width="180"
            align="center"
            show-overflow-tooltip
          /><ElTableColumn
            v-if="visible('extAttr')"
            prop="extAttr"
            label="扩展属性"
            min-width="100"
            align="center"
          /><ElTableColumn
            v-if="visible('creatorName')"
            prop="creatorName"
            label="创建人"
            min-width="120"
            align="center"
          /><ElTableColumn
            v-if="visible('createTime')"
            prop="createTime"
            label="创建时间"
            min-width="160"
            align="center"
          /><ElTableColumn
            v-if="visible('updaterName')"
            prop="updaterName"
            label="修改人"
            min-width="120"
            align="center"
          /><ElTableColumn
            v-if="visible('updateTime')"
            prop="updateTime"
            label="修改时间"
            min-width="160"
            align="center"
          />
          <ElTableColumn label="操作" width="240" fixed="right" align="center"
            ><template #default="{ row }"
              ><ElButton link type="primary" @click="handleEdit(row as BiddingUnitSubject)"
                >编辑</ElButton
              ><ElButton
                link
                type="primary"
                @click="handleToggleStatus(row as BiddingUnitSubject)"
                >{{ row.status === 1 ? '停用' : '启用' }}</ElButton
              ><ElButton link type="danger" @click="handleDelete(row as BiddingUnitSubject)"
                >删除</ElButton
              ><AuditLogButton entity-type="biddingUnitSubject" :entity-id="row.id" /></template
          ></ElTableColumn>
        </ElTable>
      </div>
      <div class="pagination-container"
        ><ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchList"
          @current-change="fetchList"
      /></div>
    </ElCard>
    <ElDrawer
      v-model="dialogVisible"
      :title="editing ? '编辑投标单位主体' : '新增投标单位主体'"
      size="1600px"
      @closed="resetForm"
    >
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px">
        <ElFormItem label="投标主体名称" prop="subjectName"
          ><ElInput
            v-model="form.subjectName"
            placeholder="请输入投标主体名称"
            maxlength="100" /></ElFormItem
        ><ElFormItem label="数据项代码"
          ><ElInput v-model="form.dataCode" placeholder="选填" maxlength="100" /></ElFormItem
        ><ElFormItem label="财务编码"
          ><ElInput v-model="form.financeCode" placeholder="选填" maxlength="50" /></ElFormItem
        ><ElFormItem label="扩展属性" prop="extAttr"
          ><ElInput v-model="form.extAttr" placeholder="选填" maxlength="50" /></ElFormItem
        ><ElFormItem label="备注"
          ><ElInput v-model="form.remark" type="textarea" :rows="3" maxlength="200" /></ElFormItem
        ><ElFormItem label="启用状态"
          ><ElSwitch v-model="form.status" :active-value="1" :inactive-value="0"
        /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="dialogVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="saving" @click="handleSubmit">保存</ElButton></template
      >
    </ElDrawer>
    <ImportDialog
      v-if="importFields.length"
      v-model="importVisible"
      object-name="投标单位主体"
      :fields="importFields"
      :enrich="enrichBiddingUnitSubjectRow"
      :submit-row="submitBiddingUnitSubjectRow"
      @success="fetchList"
    />
  </div>
</template>
<script setup lang="ts">
  import { onMounted, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Document, Plus, Upload } from '@element-plus/icons-vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import {
    loadBiddingUnitSubjectImportFields,
    enrichBiddingUnitSubjectRow,
    submitBiddingUnitSubjectRow
  } from './importConfig'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import { fetchAllPages } from '@/utils/http/pagination'
  import {
    addBiddingUnitSubject,
    deleteBiddingUnitSubject,
    getBiddingUnitSubjectList,
    updateBiddingUnitSubject,
    updateBiddingUnitSubjectStatus,
    type BiddingUnitSubject
  } from '@/api/biddingUnitSubject'
  defineOptions({ name: 'BiddingUnitSubject' })
  const loading = ref(false),
    saving = ref(false),
    exporting = ref(false),
    list = ref<BiddingUnitSubject[]>([]),
    dialogVisible = ref(false),
    importVisible = ref(false),
    editing = ref(false),
    formRef = ref<FormInstance>(),
    importFields = ref<ImportFieldDef[]>([])
  const filter = reactive({
      biddingSubjectId: '',
      biddingSubjectName: '',
      status: '' as number | '',
      dataCode: '',
      financeCode: '',
      creatorName: '',
      dateRange: undefined as [string, string] | undefined
    }),
    pagination = reactive({ page: 1, pageSize: 10, total: 0 })
  const initialForm = () => ({
      id: undefined as number | undefined,
      subjectName: '',
      dataCode: '',
      financeCode: '',
      remark: '',
      status: 1,
      extAttr: ''
    }),
    form = reactive(initialForm())
  const rules: FormRules = {
    subjectName: [
      { required: true, message: '请输入投标主体名称', trigger: 'blur' },
      { min: 2, max: 100, message: '投标主体名称长度为2-100个字符', trigger: 'blur' }
    ]
  }
  const columnDefs = [
    { prop: 'id', label: '投标主体编号' },
    { prop: 'subjectName', label: '投标主体名称' },
    { prop: 'dataCode', label: '数据项代码' },
    { prop: 'status', label: '启用状态' },
    { prop: 'financeCode', label: '财务编码' },
    { prop: 'remark', label: '备注' },
    { prop: 'extAttr', label: '扩展属性' },
    { prop: 'creatorName', label: '创建人' },
    { prop: 'createTime', label: '创建时间' },
    { prop: 'updaterName', label: '修改人' },
    { prop: 'updateTime', label: '修改时间' }
  ]
  const {
    checkList,
    isVisible: visible,
    reset: resetColumns
  } = useColumnSettings('bidding-unit-subject', columnDefs)
  function buildQuery() {
    return {
      biddingSubjectId: filter.biddingSubjectId || undefined,
      biddingSubjectName: filter.biddingSubjectName || undefined,
      status: filter.status === '' ? undefined : filter.status,
      dataCode: filter.dataCode || undefined,
      financeCode: filter.financeCode || undefined,
      creatorName: filter.creatorName || undefined,
      startTime: filter.dateRange?.[0],
      endTime: filter.dateRange?.[1]
    }
  }
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBiddingUnitSubjectList({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      list.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取投标单位主体失败')
    } finally {
      loading.value = false
    }
  }
  function handleSearch() {
    pagination.page = 1
    fetchList()
  }
  function handleReset() {
    Object.assign(filter, {
      biddingSubjectId: '',
      biddingSubjectName: '',
      status: '',
      dataCode: '',
      financeCode: '',
      creatorName: '',
      dateRange: undefined
    })
    handleSearch()
  }
  function handleAdd() {
    Object.assign(form, initialForm())
    editing.value = false
    dialogVisible.value = true
  }
  function handleEdit(row: BiddingUnitSubject) {
    Object.assign(form, row)
    editing.value = true
    dialogVisible.value = true
  }
  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      saving.value = true
      const payload = { ...form, dataCode: form.dataCode || form.subjectName }
      if (editing.value && form.id) await updateBiddingUnitSubject(payload as any)
      else await addBiddingUnitSubject(payload)
      ElMessage.success('投标单位主体已保存')
      dialogVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      saving.value = false
    }
  }
  async function handleToggleStatus(row: BiddingUnitSubject) {
    try {
      await updateBiddingUnitSubjectStatus(row.id, row.status === 1 ? 0 : 1)
      ElMessage.success('状态已更新')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }
  async function handleDelete(row: BiddingUnitSubject) {
    try {
      await ElMessageBox.confirm(
        `确定删除投标单位主体“${row.subjectName}”吗？删除后将无法恢复。`,
        '提示',
        { type: 'warning' }
      )
      await deleteBiddingUnitSubject(row.id)
      ElMessage.success('删除成功')
      if (list.value.length === 1 && pagination.page > 1) pagination.page--
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }
  async function handleExport() {
    exporting.value = true
    try {
      const rows = await fetchAllPages((p) => getBiddingUnitSubjectList({ ...buildQuery(), ...p }))
      const cols = columnDefs.filter(
        (column) => checkList.value.find((item) => item.prop === column.prop)?.checked !== false
      )
      const { exportRowsToExcel } = await import('@/utils/exportExcel')
      exportRowsToExcel(
        '投标单位主体列表',
        cols.map((column) => ({ prop: column.prop, label: column.label })),
        rows as unknown as Record<string, unknown>[]
      )
    } finally {
      exporting.value = false
    }
  }
  async function handleImport() {
    if (!importFields.value.length) importFields.value = await loadBiddingUnitSubjectImportFields()
    if (!importFields.value.length) {
      ElMessage.error('投标单位主体导入字段加载失败，请刷新页面后重试')
      return
    }
    importVisible.value = true
  }
  onMounted(async () => {
    fetchList()
    importFields.value = await loadBiddingUnitSubjectImportFields()
  })
</script>
<style lang="scss" scoped>
  .bidding-unit-subject {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
    .filter-card,
    .table-card {
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
    }
    .table-card {
      flex: 1;
      overflow: hidden;
      :deep(.el-card__body) {
        height: 100%;
        padding: 20px;
        display: flex;
        flex-direction: column;
      }
    }
    .table-header {
      flex-shrink: 0;
      display: flex;
      justify-content: flex-end;
      margin-bottom: 16px;
    }
    .header-actions {
      display: flex;
      gap: 12px;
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
</style>
