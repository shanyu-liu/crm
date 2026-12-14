<template>
  <div class="bidding-unit-subject">
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="投标主体编号"
          ><ElInput
            v-model="filter.code"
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
            ><ElOption
              v-for="o in subjectStatusOptions"
              :key="o.value"
              :label="o.label"
              :value="o.value" /></ElSelect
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
          ><RemotePersonSelect v-model="filter.creatorId" placeholder="请选择创建人"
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
          ><ElButton
            v-if="can('export')"
            :icon="Document"
            :loading="exporting"
            @click="handleExport"
            >导出 Excel</ElButton
          ><ElButton v-if="can('import')" :icon="Upload" @click="handleImport">批量导入</ElButton
          ><ColumnSettings
            v-if="can('field-config')"
            v-model="checkList"
            @reset="resetColumns"
          /><ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAdd"
            >新增投标单位主体</ElButton
          ></div
        ></div
      >
      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽均来自「投标单位主体-列表列」编排（3.5.8.5-6） -->
        <DynamicTable
          menu="system_config"
          sub-page="sys_bidding_unit_subject"
          sub-module="subject_list"
          :data="list"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :tag-maps="subjectTagMaps"
          :action-width="240"
          height="100%"
          empty-text="暂无投标单位主体"
          @columns-loaded="onColumnsLoaded"
        >
          <template v-if="hasAnyRowAction" #actions="{ row }"
            ><ElButton
              v-if="can('edit')"
              link
              type="primary"
              @click="handleEdit(row as BiddingUnitSubject)"
              >编辑</ElButton
            ><ElButton
              v-if="can('enable')"
              link
              type="primary"
              @click="handleToggleStatus(row as BiddingUnitSubject)"
              >{{ row.status === 1 ? '停用' : '启用' }}</ElButton
            ><ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="handleDelete(row as BiddingUnitSubject)"
              >删除</ElButton
            ><AuditLogButton
              v-if="can('audit-log')"
              entity-type="biddingUnitSubject"
              :entity-id="(row as BiddingUnitSubject).id"
          /></template>
        </DynamicTable>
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
      <!-- 配置驱动表单：字段/顺序/必填/长度校验来自「投标单位主体-投标单位主体信息」编排，与导入模板同源 -->
      <DynamicFormRuntime
        ref="runtimeRef"
        menu="system_config"
        sub-page="sys_bidding_unit_subject"
        sub-module="subject_basic"
        label-width="110px"
        @loaded="onFormLoaded"
        @load-error="onFormLoadError"
      >
        <!-- 启用状态：开关，打开为启用、关闭为停用 -->
        <template #field:status="{ value, set }">
          <ElSwitch :model-value="value === 1" @update:model-value="set($event ? 1 : 0)" />
        </template>
      </DynamicFormRuntime>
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
  import { computed, onMounted, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document, Plus, Upload } from '@element-plus/icons-vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import {
    loadBiddingUnitSubjectImportFields,
    enrichBiddingUnitSubjectRow,
    submitBiddingUnitSubjectRow
  } from './importConfig'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { useBiddingUnitSubjectExport } from './exportConfig'
  import {
    addBiddingUnitSubject,
    deleteBiddingUnitSubject,
    getBiddingUnitSubjectList,
    updateBiddingUnitSubject,
    updateBiddingUnitSubjectStatus,
    type BiddingUnitSubject
  } from '@/api/biddingUnitSubject'
  import { useAuth } from '@/composables/useAuth'
  import { errorText } from '@/utils/errorText'
  defineOptions({ name: 'BiddingUnitSubject' })

  // 按钮权限：编辑、启停、删除、操作日志全部无权限时隐藏操作列
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:bidding-unit-subject:${action}`)
  const hasAnyRowAction = computed(() =>
    ['edit', 'enable', 'delete', 'audit-log'].some((a) => can(a))
  )
  const loading = ref(false),
    saving = ref(false),
    list = ref<BiddingUnitSubject[]>([]),
    dialogVisible = ref(false),
    importVisible = ref(false),
    runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>(),
    importFields = ref<ImportFieldDef[]>([])
  // 当前编辑的记录；为空即新增
  const editingRow = ref<BiddingUnitSubject | null>(null),
    editing = computed(() => !!editingRow.value)
  const filter = reactive({
      code: '',
      biddingSubjectName: '',
      status: '' as number | '',
      dataCode: '',
      financeCode: '',
      // 创建人存人员档案编号（D82）
      creatorId: null as number | null,
      dateRange: undefined as [string, string] | undefined
    }),
    pagination = reactive({ page: 1, pageSize: 10, total: 0 })
  /** 新增态的初始模型（键为编排数据键）：启用状态默认启用，其余留空 */
  function initialModel(): Record<string, unknown> {
    return { subjectName: '', dataCode: '', financeCode: '', extAttr: '', remark: '', status: 1 }
  }
  // 启用状态选项与名称：取字典「主体状态」contract_subject_status（与合同主体共用，3.5.8.5-7）
  const { options: subjectStatusOptions, labelMap: subjectStatusLabels } =
    useDictOptions('contract_subject_status')
  // 列表 tag 列配色：启用状态启用/停用（文案读字典，字典未加载时用原文兜底）
  const subjectTagMaps = computed(() => ({
    status: {
      '1': { tagType: 'success' as const, label: subjectStatusLabels.value['1'] || '启用' },
      '0': { tagType: 'info' as const, label: subjectStatusLabels.value['0'] || '停用' }
    }
  }))
  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建，存储键沿用原固定列表（数据键一致，已存勾选继续生效）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('bidding-unit-subject')
  // 列表已加载的列：同时供「字段配置」与导出使用
  const listColumns = ref<PlacementFieldItem[]>([])
  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }
  // 运行时隐藏的列数据键：未勾选项，传给 DynamicTable 过滤
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))
  function buildQuery() {
    return {
      code: filter.code || undefined,
      biddingSubjectName: filter.biddingSubjectName || undefined,
      status: filter.status === '' ? undefined : filter.status,
      dataCode: filter.dataCode || undefined,
      financeCode: filter.financeCode || undefined,
      creatorId: filter.creatorId ?? undefined,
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
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '获取投标单位主体失败'))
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
      code: '',
      biddingSubjectName: '',
      status: '',
      dataCode: '',
      financeCode: '',
      creatorId: null,
      dateRange: undefined
    })
    handleSearch()
  }
  // 表单编排加载失败标记：失败时禁止提交，避免空模型覆盖原记录
  const formLoadFailed = ref(false)
  function onFormLoaded() {
    formLoadFailed.value = false
    fillForm()
  }
  // 编排加载失败：运行时组件已提示原因，这里收起表单（SRS：字段加载失败时收起表单，再次打开时重新获取）
  function onFormLoadError() {
    formLoadFailed.value = true
    dialogVisible.value = false
  }
  /** 打开表单：上次编排加载失败时重新拉取，成功后由 @loaded 回填，失败则再次收起 */
  function openForm() {
    dialogVisible.value = true
    if (formLoadFailed.value && runtimeRef.value) {
      runtimeRef.value.reload()
      return
    }
    fillForm()
  }
  /**
   * 按当前编辑记录回填表单模型（新增态用初始模型）。
   * 抽屉首次打开时内容懒渲染、运行时组件尚未挂载，由 @loaded 再触发一次
   */
  function fillForm() {
    const runtime = runtimeRef.value
    if (!runtime) return
    runtime.reset()
    runtime.setModel(editingRow.value ? { ...editingRow.value } : initialModel())
  }
  function handleAdd() {
    editingRow.value = null
    openForm()
  }
  function handleEdit(row: BiddingUnitSubject) {
    editingRow.value = row
    openForm()
  }
  /** 关闭后清空表单与校验提示，避免下次打开残留上一条数据 */
  function resetForm() {
    runtimeRef.value?.reset()
  }
  async function handleSubmit() {
    const runtime = runtimeRef.value
    if (!runtime) return
    // 编排未加载成功时模型未回填，提交会以空值覆盖原记录
    if (formLoadFailed.value) {
      ElMessage.warning('表单配置加载失败，暂无法保存，请刷新页面后重试')
      return
    }
    try {
      if (!(await runtime.validate())) return
      saving.value = true
      const model = runtime.getModel()
      const row = editingRow.value
      // 数据项代码为空时保存为投标主体名称（新增时始终兜底）。
      // 编辑时 dataCode 字段只读会被 getModel 剔除：此时不提交该键，更新接口按原记录合并，保留原值
      const dataCodeEditable = !row || 'dataCode' in model
      const payload = {
        ...model,
        ...(dataCodeEditable
          ? { dataCode: runtime.getValue('dataCode') || runtime.getValue('subjectName') }
          : {})
      } as Partial<BiddingUnitSubject>
      if (row) await updateBiddingUnitSubject({ ...payload, id: row.id })
      else await addBiddingUnitSubject(payload)
      ElMessage.success('投标单位主体已保存')
      dialogVisible.value = false
      fetchList()
    } catch (error: unknown) {
      // 服务端返回明确原因时才提示
      const message = errorText(error, '')
      if (message) ElMessage.error(message)
    } finally {
      saving.value = false
    }
  }
  async function handleToggleStatus(row: BiddingUnitSubject) {
    try {
      const next = row.status === 1 ? 0 : 1
      await updateBiddingUnitSubjectStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchList()
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '操作失败'))
    }
  }
  async function handleDelete(row: BiddingUnitSubject) {
    try {
      await ElMessageBox.confirm(
        `确定删除投标单位主体「${row.subjectName}」吗？删除后将无法恢复。`,
        '提示',
        { type: 'warning' }
      )
      await deleteBiddingUnitSubject(row.id)
      ElMessage.success('删除成功')
      if (list.value.length === 1 && pagination.page > 1) pagination.page--
      fetchList()
    } catch (error: unknown) {
      // 确认框取消时 reject 的是字符串，须先排除，否则会误弹「删除失败」
      if (error !== 'cancel' && error !== 'close') ElMessage.error(errorText(error, '删除失败'))
    }
  }
  // 导出：主表列与列表编排列一致（含字段配置中隐藏的列），状态文案与列表同源，按当前筛选拉全量
  const { exporting, handleExport } = useBiddingUnitSubjectExport(
    () => fetchAllPages((p) => getBiddingUnitSubjectList({ ...buildQuery(), ...p })),
    listColumns,
    hiddenCodes,
    subjectTagMaps
  )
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
