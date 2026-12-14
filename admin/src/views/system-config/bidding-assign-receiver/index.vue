<template>
  <div class="page">
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filter" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="业务区域">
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
        <ElFormItem label="接收人">
          <ElSelect v-model="filter.receiverId" clearable filterable placeholder="搜索并选择接收人">
            <ElOption
              v-for="user in filterUsers"
              :key="user.id"
              :label="user.name"
              :value="user.id"
            />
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
      <!-- 表头行：左侧默认接收人，右侧操作按钮 -->
      <div class="table-header">
        <div class="default-receiver">
          <span>默认接收人：{{ defaultReceiver.receiverName || '未设置' }}</span>
          <ElTag
            v-if="defaultReceiver.receiverId && !defaultReceiver.receiverActive"
            size="small"
            type="info"
            >已停用</ElTag
          >
          <ElTag
            v-else-if="defaultReceiver.receiverId && defaultReceiver.receiverHasMenu === false"
            size="small"
            type="info"
            >缺少招投标立项分配菜单权限</ElTag
          >
          <ElButton v-if="can('set-default')" link type="primary" @click="defaultVisible = true"
            >设置默认接收人</ElButton
          >
          <span class="default-tip">业务区域未匹配到接收人的商机，待办发给默认接收人</span>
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
            >新增接收人配置</ElButton
          >
        </div>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列/顺序/表头/列宽来自「招投标立项分配接收人-列表列」编排 -->
        <DynamicTable
          menu="system_config"
          sub-page="sys_bidding_assign_receiver"
          sub-module="config_list"
          :data="rows"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          :action-width="240"
          height="100%"
          empty-text="暂无接收人配置"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 接收人已停用、或在职但缺立项分配菜单权限时在姓名后加标签 -->
          <template #col:receiverName="{ row }">
            {{ row.receiverName }}
            <ElTag v-if="row.receiverActive === false" size="small" type="info">已停用</ElTag>
            <ElTag v-else-if="row.receiverHasMenu === false" size="small" type="info"
              >缺少招投标立项分配菜单权限</ElTag
            >
          </template>
          <!-- 操作按钮直接放进 DynamicTable 的统一容器，间距与其他列表页一致；全部无权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('edit')"
              link
              type="primary"
              @click="openForm(row as BiddingAssignReceiver)"
              >编辑</ElButton
            >
            <ElButton
              v-if="can('delete')"
              link
              type="danger"
              @click="removeRow(row as BiddingAssignReceiver)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="biddingAssignReceiver"
              :entity-id="(row as BiddingAssignReceiver).id"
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
      object-name="招投标立项分配接收人"
      :fields="importFields"
      :notice="BIDDING_ASSIGN_IMPORT_NOTICE"
      :preload="importer.preload"
      :enrich="importer.enrich"
      :before-submit="importer.beforeSubmit"
      :submit-row="importer.submit"
      @success="reloadAfterChange"
    />
    <ReceiverLogDrawer v-model="logsVisible" />
    <!-- 配置驱动表单：字段/顺序/必填来自「配置信息」编排，与导入模板同源；新增区域多选，编辑区域单选 -->
    <ElDialog
      v-model="visible"
      :title="editingRow ? '编辑接收人配置' : '新增接收人配置'"
      width="560px"
      @closed="runtimeRef?.reset()"
    >
      <DynamicFormRuntime
        ref="runtimeRef"
        menu="system_config"
        sub-page="sys_bidding_assign_receiver"
        sub-module="config_basic"
        label-width="110px"
        :extra-options="receiverOptions"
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
    <DefaultReceiverDialog
      v-model="defaultVisible"
      :users="users"
      :current="defaultReceiver"
      @saved="defaultReceiver = $event"
    />
  </div>
</template>

<script setup lang="ts">
  // 招投标立项分配接收人：按商机业务区域配置「待指定投标负责人」待办的接收人，另设默认接收人兜底
  import { computed, onMounted, reactive, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document, Plus, Tickets, Upload } from '@element-plus/icons-vue'
  import { errorText } from '@/utils/errorText'
  import { CHINA_REGIONS } from '@/utils/constants/chinaRegion'
  import { fetchAllPages } from '@/utils/http/pagination'
  import type { ManagerOption } from '@/api/customer'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    deleteBiddingAssignReceiver,
    getBiddingAssignDefaultReceiver,
    getBiddingAssignReceiverCandidates,
    getBiddingAssignReceivers,
    saveBiddingAssignReceiver,
    type BiddingAssignDefaultReceiver,
    type BiddingAssignReceiver
  } from '@/api/biddingAssignReceiver'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ImportDialog from '@/components/ImportDialog/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useAuth } from '@/composables/useAuth'
  import type { ImportFieldDef } from '@/utils/importExcel'
  import ReceiverLogDrawer from './components/ReceiverLogDrawer.vue'
  import DefaultReceiverDialog from './components/DefaultReceiverDialog.vue'
  import { BIDDING_ASSIGN_IMPORT_NOTICE, createBiddingAssignImport } from './importConfig'
  import { useBiddingAssignReceiverExport } from './exportConfig'
  import {
    emptyReceiverFilter,
    snapshotReceiverFilter,
    toReceiverQuery,
    type ReceiverFilter,
    type ReceiverQuery
  } from './listFilter'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import RegionScopeCascader from '@/components/business/RegionScopeCascader/index.vue'
  import { useOccupiedRegions } from '@/components/business/RegionScopeCascader/occupiedRegions'
  /** 配置区域：编辑时为 [省] 或 [省, 市]，新增时为其数组 */
  type RegionValue = string[] | string[][]
  defineOptions({ name: 'BiddingAssignReceiver' })

  // 按钮权限：行内操作全部无权限时整列隐藏
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`system:bidding-assign-receiver:${action}`)
  const hasAnyRowAction = computed(() => ['edit', 'delete', 'audit-log'].some((a) => can(a)))

  const rows = ref<BiddingAssignReceiver[]>([]),
    users = ref<ManagerOption[]>([]),
    loading = ref(false),
    busy = ref(false)
  const pagination = reactive({ page: 1, pageSize: 10, total: 0 })
  const filter = reactive<ReceiverFilter>(emptyReceiverFilter())
  const appliedFilter = ref<ReceiverFilter>(emptyReceiverFilter())
  const visible = ref(false),
    importVisible = ref(false),
    importFields = ref<ImportFieldDef[]>([])
  // 导入配置随页面实例创建，预加载的人员与占用地区不在页面卸载后残留
  const importer = createBiddingAssignImport()
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  // 当前编辑的配置；为空即新增
  const editingRow = ref<BiddingAssignReceiver | null>(null)
  // 已被其他配置占用的地区：表单级联中置灰不可选
  const { occupiedKeys, refreshOccupied } = useOccupiedRegions(() =>
    fetchAllPages((page) => getBiddingAssignReceivers(page))
  )
  const defaultReceiver = ref<BiddingAssignDefaultReceiver>({
    receiverId: null,
    receiverName: '',
    receiverActive: false
  })
  const defaultVisible = ref(false),
    logsVisible = ref(false)
  // 接收人下拉选项：在职且具备招投标立项分配菜单权限的人员（由候选接口过滤）
  const receiverOptions = computed(() => ({
    receiverId: users.value.map((user) => ({ label: user.name, value: user.id }))
  }))
  // 筛选用接收人：从全部配置行派生、按接收人去重，含已停用或缺权限的接收人，便于排查
  const filterUsers = ref<{ id: number; name: string }[]>([])
  async function loadFilterUsers() {
    try {
      const list = await fetchAllPages((page) => getBiddingAssignReceivers(page))
      filterUsers.value = [
        ...new Map(
          list.map((r) => [r.receiverId, { id: r.receiverId, name: r.receiverName }])
        ).values()
      ]
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '获取接收人筛选项失败'))
    }
  }

  /** 配置增删或导入后：刷新列表与接收人筛选项 */
  async function reloadAfterChange() {
    await Promise.all([load(), loadFilterUsers()])
  }
  // 列显示配置：勾选清单由 DynamicTable 编排列动态构建
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('bidding-assign-receiver')
  // 列表已加载的列：同时供「字段配置」与导出使用
  const listColumns = ref<PlacementFieldItem[]>([])
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    listColumns.value = columns
    syncColumns(columns, candidateCodes)
  }

  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  /** 由已生效的筛选条件组装查询参数，列表与导出共用 */
  function buildQuery(): ReceiverQuery {
    return toReceiverQuery(appliedFilter.value)
  }

  async function load() {
    loading.value = true
    try {
      const { data } = await getBiddingAssignReceivers({
        ...buildQuery(),
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      rows.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '获取接收人配置失败'))
    } finally {
      loading.value = false
    }
  }

  async function loadDefault() {
    try {
      const { data } = await getBiddingAssignDefaultReceiver()
      if (data) defaultReceiver.value = data
    } catch (e: unknown) {
      ElMessage.error(errorText(e, '获取默认接收人失败'))
    }
  }

  function handleSearch() {
    appliedFilter.value = snapshotReceiverFilter(filter)
    pagination.page = 1
    void load()
  }

  function handleReset() {
    Object.assign(filter, emptyReceiverFilter())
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
    // 已停用或缺立项分配菜单权限的接收人不回填：下拉里没有该人员，留空触发必填提示，要求重新选择
    const usable = row?.receiverActive !== false && row?.receiverHasMenu !== false
    runtime.setModel({
      receiverId: usable ? row?.receiverId : undefined,
      regions: row ? (row.city ? [row.province, row.city] : [row.province]) : []
    })
  }

  /** 打开表单：上次编排加载失败时重新拉取，成功后由 @loaded 回填 */
  function openForm(row?: BiddingAssignReceiver) {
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
      const receiverId = model.receiverId as number
      const row = editingRow.value
      // 编辑传单个地区拆成省、市；新增传多选地区
      const region = (model.regions || []) as string[]
      await saveBiddingAssignReceiver(
        row
          ? { id: row.id, receiverId, province: region[0], city: region[1] || '' }
          : { receiverId, regions: model.regions as string[][] }
      )
      ElMessage.success('接收人配置已保存')
      visible.value = false
      await reloadAfterChange()
    } catch (e: unknown) {
      // 校验未通过不抛错；取不到文案时不弹空提示
      const message = errorText(e, '')
      if (message) ElMessage.error(message)
    } finally {
      busy.value = false
    }
  }

  async function removeRow(row: BiddingAssignReceiver) {
    try {
      await ElMessageBox.confirm(
        `确定删除“${row.regionText || row.province} - ${row.receiverName}”的接收人配置吗？`,
        '提示',
        { type: 'warning' }
      )
      await deleteBiddingAssignReceiver(row.id)
      ElMessage.success('删除成功')
      // 删除当前页最后一条时回退一页
      if (rows.value.length === 1 && pagination.page > 1) pagination.page--
      await reloadAfterChange()
    } catch (e: unknown) {
      // 确认框取消或关闭时 reject 的是字符串 'cancel' / 'close'
      if (e !== 'cancel' && e !== 'close') ElMessage.error(errorText(e, '删除失败'))
    }
  }

  // 导出：列跟随列表编排列，按当前筛选拉全量
  const { exporting, handleExport } = useBiddingAssignReceiverExport(
    () => fetchAllPages((page) => getBiddingAssignReceivers({ ...buildQuery(), ...page })),
    listColumns,
    hiddenCodes
  )
  /** 批量导入：导入字段懒加载，加载失败时提示且不打开弹窗 */
  async function handleImport() {
    if (!importFields.value.length) importFields.value = await importer.loadFields()
    if (!importFields.value.length) {
      ElMessage.error('接收人配置导入字段加载失败，请刷新页面后重试')
      return
    }
    importVisible.value = true
  }

  onMounted(async () => {
    await Promise.all([
      load(),
      loadDefault(),
      loadFilterUsers(),
      // 候选接口已按在职且具备立项分配菜单权限过滤，与保存校验同一口径
      fetchAllPages((page) => getBiddingAssignReceiverCandidates(page))
        .then((list) => {
          users.value = list
        })
        .catch((error: unknown) => ElMessage.error(errorText(error, '获取人员列表失败')))
    ])
  })
</script>

<style lang="scss" scoped src="./bidding-assign-receiver.scss"></style>
