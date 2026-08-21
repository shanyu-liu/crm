<!-- 数据字典管理：统一列表页范式（筛选 + 全宽字典表格 + 分页），字典项通过「管理选项」抽屉维护 -->
<template>
  <div class="dictionary-page">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="字典名称">
          <ElInput v-model="filterForm.dictName" placeholder="输入字典名称" clearable />
        </ElFormItem>
        <ElFormItem label="字典编码">
          <ElInput v-model="filterForm.dictCode" placeholder="输入字典编码" clearable />
        </ElFormItem>
        <ElFormItem label="所属位置">
          <ElCascader
            v-model="filterForm.path"
            :options="cascaderOptions"
            :props="cascaderProps"
            placeholder="选择所属位置"
            filterable
            clearable
          />
        </ElFormItem>
        <ElFormItem label="字段类型">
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
            <ElOption label="必填" :value="1" />
            <ElOption label="非必填" :value="0" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="filterForm.status" placeholder="全部" clearable>
            <ElOption label="启用" :value="1" />
            <ElOption label="停用" :value="0" />
          </ElSelect>
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton :icon="Grid" @click="goFieldLayout">页面字段编排</ElButton>
        <ElButton :icon="Connection" @click="openGlobalMapping">枚举映射配置</ElButton>
        <ElButton type="primary" :icon="Plus" @click="handleAddCategory">新增字典</ElButton>
        <ColumnSettings v-model="checkList" @reset="resetColumns" />
      </div>

      <div class="table-container">
        <ElTable :data="tableData" v-loading="loading" height="100%" empty-text="暂无字典数据">
          <ElTableColumn v-if="isVisible('dictName')" prop="dictName" label="字典名称" min-width="140" align="center" show-overflow-tooltip />
          <ElTableColumn v-if="isVisible('dictCode')" prop="dictCode" label="字典编码" min-width="160" align="center" show-overflow-tooltip />
          <ElTableColumn v-if="isVisible('location')" label="所属位置" min-width="240" align="center">
            <template #default="{ row }">
              <div class="location-tags">
                <ElTag
                  v-for="loc in (row as DictDefinition).placementLocations || []"
                  :key="loc"
                  size="small"
                  type="info"
                  disable-transitions
                  >{{ loc }}</ElTag
                >
                <span v-if="!(row as DictDefinition).placementLocations?.length">-</span>
              </div>
            </template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('fieldType')" label="字段类型" width="110" align="center">
            <template #default="{ row }">
              <ElTag size="small" type="warning" disable-transitions>
                {{ FIELD_TYPE_LABEL_MAP[(row as DictDefinition).fieldType] }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('status')" label="状态" width="90" align="center">
            <template #default="{ row }">
              <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
                {{ row.status === 1 ? '启用' : '停用' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('itemCount')" label="选项数" width="90" align="center">
            <template #default="{ row }">
              {{ row.fieldType === 'select' ? row.itemCount || 0 : '-' }}
            </template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('creatorName')" prop="creatorName" label="创建人" width="110" align="center" show-overflow-tooltip>
            <template #default="{ row }">{{ row.creatorName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('createTime')" prop="createTime" label="创建时间" width="170" align="center">
            <template #default="{ row }">{{ row.createTime || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn v-if="isVisible('updateTime')" prop="updateTime" label="更新时间" width="170" align="center">
            <template #default="{ row }">{{ row.updateTime || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="420" fixed="right">
            <template #default="{ row }">
              <div class="op-actions">
                <ElButton
                  v-if="row.fieldType === 'select'"
                  link
                  type="primary"
                  @click="openItemDrawer(row as DictDefinition)"
                  >管理选项</ElButton
                >
                <ElButton link type="primary" @click="handleEditCategory(row as DictDefinition)"
                  >编辑</ElButton
                >
                <ElButton link type="primary" @click="handleToggleCategoryStatus(row as DictDefinition)">
                  {{ row.status === 1 ? '停用' : '启用' }}
                </ElButton>
                <ElButton link type="primary" @click="openPlacement(row as DictDefinition)"
                  >字段位置配置</ElButton
                >
                <AuditLogButton
                  entity-type="dictDefinition"
                  :entity-id="(row as DictDefinition).id"
                />
                <ElButton link type="danger" @click="handleDeleteCategory(row as DictDefinition)"
                  >删除</ElButton
                >
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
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

    <!-- 字典新增/编辑弹窗 -->
    <CategoryFormDialog
      v-model:open="categoryDialogVisible"
      :edit-data="editingCategory"
      @success="fetchList"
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
      :dict-code="mappingScoped ? currentDict?.dictCode : undefined"
      :dict-name="mappingScoped ? currentDict?.dictName : undefined"
    />
    <!-- 字段位置配置弹窗 -->
    <FieldPlacementDialog
      v-model:open="placementVisible"
      :dict-code="currentDict?.dictCode || ''"
      :dict-name="currentDict?.dictName || ''"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch, onMounted } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox, type CascaderOption } from 'element-plus'
  import { Plus, Connection, Grid } from '@element-plus/icons-vue'
  import {
    getDictDefinitionList,
    updateDictDefinitionStatus,
    deleteDictDefinition,
    getPlacementCatalog,
    getDictDefinitionOptions,
    FIELD_TYPE_LABEL_MAP,
    FIELD_TYPE_OPTIONS,
    type DictDefinition,
    type DictFieldType,
    type DictOption,
    type PlacementNode
  } from '@/api/dictionary'
  import FilterBar from '@/components/FilterBar/index.vue'
  import CategoryFormDialog from './components/CategoryFormDialog.vue'
  import DictItemDrawer from './components/DictItemDrawer.vue'
  import MappingListDialog from './components/MappingListDialog.vue'
  import FieldPlacementDialog from './components/FieldPlacementDialog.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useColumnSettings } from '@/composables/useColumnSettings'

  defineOptions({ name: 'SystemConfigDictionary' })

  const router = useRouter()

  // 列显示配置：该页为原生 ElTable（非 DynamicTable 体系，无 columns-loaded），列固定，走静态数组
  const { checkList, isVisible, reset: resetColumns } = useColumnSettings('dict-definition-list', [
    { prop: 'dictName', label: '字典名称', defaultVisible: true },
    { prop: 'dictCode', label: '字典编码', defaultVisible: true },
    { prop: 'location', label: '所属位置', defaultVisible: true },
    { prop: 'fieldType', label: '字段类型', defaultVisible: true },
    { prop: 'status', label: '状态', defaultVisible: true },
    { prop: 'itemCount', label: '选项数', defaultVisible: true },
    { prop: 'creatorName', label: '创建人', defaultVisible: false },
    { prop: 'createTime', label: '创建时间', defaultVisible: true },
    { prop: 'updateTime', label: '更新时间', defaultVisible: false }
  ])

  // 列表数据与分页
  const loading = ref(false)
  const tableData = ref<DictDefinition[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  // 筛选：名称 / 所属位置路径 / 字段类型 / 状态
  const filterForm = reactive({
    dictName: '',
    dictCode: '',
    path: [] as string[],
    fieldType: '' as DictFieldType | '',
    required: '' as number | '',
    status: '' as number | ''
  })

  // 所属位置级联目录（与字段位置配置复用同一套）
  const catalog = ref<PlacementNode[]>([])
  const cascaderProps = { value: 'value', label: 'label', children: 'children', checkStrictly: true } as const
  const cascaderOptions = computed(() => catalog.value as unknown as CascaderOption[])
  // 字典下拉选项（供枚举映射的上级/下级字典选择）
  const dictOptions = ref<DictOption[]>([])

  // 弹窗/抽屉状态
  const categoryDialogVisible = ref(false)
  const editingCategory = ref<DictDefinition | null>(null)
  const itemDrawerVisible = ref(false)
  // 当前操作的字典（抽屉/位置/映射弹窗共用上下文）
  const currentDict = ref<DictDefinition | null>(null)
  const mappingVisible = ref(false)
  // 映射弹窗是否限定当前字典（行内入口=true，顶部全局入口=false）
  const mappingScoped = ref(false)
  const placementVisible = ref(false)
  // 字典项抽屉引用：位置/映射弹窗关闭后调其 refreshOverview 同步概览摘要
  const itemDrawerRef = ref<{ refreshOverview: () => void } | null>(null)

  // 位置/映射弹窗关闭时，若字典项抽屉仍打开，刷新其概览摘要（弹窗叠在抽屉之上，绑定数可能已变）
  watch([placementVisible, mappingVisible], ([placement, mapping], [prevPlacement, prevMapping]) => {
    const justClosed = (prevPlacement && !placement) || (prevMapping && !mapping)
    if (justClosed && itemDrawerVisible.value) itemDrawerRef.value?.refreshOverview()
  })


  /** 加载字典分类列表（分页 + 筛选） */
  async function fetchList() {
    loading.value = true
    try {
      const [menu, subPage, subModule] = filterForm.path
      const { data } = await getDictDefinitionList({
        dictName: filterForm.dictName || undefined,
        dictCode: filterForm.dictCode || undefined,
        menu: menu || undefined,
        subPage: subPage || undefined,
        subModule: subModule || undefined,
        fieldType: filterForm.fieldType || undefined,
        required: filterForm.required === '' ? undefined : filterForm.required,
        status: filterForm.status === '' ? undefined : filterForm.status,
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取字典分类失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }

  function handleReset() {
    Object.assign(filterForm, {
      dictName: '',
      dictCode: '',
      path: [],
      fieldType: '',
      required: '',
      status: ''
    })
    handleSearch()
  }

  /** 加载所属位置目录（供筛选级联） */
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

  /** 跳转到独立的页面字段编排页 */
  function goFieldLayout() {
    router.push({ name: 'DictFieldLayout' })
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

  /** 打开字典项管理抽屉 */
  function openItemDrawer(row: DictDefinition) {
    currentDict.value = row
    itemDrawerVisible.value = true
  }

  // ==================== 字典分类操作 ====================
  function handleAddCategory() {
    editingCategory.value = null
    categoryDialogVisible.value = true
  }

  function handleEditCategory(row: DictDefinition) {
    editingCategory.value = row
    categoryDialogVisible.value = true
  }

  async function handleToggleCategoryStatus(row: DictDefinition) {
    const next = row.status === 1 ? 0 : 1
    try {
      await updateDictDefinitionStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  async function handleDeleteCategory(row: DictDefinition) {
    try {
      await ElMessageBox.confirm(
        `确定删除字典分类"${row.dictName}"吗？其下字典项将一并删除`,
        '提示',
        { type: 'warning' }
      )
      await deleteDictDefinition(row.id)
      ElMessage.success('删除成功')
      fetchList()
      loadDictOptions()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  /** 打开字段位置配置弹窗（设置当前字典上下文供弹窗读取） */
  function openPlacement(row: DictDefinition) {
    currentDict.value = row
    placementVisible.value = true
  }

  onMounted(() => {
    loadCatalog()
    loadDictOptions()
    fetchList()
  })
</script>

<style lang="scss" scoped>
  .dictionary-page {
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
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        flex-shrink: 0;
        margin-bottom: 16px;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 12px;
      }

      .table-container {
        flex: 1;
        overflow: hidden;

        // 所属位置多标签：可能多处绑定，换行排布
        .location-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
        }
      }

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
