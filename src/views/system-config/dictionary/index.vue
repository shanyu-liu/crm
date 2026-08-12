<!-- 数据字典管理：左侧字典分类列表 + 右侧字典项维护，顶部提供枚举映射配置入口 -->
<template>
  <div class="dictionary-page">
    <!-- 左侧：字典分类 -->
    <CategoryListPanel
      v-model:filter-dict-name="categoryFilter.dictName"
      v-model:filter-path="categoryFilter.path"
      :list="categoryList"
      :loading="categoryLoading"
      :active-id="activeCategory?.id ?? null"
      :catalog="catalog"
      @add="handleAddCategory"
      @select="handleSelectCategory"
      @edit="handleEditCategory"
      @toggle-status="handleToggleCategoryStatus"
      @history="openHistory"
      @delete="handleDeleteCategory"
      @name-input="handleFilterInput"
      @module-change="fetchCategoryList"
    />

    <!-- 右侧：字典项维护 -->
    <ElCard shadow="never" class="item-card">
      <div class="card-title">
        <div class="item-title-left">
          <span>字典项维护</span>
          <span v-if="activeCategory" class="active-dict-name"
            >（{{ activeCategory.dictName }}）</span
          >
        </div>
        <div class="item-title-right">
          <ElButton :icon="Grid" @click="goFieldLayout">页面字段编排</ElButton>
          <ElButton :icon="Connection" @click="openGlobalMapping">枚举映射配置</ElButton>
          <ElButton
            :icon="Download"
            :loading="exporting"
            :disabled="!activeCategory || !isSelectField"
            @click="handleExport"
            >导出 Excel</ElButton
          >
        </div>
      </div>
      <!-- 当前字典概览：字段类型预览 + 已绑定位置 + 参与的枚举映射 -->
      <DictOverviewPanel
        v-if="activeCategory"
        ref="overviewRef"
        :dict-code="activeCategory.dictCode"
        :field-type="activeCategory.fieldType"
        :file-formats="activeCategory.fileFormats"
        :searchable="activeCategory.searchable"
        @open-placement="placementVisible = true"
        @open-mapping="openScopedMapping"
      />
      <!-- 表格工具栏：新增字典项按钮独立置于表格右上角 -->
      <div v-if="activeCategory && isSelectField" class="item-table-toolbar">
        <ElButton type="primary" :icon="Plus" @click="handleAddItem">新增字典项</ElButton>
      </div>
      <div class="item-table-container">
        <!-- 非下拉类型字段无选项，提示直接做位置配置 -->
        <ElEmpty
          v-if="activeCategory && !isSelectField"
          class="item-empty"
          :image-size="90"
          :description="`「${activeCategory.dictName}」是${FIELD_TYPE_LABEL_MAP[activeCategory.fieldType]}字段，无需配置选项，可直接进行字段位置配置`"
        />
        <DynamicTable
          v-else
          menu="system_config"
          sub-page="sys_dict"
          sub-module="dict_item_list"
          :data="itemList"
          :data-loading="itemLoading"
          :tag-maps="dictTagMaps"
          :action-width="250"
          height="100%"
          empty-text="请选择左侧字典分类，或该字典暂无字典项"
        >
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleEditItem(row as DictItem)">编辑</ElButton>
            <ElButton link type="primary" @click="handleToggleItemStatus(row as DictItem)">
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <ElButton link type="primary" @click="openItemHistory(row as DictItem)"
              >操作日志</ElButton
            >
            <ElButton link type="danger" @click="handleDeleteItem(row as DictItem)">删除</ElButton>
          </template>
        </DynamicTable>
      </div>
    </ElCard>

    <!-- 弹窗 -->
    <CategoryFormDialog
      v-model:open="categoryDialogVisible"
      :edit-data="editingCategory"
      @success="fetchCategoryList"
    />
    <DictItemFormDialog
      v-model:open="itemDialogVisible"
      :dict-code="activeCategory?.dictCode || ''"
      :dict-name="activeCategory?.dictName || ''"
      :edit-data="editingItem"
      :parent-item-options="parentItemOptions"
      @success="fetchItemList"
    />
    <MappingListDialog
      v-model:open="mappingVisible"
      :dict-options="dictOptions"
      :dict-code="mappingScoped ? activeCategory?.dictCode : undefined"
      :dict-name="mappingScoped ? activeCategory?.dictName : undefined"
    />
    <FieldPlacementDialog
      v-model:open="placementVisible"
      :dict-code="activeCategory?.dictCode || ''"
      :dict-name="activeCategory?.dictName || ''"
    />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      :entity-type="historyType"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Connection, Download, Grid } from '@element-plus/icons-vue'
  import { useDictItemExport } from './exportConfig'
  import {
    getDictDefinitionList,
    updateDictDefinitionStatus,
    deleteDictDefinition,
    getDictItemList,
    updateDictItemStatus,
    deleteDictItem,
    getPlacementCatalog,
    getDictDefinitionOptions,
    FIELD_TYPE_LABEL_MAP,
    type DictDefinition,
    type DictItem,
    type DictOption,
    type PlacementNode
  } from '@/api/dictionary'
  import CategoryListPanel from './components/CategoryListPanel.vue'
  import CategoryFormDialog from './components/CategoryFormDialog.vue'
  import DictItemFormDialog from './components/DictItemFormDialog.vue'
  import MappingListDialog from './components/MappingListDialog.vue'
  import FieldPlacementDialog from './components/FieldPlacementDialog.vue'
  import DictOverviewPanel from './components/DictOverviewPanel.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'SystemConfigDictionary' })

  // 字典项列表 tag 列配色：状态启用/停用（沿用页面既有绿色/灰色规则，注入 DynamicTable）
  const dictTagMaps = {
    status: {
      '1': { tagType: 'success' as const, label: '启用' },
      '0': { tagType: 'info' as const, label: '停用' }
    }
  }

  // 操作日志抽屉（针对字典分类）
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  // 分类与字典项共用一个日志抽屉，靠 historyType 区分实体类型
  const historyType = ref<'dictDefinition' | 'dictItem'>('dictDefinition')
  function openHistory(row: DictDefinition) {
    historyType.value = 'dictDefinition'
    historyId.value = row.id
    historyVisible.value = true
  }
  /** 打开字典项的操作日志 */
  function openItemHistory(row: DictItem) {
    historyType.value = 'dictItem'
    historyId.value = row.id
    historyVisible.value = true
  }

  // 分类列表
  const categoryLoading = ref(false)
  const categoryList = ref<DictDefinition[]>([])
  const activeCategory = ref<DictDefinition | null>(null)
  // 所属位置筛选路径（可选到菜单/子页面/子模块任意层级）
  const categoryFilter = reactive({ dictName: '', path: [] as string[] })
  const catalog = ref<PlacementNode[]>([])

  // 字典项列表
  const itemLoading = ref(false)
  const itemList = ref<DictItem[]>([])

  // 弹窗状态
  const categoryDialogVisible = ref(false)
  const editingCategory = ref<DictDefinition | null>(null)
  const itemDialogVisible = ref(false)
  const editingItem = ref<DictItem | null>(null)
  const mappingVisible = ref(false)
  // 映射弹窗是否限定为当前字典（概览面板入口=true，顶部全局入口=false）
  const mappingScoped = ref(false)
  const placementVisible = ref(false)
  const dictOptions = ref<DictOption[]>([])
  const overviewRef = ref<InstanceType<typeof DictOverviewPanel> | null>(null)

  const router = useRouter()

  /** 跳转到独立的页面字段编排页 */
  function goFieldLayout() {
    router.push({ name: 'DictFieldLayout' })
  }

  /** 从概览面板打开当前字典的映射（限定当前字典） */
  function openScopedMapping() {
    mappingScoped.value = true
    mappingVisible.value = true
  }

  /** 从顶部按钮打开全局映射配置 */
  function openGlobalMapping() {
    mappingScoped.value = false
    mappingVisible.value = true
  }

  /** 刷新概览面板（位置/映射配置变更后调用） */
  function refreshOverview() {
    overviewRef.value?.refresh()
  }

  // 位置/映射弹窗关闭后刷新概览摘要，保持数据同步
  watch(
    [placementVisible, mappingVisible],
    ([placement, mapping], [prevPlacement, prevMapping]) => {
      if ((prevPlacement && !placement) || (prevMapping && !mapping)) refreshOverview()
    }
  )

  // 字典项弹窗的上级字典项可选项（同字典下的启用项，编辑时排除自身）
  const parentItemOptions = computed(() =>
    itemList.value
      .filter((it) => it.status === 1 && it.id !== editingItem.value?.id)
      .map((it) => ({ id: it.id, itemName: it.itemName }))
  )

  // 仅「下拉」类型字段维护字典项作为选项，其他类型不显示字典项维护
  const isSelectField = computed(() => activeCategory.value?.fieldType === 'select')

  /** 加载所属位置目录（供筛选级联，与字段位置配置复用同一套） */
  async function loadCatalog() {
    try {
      const { data } = await getPlacementCatalog()
      catalog.value = data || []
    } catch {
      catalog.value = []
    }
  }

  /** 加载字典分类下拉（供映射配置） */
  async function loadDictOptions() {
    try {
      const { data } = await getDictDefinitionOptions()
      dictOptions.value = data || []
    } catch {
      dictOptions.value = []
    }
  }

  /** 加载字典分类列表 */
  async function fetchCategoryList() {
    categoryLoading.value = true
    try {
      const [menu, subPage, subModule] = categoryFilter.path
      const { data } = await getDictDefinitionList({
        dictName: categoryFilter.dictName || undefined,
        menu: menu || undefined,
        subPage: subPage || undefined,
        subModule: subModule || undefined,
        page: 1,
        pageSize: 100
      })
      categoryList.value = data?.list || []
      // 保持选中项，若已不存在则默认选第一个
      const stillExists =
        activeCategory.value && categoryList.value.find((c) => c.id === activeCategory.value!.id)
      if (stillExists) {
        activeCategory.value = stillExists
      } else if (categoryList.value.length) {
        handleSelectCategory(categoryList.value[0])
      } else {
        activeCategory.value = null
        itemList.value = []
      }
    } catch (error: any) {
      ElMessage.error(error.message || '获取字典分类失败')
    } finally {
      categoryLoading.value = false
    }
  }

  /** 加载当前分类的字典项（仅下拉类型有字典项） */
  async function fetchItemList() {
    if (!activeCategory.value || !isSelectField.value) {
      itemList.value = []
      return
    }
    itemLoading.value = true
    try {
      const { data } = await getDictItemList(activeCategory.value.dictCode)
      itemList.value = data?.list || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取字典项失败')
    } finally {
      itemLoading.value = false
    }
  }

  // 导出：配置驱动主体列(跟随「系统配置/字典项信息」编排),当前分类字典项已全量在 itemList
  const { exporting, handleExport, loadExportColumns } = useDictItemExport(
    async () => itemList.value,
    () => `${activeCategory.value?.dictName || '字典项'}-字典项`
  )

  // 名称筛选防抖，避免每次按键都发请求
  const handleFilterInput = useDebounceFn(fetchCategoryList, 300)

  function handleSelectCategory(c: DictDefinition) {
    activeCategory.value = c
    fetchItemList()
  }

  // ==================== 分类操作 ====================
  function handleAddCategory() {
    editingCategory.value = null
    categoryDialogVisible.value = true
  }

  function handleEditCategory(c: DictDefinition) {
    editingCategory.value = c
    categoryDialogVisible.value = true
  }

  async function handleToggleCategoryStatus(c: DictDefinition) {
    const next = c.status === 1 ? 0 : 1
    try {
      await updateDictDefinitionStatus(c.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchCategoryList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  async function handleDeleteCategory(c: DictDefinition) {
    try {
      await ElMessageBox.confirm(
        `确定删除字典分类"${c.dictName}"吗？其下字典项将一并删除`,
        '提示',
        { type: 'warning' }
      )
      await deleteDictDefinition(c.id)
      ElMessage.success('删除成功')
      if (activeCategory.value?.id === c.id) activeCategory.value = null
      fetchCategoryList()
      loadDictOptions()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  // ==================== 字典项操作 ====================
  function handleAddItem() {
    editingItem.value = null
    itemDialogVisible.value = true
  }

  function handleEditItem(row: DictItem) {
    editingItem.value = row
    itemDialogVisible.value = true
  }

  async function handleToggleItemStatus(row: DictItem) {
    const next = row.status === 1 ? 0 : 1
    try {
      await updateDictItemStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchItemList()
      fetchCategoryList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  async function handleDeleteItem(row: DictItem) {
    try {
      await ElMessageBox.confirm(`确定删除字典项"${row.itemName}"吗？`, '提示', { type: 'warning' })
      await deleteDictItem(row.id)
      ElMessage.success('删除成功')
      fetchItemList()
      fetchCategoryList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  onMounted(() => {
    loadCatalog()
    loadDictOptions()
    fetchCategoryList()
    loadExportColumns()
  })
</script>

<style lang="scss" scoped>
  .dictionary-page {
    height: 100%;
    display: flex;
    gap: 16px;

    .card-title {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
      font-size: 15px;
      font-weight: 600;
    }

    // 右侧字典项卡片
    .item-card {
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

      .item-title-left {
        display: flex;
        align-items: center;

        .active-dict-name {
          font-size: 13px;
          font-weight: 400;
          color: var(--el-text-color-secondary);
        }
      }

      .item-title-right {
        display: flex;
        gap: 8px;
      }

      // 表格上方工具栏：右对齐放置新增字典项按钮
      .item-table-toolbar {
        flex-shrink: 0;
        display: flex;
        justify-content: flex-end;
        margin-bottom: 12px;
      }

      .item-table-container {
        flex: 1;
        overflow: hidden;

        // 非下拉类型字段的空状态提示，垂直居中占满容器
        .item-empty {
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
      }
    }
  }
</style>
