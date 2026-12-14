<template>
  <div class="page">
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="配置区域">
          <ElCascader
            v-model="filter.region"
            :options="CHINA_REGIONS"
            :props="{ checkStrictly: true }"
            clearable
            filterable
            :show-all-levels="true"
            placeholder="请选择省份/城市"
          />
        </ElFormItem>
        <ElFormItem label="查看人">
          <ElSelect v-model="filter.viewerId" clearable filterable placeholder="搜索并选择查看人">
            <ElOption v-for="user in users" :key="user.id" :label="user.name" :value="user.id" />
          </ElSelect>
        </ElFormItem>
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
      <!-- 表头行：左侧默认查看人，右侧操作按钮 -->
      <div class="table-header">
        <div class="default-viewer">
          <span>默认查看人：{{ defaultViewer.viewerName || '未设置' }}</span>
          <ElTag
            v-if="defaultViewer.viewerId && !defaultViewer.viewerActive"
            size="small"
            type="info"
            >已停用</ElTag
          >
          <ElButton v-if="can('set-default')" link type="primary" @click="defaultVisible = true"
            >设置默认查看人</ElButton
          >
          <span class="default-tip"
            >{{ meta.regionName }}未匹配到查看人的{{ meta.dataName }}，由默认查看人查看</span
          >
        </div>
        <div class="actions">
          <ElButton v-if="can('export')" :icon="Document" :loading="exporting" @click="handleExport"
            >导出 Excel</ElButton
          >
          <ElButton v-if="can('import')" :icon="Upload" @click="handleImport">批量导入</ElButton>
          <ElButton v-if="can('audit-log')" :icon="Tickets" @click="logsVisible = true"
            >操作日志</ElButton
          >
          <ColumnSettings v-model="checkList" @reset="resetColumns" />
          <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="openForm()"
            >新增查看人配置</ElButton
          >
        </div>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽来自本页「列表列」编排 -->
        <DynamicTable
          menu="system_config"
          :sub-page="meta.subPage"
          sub-module="config_list"
          :data="rows"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :action-width="240"
          height="100%"
          empty-text="暂无查看人配置"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 查看人已停用时在姓名后加标签 -->
          <template #col:viewerName="{ row }">
            {{ row.viewerName }}
            <ElTag v-if="row.viewerActive === false" size="small" type="info">已停用</ElTag>
          </template>
          <!-- 操作按钮直接放进 DynamicTable 的统一容器，间距与其他列表页一致 -->
          <!-- 行内操作全部无权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('edit')"
              link
              type="primary"
              @click="openForm(row as RegionViewScope)"
              >编辑</ElButton
            >
            <ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="removeRow(row as RegionViewScope)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              :entity-type="props.entityType"
              :entity-id="(row as RegionViewScope).id"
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
          @size-change="handlePageSizeChange"
          @current-change="load"
        />
      </div>
    </ElCard>
    <ImportDialog
      v-if="importFields.length"
      v-model="importVisible"
      :object-name="meta.title"
      :fields="importFields"
      :notice="REGION_VIEW_SCOPE_IMPORT_NOTICE"
      :preload="importer.preload"
      :enrich="importer.enrich"
      :before-submit="importer.beforeSubmit"
      :submit-row="importer.submit"
      @success="load"
    />
    <ViewerLogDrawer v-model="logsVisible" :entity="props.entityType" :title="meta.title" />
    <!-- 配置驱动表单：字段/顺序/必填来自「配置信息」编排，与导入模板同源；新增区域多选，编辑区域单选 -->
    <ElDialog
      v-model="visible"
      :title="editingRow ? '编辑查看人配置' : '新增查看人配置'"
      width="560px"
      @closed="runtimeRef?.reset()"
    >
      <DynamicFormRuntime
        ref="runtimeRef"
        menu="system_config"
        :sub-page="meta.subPage"
        sub-module="config_basic"
        label-width="110px"
        :extra-options="viewerOptions"
        @loaded="onFormLoaded"
        @load-error="onFormLoadError"
      >
        <template #field:regions="{ value, set }">
          <RegionScopeCascader
            :model-value="value as RegionValue"
            :multiple="!editingRow"
            :occupied="occupiedKeys"
            @update:model-value="set"
          />
        </template>
      </DynamicFormRuntime>
      <template #footer
        ><ElButton @click="visible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="save">保存</ElButton></template
      >
    </ElDialog>
    <DefaultViewerDialog
      v-model="defaultVisible"
      :kind="kind"
      :users="users"
      :current="defaultViewer"
      @saved="defaultViewer = $event"
    />
  </div>
</template>

<script setup lang="ts">
  // 线索分配 / 商机分配查看范围共用页面：按地区配置查看人，另设默认查看人兜底；只控制查看范围，不派待办
  import { computed, onMounted, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document, Plus, Tickets, Upload } from '@element-plus/icons-vue'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { errorText } from '@/utils/errorText'
  import { getManagerOptions, type ManagerOption } from '@/api/customer'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    deleteRegionViewScope,
    getRegionViewScopeDefaultViewer,
    getRegionViewScopes,
    saveRegionViewScope,
    type RegionViewScope,
    type RegionViewScopeDefaultViewer,
    type RegionViewScopeKind
  } from '@/api/regionViewScope'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useAuth } from '@/composables/useAuth'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import RegionScopeCascader from '@/components/business/RegionScopeCascader/index.vue'
  import { useOccupiedRegions } from '@/components/business/RegionScopeCascader/occupiedRegions'
  import ViewerLogDrawer from './components/ViewerLogDrawer.vue'
  import DefaultViewerDialog from './components/DefaultViewerDialog.vue'
  import { createRegionViewScopeImport, REGION_VIEW_SCOPE_IMPORT_NOTICE } from './importConfig'
  import { useRegionViewScopeExport } from './exportConfig'
  import { REGION_VIEW_SCOPE_META } from './meta'

  /** 配置区域：编辑时为 [省] 或 [省, 市]，新增时为其数组 */
  type RegionValue = string[] | string[][]

  const props = defineProps<{
    /** 配置类别：线索分配 / 商机分配；由路由入口固定传入，不会变化 */
    kind: RegionViewScopeKind
    /** 操作日志实体类型，入口页以字面量传入，供日志入口守卫脚本计数 */
    entityType: string
  }>()

  // kind 由入口页固定传入，页面生命周期内不变，可直接取一次
  const meta = REGION_VIEW_SCOPE_META[props.kind]
  const importer = createRegionViewScopeImport(props.kind)

  // 按钮权限：两页按各自菜单 path 取权限码；行内操作全部无权限时整列隐藏
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:${meta.permPath}:${action}`)
  const hasAnyRowAction = computed(() => ['edit', 'delete', 'audit-log'].some((a) => can(a)))

  interface ViewerFilter {
    // 级联点 × 清空后 element-plus 回填 undefined，不是空数组
    region: string[] | undefined
    viewerId: number | undefined
    /** 创建人人员档案编号（D82） */
    creatorId: number | null
    dateRange: [string, string] | undefined
  }

  const emptyFilter = (): ViewerFilter => ({
    region: [],
    viewerId: undefined,
    creatorId: null,
    dateRange: undefined
  })

  const rows = ref<RegionViewScope[]>([]),
    users = ref<ManagerOption[]>([]),
    loading = ref(false),
    busy = ref(false)
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })
  const filter = reactive<ViewerFilter>(emptyFilter())
  const appliedFilter = ref<ViewerFilter>(emptyFilter())
  const visible = ref(false),
    importVisible = ref(false),
    importFields = ref<ImportFieldDef[]>([])
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  // 当前编辑的配置；为空即新增
  const editingRow = ref<RegionViewScope | null>(null)
  // 已被其他配置占用的地区：表单级联中置灰不可选
  const { occupiedKeys, refreshOccupied } = useOccupiedRegions(() =>
    fetchAllPages((page) => getRegionViewScopes(props.kind, page))
  )
  const defaultViewer = ref<RegionViewScopeDefaultViewer>({
    viewerId: null,
    viewerName: '',
    viewerActive: false
  })
  const defaultVisible = ref(false),
    logsVisible = ref(false)
  // 查看人下拉选项：组织架构中的在职人员
  const viewerOptions = computed(() => ({
    viewerId: users.value.map((user) => ({ label: user.name, value: user.id }))
  }))

  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建
  const { checkList, syncColumns, reset: resetColumns } = useDynamicColumnSettings(meta.columnKey)
  // 列表已加载的列：同时供「字段配置」与导出使用
  const listColumns = ref<PlacementFieldItem[]>([])
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  async function load() {
    loading.value = true
    try {
      const { data } = await getRegionViewScopes(props.kind, {
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      rows.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '获取查看人配置失败'))
    } finally {
      loading.value = false
    }
  }

  async function loadDefault() {
    try {
      const { data } = await getRegionViewScopeDefaultViewer(props.kind)
      if (data) defaultViewer.value = data
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '获取默认查看人失败'))
    }
  }

  /** 由已生效的筛选条件组装查询参数，列表与导出共用 */
  function buildQuery() {
    const applied = appliedFilter.value
    return {
      province: applied.region?.[0],
      city: applied.region?.[1],
      viewerId: applied.viewerId,
      creatorId: applied.creatorId ?? undefined,
      startTime: applied.dateRange?.[0],
      endTime: applied.dateRange?.[1]
    }
  }

  function handleSearch() {
    appliedFilter.value = {
      ...filter,
      region: [...(filter.region ?? [])],
      dateRange: filter.dateRange ? ([...filter.dateRange] as [string, string]) : undefined
    }
    pagination.page = 1
    void load()
  }

  function handleReset() {
    Object.assign(filter, emptyFilter())
    handleSearch()
  }

  function handlePageSizeChange() {
    pagination.page = 1
    void load()
  }

  // 表单编排加载失败标记：失败时禁止提交，避免空模型覆盖原记录
  const formLoadFailed = ref(false)
  function onFormLoaded() {
    formLoadFailed.value = false
    fillForm()
  }
  // 编排加载失败：运行时组件已提示原因，这里收起表单
  function onFormLoadError() {
    formLoadFailed.value = true
    visible.value = false
  }

  /** 回填表单：编辑态区域为单个 [省] 或 [省, 市]，新增态区域为空的多选 */
  function fillForm() {
    const runtime = runtimeRef.value
    if (!runtime) return
    runtime.reset()
    const row = editingRow.value
    runtime.setModel({
      // 已停用的查看人不回填：下拉里没有该人员，留空触发必填提示，要求重新选择
      viewerId: row?.viewerActive === false ? undefined : row?.viewerId,
      regions: row ? (row.city ? [row.province, row.city] : [row.province]) : []
    })
  }

  /** 打开表单：上次编排加载失败时重新拉取，成功后由 @loaded 回填 */
  function openForm(row?: RegionViewScope) {
    editingRow.value = row || null
    visible.value = true
    // 编辑时本条记录自己的地区不算占用
    void refreshOccupied(row?.id)
    if (formLoadFailed.value && runtimeRef.value) {
      runtimeRef.value.reload()
      return
    }
    fillForm()
  }

  async function save() {
    const runtime = runtimeRef.value
    if (!runtime) return
    if (formLoadFailed.value) {
      ElMessage.warning('表单配置加载失败，暂无法保存，请刷新页面后重试')
      return
    }
    try {
      if (!(await runtime.validate())) return
      busy.value = true
      const model = runtime.getModel()
      const viewerId = model.viewerId as number
      const row = editingRow.value
      // 编辑传单个地区拆成省、市；新增传多选地区
      const region = (model.regions || []) as string[]
      await saveRegionViewScope(
        props.kind,
        row
          ? { id: row.id, viewerId, province: region[0], city: region[1] || '' }
          : { viewerId, regions: model.regions as string[][] }
      )
      ElMessage.success('查看人配置已保存')
      visible.value = false
      await load()
    } catch (e: unknown) {
      // 校验未通过不抛错；取不到文案时不弹空提示
      const message = errorText(e, '')
      if (message) ElMessage.error(message)
    } finally {
      busy.value = false
    }
  }

  async function removeRow(row: RegionViewScope) {
    try {
      await ElMessageBox.confirm(
        `确定删除“${row.regionText || row.province} - ${row.viewerName}”的查看人配置吗？`,
        '提示',
        { type: 'warning' }
      )
      await deleteRegionViewScope(props.kind, row.id)
      ElMessage.success('删除成功')
      // 删除当前页最后一条时回退一页
      if (rows.value.length === 1 && pagination.page > 1) pagination.page--
      await load()
    } catch (e: unknown) {
      // 确认框取消或关闭时 reject 的是字符串 'cancel' / 'close'
      if (e !== 'cancel' && e !== 'close') ElMessage.error(errorText(e, '删除失败'))
    }
  }

  // 导出：列跟随列表编排列，按当前筛选拉全量
  const { exporting, handleExport } = useRegionViewScopeExport(
    meta.title,
    () => fetchAllPages((page) => getRegionViewScopes(props.kind, { ...buildQuery(), ...page })),
    listColumns,
    hiddenCodes
  )

  /** 批量导入：导入字段懒加载，加载失败时提示且不打开弹窗 */
  async function handleImport() {
    if (!importFields.value.length) importFields.value = await importer.loadFields()
    if (!importFields.value.length) {
      ElMessage.error('查看人配置导入字段加载失败，请刷新页面后重试')
      return
    }
    importVisible.value = true
  }

  onMounted(async () => {
    await Promise.all([
      load(),
      loadDefault(),
      fetchAllPages((page) => getManagerOptions(undefined, page))
        .then((list) => {
          users.value = list.filter((user) => user.status !== 0)
        })
        .catch((error: unknown) => ElMessage.error(errorText(error, '获取人员列表失败')))
    ])
  })
</script>

<style lang="scss" scoped src="./region-view-scope.scss"></style>
