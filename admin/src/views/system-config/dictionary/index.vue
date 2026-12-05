<!-- 数据字典管理：左侧位置/字段双维度导航 + 右侧业务字段聚合表（一行一字段，位置明细在编辑抽屉内） -->
<template>
  <div class="dictionary-page">
    <!-- 左侧导航：按位置或按字段浏览，点选过滤字段表 -->
    <DictNavPanel ref="navPanelRef" @select="handleNavSelect" @go-layout="goFieldLayoutAt" />

    <div class="dict-main">
      <!-- 概览条：反映当前筛选结果，指标可点击直接筛选；右侧承载页面级入口 -->
      <DictSummaryBar
        :summary="summary"
        :multi-active="filterForm.onlyMultiPosition === 1"
        :cross-active="filterForm.onlyCrossMenu === 1"
        :nav-label="navLabel"
        @toggle-multi="toggleQuickFilter('onlyMultiPosition')"
        @toggle-cross="toggleQuickFilter('onlyCrossMenu')"
        @clear-nav="clearNav"
      >
        <template #actions>
          <ElButton :icon="Grid" @click="goFieldLayout">页面字段编排</ElButton>
          <ElButton :icon="Connection" @click="openGlobalMapping">枚举映射配置</ElButton>
          <ElButton type="primary" :icon="Plus" @click="handleAddCategory">新增字典</ElButton>
        </template>
      </DictSummaryBar>

      <!-- 筛选卡片 -->
      <ElCard shadow="never" class="filter-card">
        <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
          <ElFormItem label="字段名称">
            <ElInput v-model="filterForm.dictName" placeholder="输入字段名称" clearable />
          </ElFormItem>
          <ElFormItem label="字段编码">
            <ElInput v-model="filterForm.dictCode" placeholder="输入字段编码" clearable />
          </ElFormItem>
          <ElFormItem label="控件类型">
            <ElSelect v-model="filterForm.fieldType" placeholder="全部" clearable filterable>
              <ElOption
                v-for="opt in FIELD_TYPE_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="是否必填">
            <ElSelect v-model="filterForm.required" placeholder="全部" clearable>
              <ElOption label="含必填位置" :value="1" />
              <ElOption label="含选填位置" :value="0" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="状态">
            <ElSelect v-model="filterForm.status" placeholder="全部" clearable>
              <ElOption label="含启用位置" :value="1" />
              <ElOption label="含停用位置" :value="0" />
            </ElSelect>
          </ElFormItem>
        </FilterBar>
      </ElCard>

      <!-- 表格卡片 -->
      <ElCard shadow="never" class="table-card">
        <!-- 表头只留列设置：页面级入口已上移到概览条，此处仅表格自身的显示控制 -->
        <div class="table-header">
          <ColumnSettings v-model="checkList" @reset="resetColumns" />
        </div>

        <div class="table-container">
          <DictFieldTable
            :data="tableData"
            :loading="loading"
            :visible="columnVisible"
            @manage-items="openItemDrawer"
            @edit="handleEditCategory"
          />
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
    </div>

    <!-- 字典新增/编辑抽屉：编辑态内含该字段的「出现位置」区块，位置级操作回调到本页执行 -->
    <CategoryFormDialog
      v-model:open="categoryDialogVisible"
      :edit-data="editingCategory"
      :position-group="editingGroup"
      @success="handleCategorySaved"
      @toggle-status="handleTogglePosition"
      @delete-position="handleDeletePosition"
      @go-layout="handleGoLayout"
      @edit-position="handleEditPosition"
    />
    <!-- 字典项管理抽屉：承载概览摘要 + 字典项维护 -->
    <DictItemDrawer
      ref="itemDrawerRef"
      v-model:open="itemDrawerVisible"
      :dict="currentDict"
      @item-changed="fetchList"
      @open-placement="placementVisible = true"
      @open-mapping="openScopedMapping"
    />
    <!-- 枚举映射配置弹窗（全局或限定当前字典） -->
    <MappingListDialog
      v-model:open="mappingVisible"
      :dict-options="dictOptions"
      :dict-code="mappingScoped && currentDict ? dictKeyOf(currentDict) : undefined"
      :dict-name="mappingScoped ? currentDict?.dictName : undefined"
    />
    <!-- 字段位置配置弹窗：收窄到该字段所属模块，避免同名编码串位 -->
    <FieldPlacementDialog
      v-model:open="placementVisible"
      :dict-code="currentDict?.dictCode || ''"
      :dict-name="currentDict?.dictName || ''"
      :scope="{ menu: currentDict?.menu }"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { Plus, Connection, Grid } from '@element-plus/icons-vue'
  import {
    getDictDefinitionDetail,
    getDictFieldGroupList,
    FIELD_TYPE_OPTIONS,
    type DictDefinition,
    type DictFieldGroup,
    type DictFieldGroupSummary,
    type DictFieldType,
    type DictOption
  } from '@/api/dictionary'
  import { getDictEnumOptions } from '@/api/dictionaryEnum'
  import { dictKeyOf } from '@/components/DynamicForm/dataSources'
  import FilterBar from '@/components/FilterBar/index.vue'
  import DictNavPanel, { type DictNavSelection } from './components/DictNavPanel.vue'
  import DictSummaryBar from './components/DictSummaryBar.vue'
  import DictFieldTable from './components/DictFieldTable.vue'
  import { DICT_COLUMN_DEFS, type DictColumnKey } from './components/dictColumns'
  import CategoryFormDialog from './components/CategoryFormDialog.vue'
  import DictItemDrawer from './components/DictItemDrawer.vue'
  import MappingListDialog from './components/MappingListDialog.vue'
  import FieldPlacementDialog from './components/FieldPlacementDialog.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'
  import { useDictPositionActions } from './composables/useDictPositionActions'

  defineOptions({ name: 'SystemConfigDictionary' })

  const router = useRouter()

  // 列显示配置：该页为原生 ElTable（非 DynamicTable 体系，无 columns-loaded），列固定，走静态定义
  const {
    checkList,
    isVisible,
    reset: resetColumns
  } = useColumnSettings(
    'dict-field-group-list',
    DICT_COLUMN_DEFS.map((def) => ({ ...def }))
  )

  /**
   * 列显隐映射：表格组件按键取用，避免把整个 checkList 结构透给子组件。
   * 此处逐键显式列出而非遍历 DICT_COLUMN_DEFS + Object.fromEntries：后者的返回类型是
   * `{ [k: string]: boolean }`，再 `as Record<DictColumnKey, boolean>` 对「缺键」没有任何强制力
   * （实测在 map 前插一个 filter，vue-tsc 照样 exit 0，而少键 = 该列在子组件里静默消失）。
   * 写成带类型标注的对象字面量后，增删改列键两个方向都会在这里编译报错。
   * 实参走 colVisible 而非直接调 isVisible：后者形参是 string（该 composable 是可复用基础设施，
   * 形参保持 string 以支持其它页面接入，不在其内部收窄），
   * 键名写错（如 'dictNaem'）会静默走 `?? true` 兜底恒真、该列勾选失效且无任何编译期信号。
   * 兜底显示的口径由 useColumnSettings.isVisible 统一持有，不在此重复实现。
   */
  const colVisible = (prop: DictColumnKey) => isVisible(prop)

  const columnVisible = computed<Record<DictColumnKey, boolean>>(() => ({
    dictName: colVisible('dictName'),
    dictCode: colVisible('dictCode'),
    menuName: colVisible('menuName'),
    fieldType: colVisible('fieldType'),
    positions: colVisible('positions'),
    status: colVisible('status'),
    createTime: colVisible('createTime'),
    updateTime: colVisible('updateTime')
  }))

  // 聚合表数据与分页：一行 = 一个业务字段（可能对应多条底层定义）
  const loading = ref(false)
  const tableData = ref<DictFieldGroup[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const summary = ref<DictFieldGroupSummary>({
    fieldCount: 0,
    positionCount: 0,
    multiPositionCount: 0,
    crossMenuCount: 0
  })

  // 筛选：名称 / 编码 / 控件类型 / 必填 / 状态 + 两个快捷开关
  const filterForm = reactive({
    dictName: '',
    dictCode: '',
    fieldType: '' as DictFieldType | '',
    required: '' as number | '',
    status: '' as number | '',
    onlyMultiPosition: '' as number | '',
    onlyCrossMenu: '' as number | ''
  })

  /**
   * 左侧导航产出的筛选条件。位置维度与字段维度由导航容器归一为同一形状，
   * 本页不关心当前是哪种模式，直接把非空项透进请求参数。
   */
  const nav = reactive<DictNavSelection>({
    menu: '',
    subPage: '',
    subModule: '',
    onlyUnplaced: false,
    groupKey: '',
    label: ''
  })
  const navPanelRef = ref<{ refresh: () => void; clearSelection: () => void } | null>(null)
  const navLabel = computed(() => nav.label)

  // 字典下拉选项（供枚举映射的上级/下级字典选择）
  const dictOptions = ref<DictOption[]>([])

  // 弹窗/抽屉状态
  const categoryDialogVisible = ref(false)
  const editingCategory = ref<DictDefinition | null>(null)
  // 编辑抽屉内「出现位置」区块的数据源：即被编辑字段的聚合行（新增态为 null）
  const editingGroup = ref<DictFieldGroup | null>(null)
  const itemDrawerVisible = ref(false)
  // 当前操作的字典定义（抽屉/位置/映射弹窗共用上下文，由聚合行的主定义换取）
  const currentDict = ref<DictDefinition | null>(null)
  const mappingVisible = ref(false)
  // 映射弹窗是否限定当前字典（行内入口=true，顶部全局入口=false）
  const mappingScoped = ref(false)
  const placementVisible = ref(false)
  // 字典项抽屉引用：位置/映射弹窗关闭后调其 refreshOverview 同步概览摘要
  const itemDrawerRef = ref<{ refreshOverview: () => void } | null>(null)

  // 位置/映射弹窗关闭时，若字典项抽屉仍打开，刷新其概览摘要（弹窗叠在抽屉之上，绑定数可能已变）
  watch(
    [placementVisible, mappingVisible],
    ([placement, mapping], [prevPlacement, prevMapping]) => {
      const justClosed = (prevPlacement && !placement) || (prevMapping && !mapping)
      if (justClosed && itemDrawerVisible.value) itemDrawerRef.value?.refreshOverview()
    }
  )

  // ==================== 数据加载 ====================
  // 请求序号：仅接受最新一次结果。位置树刷新后若原选中节点已消失会自动退回「全部位置」并触发取数，
  // 与删除位置时本就发起的那次并发，两者过滤条件不同，乱序返回会让旧条件的空结果盖掉正确数据
  let listReqSeq = 0

  /** 加载业务字段聚合列表（分页 + 筛选 + 位置收窄） */
  async function fetchList() {
    const seq = ++listReqSeq
    loading.value = true
    try {
      const { data } = await getDictFieldGroupList({
        dictName: filterForm.dictName || undefined,
        dictCode: filterForm.dictCode || undefined,
        fieldType: filterForm.fieldType || undefined,
        required: filterForm.required === '' ? undefined : filterForm.required,
        status: filterForm.status === '' ? undefined : filterForm.status,
        onlyMultiPosition: filterForm.onlyMultiPosition === '' ? undefined : 1,
        onlyCrossMenu: filterForm.onlyCrossMenu === '' ? undefined : 1,
        menu: nav.menu || undefined,
        subPage: nav.subPage || undefined,
        subModule: nav.subModule || undefined,
        onlyUnplaced: nav.onlyUnplaced ? 1 : undefined,
        groupKey: nav.groupKey || undefined,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      // 非最新请求的响应一律丢弃，避免过期数据覆盖
      if (seq !== listReqSeq) return
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
      if (data?.summary) summary.value = data.summary
      syncEditingGroup()
    } catch (error: any) {
      if (seq === listReqSeq) ElMessage.error(error.message || '获取字段列表失败')
    } finally {
      // 仅最新请求负责收起加载态，避免过期请求提前关闭
      if (seq === listReqSeq) loading.value = false
    }
  }

  /**
   * 列表刷新后回灌抽屉内的聚合行。
   * 抽屉里改位置状态/删位置会触发 fetchList，若不回灌，抽屉内的位置表会僵在操作前的快照，
   * 用户看不到自己刚做的改动。删到最后一处位置时该字段整行消失，此时直接关抽屉——
   * 定义已不存在，留着表单会指向一条已删记录。
   */
  function syncEditingGroup() {
    const current = editingGroup.value
    if (!current || !categoryDialogVisible.value) return
    const next = tableData.value.find((g) => g.groupKey === current.groupKey)
    if (next?.positions.some((p) => p.definitionId === editingCategory.value?.id)) {
      editingGroup.value = next
    } else {
      categoryDialogVisible.value = false
    }
  }

  /**
   * 加载映射可选字典（键为字典项归属键：枚举字典 enumCode / 无枚举字典字段的 dictCode）。
   * 取全量（含停用、无启用项）：映射列表要靠它回显旧映射的字典名
   */
  async function loadDictOptions() {
    try {
      const { data } = await getDictEnumOptions({ all: 1 })
      dictOptions.value = data || []
    } catch {
      dictOptions.value = []
    }
  }

  // ==================== 筛选交互 ====================
  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  /** 重置只清筛选条件，不动左侧位置选择——位置属导航维度，清空走概览条的位置标签 */
  function handleReset() {
    Object.assign(filterForm, {
      dictName: '',
      dictCode: '',
      fieldType: '',
      required: '',
      status: '',
      onlyMultiPosition: '',
      onlyCrossMenu: ''
    })
    handleSearch()
  }

  /** 概览条指标点击：作为快捷筛选开关，再点一次取消 */
  function toggleQuickFilter(key: 'onlyMultiPosition' | 'onlyCrossMenu') {
    filterForm[key] = filterForm[key] === 1 ? '' : 1
    handleSearch()
  }

  /** 左侧导航选中：整体替换筛选条件，空值即看全部 */
  function handleNavSelect(payload: DictNavSelection) {
    Object.assign(nav, payload)
    handleSearch()
  }

  /** 从概览条清导航：同步清掉左侧高亮，否则标签消失了树里还亮着 */
  function clearNav() {
    navPanelRef.value?.clearSelection()
    handleNavSelect({
      menu: '',
      subPage: '',
      subModule: '',
      onlyUnplaced: false,
      groupKey: '',
      label: ''
    })
  }

  // ==================== 顶部入口 ====================
  /**
   * 跳转到独立的页面字段编排页（兜底入口：不带位置，落地手选）。
   * 字段维度浏览时左侧没有位置节点，只能走这里。
   */
  function goFieldLayout() {
    router.push({ name: 'DictFieldLayout' })
  }

  /**
   * 从左侧位置树的三级节点进编排页，带三级编码直接预选（编排页 applyQueryLocation 消费）。
   * query 键名与位置矩阵那条入口（useDictPositionActions.goLayout）保持一致，同一套消费逻辑。
   */
  function goFieldLayoutAt(payload: { menu: string; subPage: string; subModule: string }) {
    router.push({ name: 'DictFieldLayout', query: { ...payload } })
  }

  /** 顶部按钮打开全局映射配置 */
  function openGlobalMapping() {
    mappingScoped.value = false
    mappingVisible.value = true
  }

  /** 行内打开当前字典的映射（限定当前字典） */
  function openScopedMapping() {
    mappingScoped.value = true
    mappingVisible.value = true
  }

  /**
   * 用聚合行换取其主定义：抽屉/弹窗按底层定义结构消费（需要 subPage/subModule 等位置字段），
   * 聚合行不含这些字段，故用主位置的 definitionId 直接取回原始定义。
   */
  async function resolvePrimaryDefinition(row: DictFieldGroup) {
    const primary = row.positions.find((p) => p.definitionId === row.primaryId) || row.positions[0]
    if (!primary) return null
    try {
      const { data } = await getDictDefinitionDetail(primary.definitionId)
      return data || null
    } catch {
      return null
    }
  }

  /** 打开字典项管理抽屉 */
  async function openItemDrawer(row: DictFieldGroup) {
    const def = await resolvePrimaryDefinition(row)
    if (!def) {
      ElMessage.warning('未找到该字段的定义记录')
      return
    }
    currentDict.value = def
    itemDrawerVisible.value = true
  }

  // ==================== 字段操作 ====================
  /**
   * 字典新增/编辑成功：列表与左侧导航都要刷。
   * 导航不能省——新增的定义天然没有编排记录，会改变「未配置位置」的计数，
   * 而该计数与位置树同源（全局口径），不随列表返回。
   */
  function handleCategorySaved() {
    fetchList()
    navPanelRef.value?.refresh()
  }

  function handleAddCategory() {
    editingCategory.value = null
    editingGroup.value = null
    categoryDialogVisible.value = true
  }

  /**
   * 打开字段时先编辑主定义，
   * 同时把聚合行交给抽屉，位置级属性在抽屉内的「出现位置」区块逐位置改。
   */
  async function handleEditCategory(row: DictFieldGroup) {
    const def = await resolvePrimaryDefinition(row)
    if (!def) {
      ElMessage.warning('未找到该字段的定义记录')
      return
    }
    editingCategory.value = def
    editingGroup.value = row
    categoryDialogVisible.value = true
  }

  async function handleEditPosition(definitionId: number) {
    const group = editingGroup.value
    try {
      const { data } = await getDictDefinitionDetail(definitionId)
      if (data && categoryDialogVisible.value && editingGroup.value === group) {
        editingCategory.value = data
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取位置定义失败')
    }
  }

  // 位置级操作（启停/删除/去编排）由编辑抽屉内的位置矩阵触发，本页只提供副作用回调
  const {
    togglePosition: handleTogglePosition,
    deletePosition: handleDeletePosition,
    goLayout: handleGoLayout
  } = useDictPositionActions({
    refreshList: fetchList,
    refreshDictOptions: loadDictOptions,
    refreshNav: () => navPanelRef.value?.refresh()
  })

  onMounted(() => {
    loadDictOptions()
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .dictionary-page {
    height: 100%;
    display: flex;
    gap: 16px;
  }

  // 右侧主区沿用列表页骨架（筛选卡 + 表格卡 + 分页），仅根容器改为横向承载左侧位置树
  .dict-main {
    @include listPageLayout;

    flex: 1;
    min-width: 0;
  }

  // 工具栏为本页差异部分，mixin 不含
  .table-header {
    flex-shrink: 0;
    margin-bottom: 16px;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 12px;
  }
</style>
