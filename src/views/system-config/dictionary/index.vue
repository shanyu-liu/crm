<!-- 数据字典管理：左侧字典分类列表 + 右侧字典项维护，顶部提供枚举映射配置入口 -->
<template>
  <div class="dictionary-page">
    <!-- 左侧：字典分类 -->
    <ElCard shadow="never" class="category-card">
      <div class="card-title">
        <span>字典分类</span>
        <ElButton type="primary" size="small" :icon="Plus" @click="handleAddCategory"
          >新增分类</ElButton
        >
      </div>
      <ElForm :inline="false" class="category-filter">
        <ElInput
          v-model="categoryFilter.dictName"
          placeholder="按字典名称筛选"
          clearable
          :prefix-icon="Search"
          @input="handleFilterInput"
        />
        <ElSelect
          v-model="categoryFilter.module"
          placeholder="按所属模块筛选"
          clearable
          @change="fetchCategoryList"
        >
          <ElOption v-for="m in moduleOptions" :key="m.value" :label="m.label" :value="m.value" />
        </ElSelect>
      </ElForm>
      <div class="category-list" v-loading="categoryLoading">
        <div
          v-for="c in categoryList"
          :key="c.id"
          class="category-item"
          :class="{ active: activeCategory?.id === c.id }"
          @click="handleSelectCategory(c)"
        >
          <div class="category-item-main">
            <span class="category-name">{{ c.dictName }}</span>
            <ElTag v-if="c.isSystem === 1" size="small" type="info" disable-transitions>内置</ElTag>
            <ElTag :type="c.status === 1 ? 'success' : 'danger'" size="small" disable-transitions>
              {{ c.status === 1 ? '启用' : '停用' }}
            </ElTag>
          </div>
          <div class="category-item-sub">
            <span class="category-code">{{ c.dictCode }}</span>
            <span class="category-module">{{ c.module || '-' }} · {{ c.itemCount || 0 }}项</span>
          </div>
          <div class="category-actions">
            <ElButton link type="primary" size="small" @click.stop="handleEditCategory(c)"
              >编辑</ElButton
            >
            <ElButton link type="primary" size="small" @click.stop="handleToggleCategoryStatus(c)">
              {{ c.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <ElButton link type="primary" size="small" @click.stop="openHistory(c)"
              >操作日志</ElButton
            >
            <ElButton
              link
              type="danger"
              size="small"
              :disabled="c.isSystem === 1"
              @click.stop="handleDeleteCategory(c)"
            >
              删除
            </ElButton>
          </div>
        </div>
        <ElEmpty
          v-if="!categoryLoading && !categoryList.length"
          description="暂无字典数据"
          :image-size="80"
        />
      </div>
    </ElCard>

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
          <ElButton :icon="Connection" @click="mappingVisible = true">枚举映射配置</ElButton>
          <ElButton type="primary" :icon="Plus" :disabled="!activeCategory" @click="handleAddItem"
            >新增字典项</ElButton
          >
        </div>
      </div>
      <div class="item-table-container">
        <ElTable
          v-loading="itemLoading"
          :data="itemList"
          border
          stripe
          height="100%"
          empty-text="请选择左侧字典分类，或该字典暂无字典项"
        >
          <ElTableColumn prop="orderNum" label="排序号" width="80" align="center" />
          <ElTableColumn prop="itemCode" label="字典项编码" min-width="140" show-overflow-tooltip />
          <ElTableColumn prop="itemName" label="字典项名称" min-width="140" show-overflow-tooltip />
          <ElTableColumn prop="parentItemName" label="上级字典项" min-width="130">
            <template #default="{ row }">{{ row.parentItemName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="status" label="状态" width="90" align="center">
            <template #default="{ row }">
              <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
                {{ row.status === 1 ? '启用' : '停用' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="200" align="center" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" @click="handleEditItem(row as DictItem)">编辑</ElButton>
              <ElButton link type="primary" @click="handleToggleItemStatus(row as DictItem)">
                {{ row.status === 1 ? '停用' : '启用' }}
              </ElButton>
              <ElButton link type="danger" @click="handleDeleteItem(row as DictItem)"
                >删除</ElButton
              >
            </template>
          </ElTableColumn>
        </ElTable>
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
    <MappingListDialog v-model:open="mappingVisible" :dict-options="dictOptions" />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="dictDefinition"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search, Connection } from '@element-plus/icons-vue'
  import {
    getDictDefinitionList,
    updateDictDefinitionStatus,
    deleteDictDefinition,
    getDictItemList,
    updateDictItemStatus,
    deleteDictItem,
    getDictModuleOptions,
    getDictDefinitionOptions,
    type DictDefinition,
    type DictItem,
    type DictOption
  } from '@/api/dictionary'
  import CategoryFormDialog from './components/CategoryFormDialog.vue'
  import DictItemFormDialog from './components/DictItemFormDialog.vue'
  import MappingListDialog from './components/MappingListDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  defineOptions({ name: 'SystemConfigDictionary' })

  // 操作日志抽屉（针对字典分类）
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: DictDefinition) {
    historyId.value = row.id
    historyVisible.value = true
  }

  // 分类列表
  const categoryLoading = ref(false)
  const categoryList = ref<DictDefinition[]>([])
  const activeCategory = ref<DictDefinition | null>(null)
  const categoryFilter = reactive({ dictName: '', module: '' })
  const moduleOptions = ref<{ label: string; value: string }[]>([])

  // 字典项列表
  const itemLoading = ref(false)
  const itemList = ref<DictItem[]>([])

  // 弹窗状态
  const categoryDialogVisible = ref(false)
  const editingCategory = ref<DictDefinition | null>(null)
  const itemDialogVisible = ref(false)
  const editingItem = ref<DictItem | null>(null)
  const mappingVisible = ref(false)
  const dictOptions = ref<DictOption[]>([])

  // 字典项弹窗的上级字典项可选项（同字典下的启用项，编辑时排除自身）
  const parentItemOptions = computed(() =>
    itemList.value
      .filter((it) => it.status === 1 && it.id !== editingItem.value?.id)
      .map((it) => ({ id: it.id, itemName: it.itemName }))
  )

  /** 加载所属模块下拉 */
  async function loadModuleOptions() {
    try {
      const { data } = await getDictModuleOptions()
      moduleOptions.value = data || []
    } catch {
      moduleOptions.value = []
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
      const { data } = await getDictDefinitionList({
        dictName: categoryFilter.dictName || undefined,
        module: categoryFilter.module || undefined,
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

  /** 加载当前分类的字典项 */
  async function fetchItemList() {
    if (!activeCategory.value) {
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
    loadModuleOptions()
    loadDictOptions()
    fetchCategoryList()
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

    // 左侧分类卡片：固定宽度
    .category-card {
      width: 360px;
      flex-shrink: 0;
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

      .category-filter {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 12px;
      }

      .category-list {
        flex: 1;
        overflow-y: auto;

        .category-item {
          padding: 10px 12px;
          border-radius: 8px;
          cursor: pointer;
          margin-bottom: 6px;
          border: 1px solid var(--el-border-color-lighter);
          transition: background-color 0.2s;

          &:hover {
            background-color: var(--el-fill-color-light);
          }

          &.active {
            background-color: var(--el-color-primary-light-9);
            border-color: var(--el-color-primary-light-5);
          }

          .category-item-main {
            display: flex;
            align-items: center;
            gap: 6px;

            .category-name {
              font-weight: 500;
              margin-right: auto;
            }
          }

          .category-item-sub {
            display: flex;
            justify-content: space-between;
            margin-top: 4px;
            font-size: 12px;
            color: var(--el-text-color-secondary);
          }

          .category-actions {
            margin-top: 6px;
            display: flex;
            gap: 4px;
          }
        }
      }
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

      .item-table-container {
        flex: 1;
        overflow: hidden;
      }
    }
  }
</style>
