<!-- 字典项管理抽屉：从字典列表「管理选项」滑出，承载概览摘要 + 字典项维护 -->
<template>
  <ElDrawer
    :model-value="open"
    :title="`${dict?.dictName || '字典'} · 选项管理`"
    size="60%"
    :destroy-on-close="true"
    @update:model-value="emit('update:open', $event)"
    @open="fetchItemList"
  >
    <div v-if="dict" class="drawer-body">
      <!-- 概览摘要：字段类型预览 + 位置绑定 + 枚举映射入口 -->
      <DictOverviewPanel
        ref="overviewRef"
        :dict-code="dict.dictCode"
        :field-type="dict.fieldType"
        :file-formats="dict.fileFormats"
        :searchable="dict.searchable"
        @open-placement="emit('open-placement')"
        @open-mapping="emit('open-mapping')"
      />

      <!-- 字典项维护区 -->
      <div class="item-section">
        <div class="item-toolbar">
          <span class="section-title">字典项</span>
          <div v-if="isSelectField" class="toolbar-btns">
            <ElButton size="small" :icon="Download" :loading="exporting" @click="handleExport"
              >导出 Excel</ElButton
            >
            <ElButton type="primary" size="small" :icon="Plus" @click="handleAddItem"
              >新增字典项</ElButton
            >
          </div>
        </div>
        <!-- 非下拉类型无选项，提示直接做位置配置 -->
        <ElEmpty
          v-if="!isSelectField"
          :image-size="90"
          :description="`「${dict.dictName}」是${FIELD_TYPE_LABEL_MAP[dict.fieldType]}字段，无需配置选项，可直接进行字段位置配置`"
        />
        <DynamicTable
          v-else
          menu="system_config"
          sub-page="sys_dict"
          sub-module="dict_item_list"
          :data="itemList"
          :data-loading="itemLoading"
          :tag-maps="dictTagMaps"
          :action-width="220"
          empty-text="该字典暂无字典项"
        >
          <template #actions="{ row }">
            <ElButton link type="primary" @click="handleEditItem(row as DictItem)">编辑</ElButton>
            <ElButton link type="primary" @click="handleToggleItemStatus(row as DictItem)">
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <AuditLogButton entity-type="dictItem" :entity-id="(row as DictItem).id" />
            <ElButton link type="danger" @click="handleDeleteItem(row as DictItem)">删除</ElButton>
          </template>
        </DynamicTable>
      </div>
    </div>

    <!-- 字典项新增/编辑弹窗 -->
    <DictItemFormDialog
      v-model:open="itemDialogVisible"
      :dict-code="dict?.dictCode || ''"
      :dict-name="dict?.dictName || ''"
      :edit-data="editingItem"
      :parent-item-options="parentItemOptions"
      @success="handleItemChanged"
    />
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, computed } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { onMounted } from 'vue'
  import { Plus, Download } from '@element-plus/icons-vue'
  import {
    getDictItemList,
    updateDictItemStatus,
    deleteDictItem,
    FIELD_TYPE_LABEL_MAP,
    type DictDefinition,
    type DictItem
  } from '@/api/dictionary'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DictItemFormDialog from './DictItemFormDialog.vue'
  import DictOverviewPanel from './DictOverviewPanel.vue'
  import { useDictItemExport } from '../exportConfig'

  // 概览面板引用：位置/映射弹窗（叠在抽屉之上）关闭后由父级触发刷新，避免摘要停留在旧值
  const overviewRef = ref<InstanceType<typeof DictOverviewPanel> | null>(null)

  const props = defineProps<{
    /** 抽屉开关（v-model:open） */
    open: boolean
    /** 当前管理的字典定义 */
    dict: DictDefinition | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    /** 字典项增删改后通知父级刷新列表（更新项数） */
    'item-changed': []
    /** 打开字段位置配置 */
    'open-placement': []
    /** 打开枚举映射配置 */
    'open-mapping': []
  }>()

  // 字典项列表 tag 列配色：状态启用/停用（注入 DynamicTable）
  const dictTagMaps = {
    status: {
      '1': { tagType: 'success' as const, label: '启用' },
      '0': { tagType: 'info' as const, label: '停用' }
    }
  }

  const itemLoading = ref(false)
  const itemList = ref<DictItem[]>([])
  const itemDialogVisible = ref(false)
  const editingItem = ref<DictItem | null>(null)

  // 仅「下拉」类型字段维护字典项作为选项
  const isSelectField = computed(() => props.dict?.fieldType === 'select')

  // 导出：配置驱动主体列（跟随「系统配置/字典项信息」编排），数据源为当前抽屉已加载的字典项
  const { exporting, handleExport, loadExportColumns } = useDictItemExport(
    async () => itemList.value,
    () => `${props.dict?.dictName || '字典项'}-字典项`
  )

  onMounted(loadExportColumns)

  // 字典项弹窗的上级可选项（同字典启用项，编辑时排除自身）
  const parentItemOptions = computed(() =>
    itemList.value
      .filter((it) => it.status === 1 && it.id !== editingItem.value?.id)
      .map((it) => ({ id: it.id, itemName: it.itemName }))
  )

  /** 加载当前字典的字典项（仅下拉类型有字典项） */
  async function fetchItemList() {
    if (!props.dict || !isSelectField.value) {
      itemList.value = []
      return
    }
    itemLoading.value = true
    try {
      const { data } = await getDictItemList(props.dict.dictCode)
      itemList.value = data?.list || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取字典项失败')
    } finally {
      itemLoading.value = false
    }
  }

  function handleAddItem() {
    editingItem.value = null
    itemDialogVisible.value = true
  }

  function handleEditItem(row: DictItem) {
    editingItem.value = row
    itemDialogVisible.value = true
  }

  /** 字典项新增/编辑成功：刷新本地列表并通知父级更新项数 */
  function handleItemChanged() {
    fetchItemList()
    emit('item-changed')
  }

  async function handleToggleItemStatus(row: DictItem) {
    const next = row.status === 1 ? 0 : 1
    try {
      await updateDictItemStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      handleItemChanged()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  async function handleDeleteItem(row: DictItem) {
    try {
      await ElMessageBox.confirm(`确定删除字典项"${row.itemName}"吗？`, '提示', { type: 'warning' })
      await deleteDictItem(row.id)
      ElMessage.success('删除成功')
      handleItemChanged()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  /** 刷新概览摘要：供父级在位置/映射配置变更后调用（弹窗叠在抽屉之上，关闭后回到抽屉需同步最新绑定数） */
  function refreshOverview() {
    overviewRef.value?.refresh()
  }

  defineExpose({ refreshOverview })
</script>

<style lang="scss" scoped>
  .drawer-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;

    .item-section {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;

      .item-toolbar {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;

        .section-title {
          font-size: 14px;
          font-weight: 600;
        }

        .toolbar-btns {
          display: flex;
          gap: 8px;
        }
      }
    }
  }
</style>