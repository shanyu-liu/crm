<!-- 数据字典管理：左侧位置/字段双维度导航 + 右侧业务字段聚合表（一行一字段，位置明细在统一的位置配置弹窗内） -->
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
          <!-- 映射弹窗内增改删另按 mapping 判断，入口本身仅供浏览，不设权限 -->
          <ElButton :icon="Connection" @click="openGlobalMapping">枚举映射配置</ElButton>
          <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="handleAddCategory"
            >新增字段定义</ElButton
          >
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
              <ElOption label="含非必填位置" :value="0" />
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
            @open-placement="openGroupPlacement"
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

    <!-- 字典新增/编辑抽屉：编辑态提供「管理位置」入口，打开统一的位置配置弹窗 -->
    <CategoryFormDialog
      v-model:open="categoryDialogVisible"
      :edit-data="editingCategory"
      :position-group="editingGroup"
      @success="handleCategorySaved"
      @open-placement="editingCategory && openPlacement(editingCategory)"
    />
    <!-- 字典项管理抽屉：承载概览摘要 + 字典项维护 -->
    <DictItemDrawer
      ref="itemDrawerRef"
      v-model:open="itemDrawerVisible"
      :dict="currentDict"
      @item-changed="fetchList"
      @open-placement="currentDict && openPlacement(currentDict)"
      @open-mapping="openScopedMapping"
    />
    <!-- 枚举映射配置弹窗（全局或限定当前字典） -->
    <MappingListDialog
      v-model:open="mappingVisible"
      :dict-options="dictOptions"
      :dict-code="mappingScoped && currentDict ? dictKeyOf(currentDict) : undefined"
      :dict-name="mappingScoped ? currentDict?.dictName : undefined"
    />
    <!-- 字段位置配置弹窗：三个入口共用，按定义 id 汇总该业务字段的全部位置绑定 -->
    <FieldPlacementDialog
      v-model:open="placementVisible"
      :definition-id="placementTarget?.id ?? null"
      :dict-code="placementTarget?.dictCode || ''"
      :dict-name="placementTarget?.dictName || ''"
      allow-edit-definition
      @changed="handleCategorySaved"
      @edit-definition="handleEditDefinition"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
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
  import { errorText } from '@/utils/errorText'
  import { useDictDialogEntries } from './composables/useDictDialogEntries'
  import { useDictPerm, FIELD_LAYOUT_ROUTE } from './composables/useDictPerm'

  defineOptions({ name: 'SystemConfigDictionary' })

  const router = useRouter()
  // 按钮权限：新增字段定义归 add（行内与弹窗内按钮由各子组件自行判断）
  const { can } = useDictPerm()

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
  // 被编辑字段的聚合行：供编辑抽屉显示「管理位置（N 处）」与撞义提示（新增态为 null）
  const editingGroup = ref<DictFieldGroup | null>(null)
  const itemDrawerVisible = ref(false)
  // 当前操作的字典定义（字典项抽屉/映射弹窗共用上下文，由聚合行的主定义换取）
  const currentDict = ref<DictDefinition | null>(null)
  // 字典项抽屉引用：位置/映射弹窗关闭后调其 refreshOverview 同步概览摘要
  const itemDrawerRef = ref<{ refreshOverview: () => void } | null>(null)
  // 映射/位置弹窗的开关与入口；两者叠在字典项抽屉之上，关闭时刷新抽屉概览
  const {
    mappingVisible,
    mappingScoped,
    placementVisible,
    placementTarget,
    openGlobalMapping,
    openScopedMapping,
    openPlacement,
    openGroupPlacement
  } = useDictDialogEntries(
    () => itemDrawerVisible.value,
    () => itemDrawerRef.value?.refreshOverview()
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
    } catch (error: unknown) {
      if (seq === listReqSeq) ElMessage.error(errorText(error, '获取字段列表失败'))
    } finally {
      // 仅最新请求负责收起加载态，避免过期请求提前关闭
      if (seq === listReqSeq) loading.value = false
    }
  }

  /**
   * 列表刷新后回灌编辑抽屉的聚合行。
   * 位置弹窗里改绑定/删定义会触发 fetchList，不回灌则抽屉里的「管理位置（N 处）」僵在操作前的快照。
   * 正在编辑的定义被删（或该字段整行消失）时直接关抽屉——留着表单会指向一条已删记录。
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
    router.push({ name: FIELD_LAYOUT_ROUTE })
  }

  /**
   * 从左侧位置树的三级节点进编排页，带三级编码直接预选（编排页 applyQueryLocation 消费）。
   * query 键名与位置弹窗的「去编排」保持一致，同一套消费逻辑。
   */
  function goFieldLayoutAt(payload: { menu: string; subPage: string; subModule: string }) {
    router.push({ name: FIELD_LAYOUT_ROUTE, query: { ...payload } })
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
   * 字段定义或位置绑定有增删改（编辑抽屉保存、位置弹窗操作）：列表、左侧导航、可选字典都要刷。
   * 导航不能省——新增定义天然没有编排记录，删定义、改绑定也会改变「未配置位置」的计数，
   * 而该计数与位置树同源（全局口径），不随列表返回；增删定义还会改变映射可选字典。
   */
  function handleCategorySaved() {
    fetchList()
    navPanelRef.value?.refresh()
    loadDictOptions()
  }

  function handleAddCategory() {
    editingCategory.value = null
    editingGroup.value = null
    categoryDialogVisible.value = true
  }

  /** 打开字段先编辑主定义，聚合行一并交给抽屉（位置级属性经抽屉「管理位置」逐处改） */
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

  /**
   * 位置弹窗「编辑定义」：先关弹窗，再在编辑抽屉打开该条定义；同字段聚合行在当前页时一并带上。
   * 抽屉已开着（从「管理位置」进来）时直接换成该定义。
   */
  async function handleEditDefinition(definitionId: number) {
    try {
      const { data } = await getDictDefinitionDetail(definitionId)
      if (!data) throw new Error('未找到该字段的定义记录')
      placementVisible.value = false
      editingCategory.value = data
      editingGroup.value =
        tableData.value.find((g) => g.positions.some((p) => p.definitionId === definitionId)) ??
        null
      categoryDialogVisible.value = true
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '获取字段定义失败'))
    }
  }

  onMounted(() => {
    loadDictOptions()
    fetchList()
  })
</script>

<style lang="scss" scoped src="./dictionary.scss"></style>
