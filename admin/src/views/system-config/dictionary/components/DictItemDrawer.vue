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
        :dict-key="dictKey"
        :field-type="dict.fieldType"
        :file-formats="dict.fileFormats"
        :searchable="dict.searchable"
        :definition-id="dict.id"
        @open-placement="emit('open-placement')"
        @open-mapping="emit('open-mapping')"
      />

      <!-- 字典项维护区 -->
      <div class="item-section">
        <div class="item-toolbar">
          <span class="section-title">字典项</span>
          <div v-if="isSelectField" class="toolbar-btns">
            <ElButton
              v-if="can('export')"
              size="small"
              :icon="Download"
              :loading="exporting"
              @click="handleExport"
              >导出 Excel</ElButton
            >
            <ElButton
              v-if="can('item')"
              type="primary"
              size="small"
              :icon="Plus"
              @click="handleAddItem"
              >新增字典项</ElButton
            >
          </div>
        </div>
        <!-- 共用枚举字典提示：这里改的字典项会同时作用到其他字段 -->
        <ElAlert
          v-if="isSelectField && sharedFields.length"
          class="shared-tip"
          type="warning"
          :closable="false"
          show-icon
          :title="`选项来自共用枚举字典「${dict?.enumName}」，修改会同时影响：${sharedFields.join('、')}`"
        />
        <DynamicTable
          v-if="isSelectField"
          menu="system_config"
          sub-page="sys_dict"
          sub-module="dict_item_list"
          :data="itemList"
          :data-loading="itemLoading"
          :tag-maps="dictTagMaps"
          :action-width="220"
          empty-text="该字典暂无字典项"
          @columns-loaded="onColumnsLoaded"
        >
          <!-- 字典项编辑、启停、删除归 item；无任何行内按钮权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('item')"
              link
              type="primary"
              @click="handleEditItem(row as DictItem)"
              >编辑</ElButton
            >
            <!-- 系统预置项不可停用、删除（服务端同样拦截），按钮直接不显示，免得点了才被拒；
                 已停用的预置项（历史数据）仍显示「启用」，服务端允许启用，否则无法恢复 -->
            <ElButton
              v-if="can('item') && ((row as DictItem).preset !== 1 || row.status !== 1)"
              link
              type="primary"
              @click="handleToggleItemStatus(row as DictItem)"
            >
              {{ row.status === 1 ? '停用' : '启用' }}
            </ElButton>
            <ElButton
              v-if="can('item') && (row as DictItem).preset !== 1"
              link
              type="danger"
              @click="handleDeleteItem(row as DictItem)"
              >删除</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="dictItem"
              :entity-id="(row as DictItem).id"
            />
          </template>
        </DynamicTable>
      </div>
    </div>

    <!-- 字典项新增/编辑弹窗 -->
    <DictItemFormDialog
      v-model:open="itemDialogVisible"
      :dict-code="dictKey"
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
  import { Plus, Download } from '@element-plus/icons-vue'
  import {
    getDictItemList,
    updateDictItemStatus,
    deleteDictItem,
    OPTION_BASED_TYPES,
    type DictDefinition,
    type DictItem,
    type PlacementFieldItem
  } from '@/api/dictionary'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { clearDataSourceCache, dictKeyOf } from '@/components/DynamicForm/dataSources'
  import { syncDictLabels } from '@/composables/dictLabelSync'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DictItemFormDialog from './DictItemFormDialog.vue'
  import DictOverviewPanel from './DictOverviewPanel.vue'
  import { useDictItemExport } from '../exportConfig'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { errorText } from '@/utils/errorText'
  import { useDictPerm } from '../composables/useDictPerm'

  // 按钮权限：导出归 export，字典项增改启停删归 item（按所在页取前缀）
  const { can } = useDictPerm()
  const hasAnyRowAction = computed(() => ['item', 'audit-log'].some((a) => can(a)))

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

  // 字典项状态名称：取字典 dict_item_status（启用/停用）
  const { labelMap: dictItemStatusLabels } = useDictOptions('dict_item_status')
  // 是否被引用名称：取字典 dict_item_referenced（是/否）
  const { labelMap: dictItemReferencedLabels } = useDictOptions('dict_item_referenced')

  // 字典项列表 tag 列配色：状态启用/停用（注入 DynamicTable；文案读字典，原文兜底）
  const dictTagMaps = computed(() => ({
    status: {
      '1': { tagType: 'success' as const, label: dictItemStatusLabels.value['1'] || '启用' },
      '0': { tagType: 'info' as const, label: dictItemStatusLabels.value['0'] || '停用' }
    },
    // 是否被引用：接口按业务数据实时计算，被引用的禁删、禁改编码
    referenced: {
      '1': { tagType: 'warning' as const, label: dictItemReferencedLabels.value['1'] || '是' },
      '0': { tagType: 'info' as const, label: dictItemReferencedLabels.value['0'] || '否' }
    }
  }))

  const itemLoading = ref(false)
  const itemList = ref<DictItem[]>([])
  const itemDialogVisible = ref(false)
  const editingItem = ref<DictItem | null>(null)

  // 选项类字段（下拉单选/下拉多选/单选组/多选组/级联选择）都维护字典项作为选项；
  // 级联选择按「上级字典项」组成树形选项
  const isSelectField = computed(
    () => !!props.dict && OPTION_BASED_TYPES.includes(props.dict.fieldType)
  )

  // 字典项的归属键：配了枚举字典按 enumCode，否则按字段自身 dictCode（与业务表单取选项同口径）
  const dictKey = computed(() => (props.dict ? dictKeyOf(props.dict) : ''))

  // 共用同一枚举字典的其他字段（定义详情返回），停用/删除前要让管理员知道影响范围
  const sharedFields = computed(() => props.dict?.sharedFields || [])
  /** 停用、删除确认文案的影响范围后缀；无共用字段时为空 */
  const sharedImpactText = computed(() =>
    sharedFields.value.length ? `\n该选项同时用于：${sharedFields.value.join('、')}` : ''
  )

  // 字典项列表已加载的列：导出列与列表列一模一样（列表无列设置，不存在隐藏列）
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 字典项列表列加载完成回调：记录列供导出派生 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    listColumns.value = columns
  }

  // 导出：主表列与列表列一致，数据源为当前抽屉已加载的字典项
  const { exporting, handleExport } = useDictItemExport(
    async () => itemList.value,
    () => `${props.dict?.dictName || '字典项'}-字典项`,
    listColumns,
    dictTagMaps
  )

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
      const { data } = await getDictItemList(dictKey.value)
      itemList.value = data?.list || []
    } catch (error: unknown) {
      ElMessage.error(errorText(error, '获取字典项失败'))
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

  /** 字典项增删改/启停成功：失效表单数据源缓存（否则各业务表单刷新前一直是旧选项），刷新列表并通知父级 */
  function handleItemChanged() {
    clearDataSourceCache()
    // 写死的状态常量名称跟随字典：改名后各业务页的标签、下拉立即用新名称
    void syncDictLabels()
    fetchItemList()
    emit('item-changed')
  }

  async function handleToggleItemStatus(row: DictItem) {
    const next = row.status === 1 ? 0 : 1
    try {
      // 停用共用字典的选项会让其他字段一起少掉该项，先确认；启用不收窄选项，直接执行
      if (next === 0 && sharedFields.value.length) {
        await ElMessageBox.confirm(
          `确定停用字典项"${row.itemName}"吗？${sharedImpactText.value}`,
          '提示',
          { type: 'warning', customStyle: { whiteSpace: 'pre-line' } }
        )
      }
      await updateDictItemStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      handleItemChanged()
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(errorText(error, '操作失败'))
    }
  }

  async function handleDeleteItem(row: DictItem) {
    try {
      await ElMessageBox.confirm(
        `确定删除字典项"${row.itemName}"吗？${sharedImpactText.value}`,
        '提示',
        { type: 'warning', customStyle: { whiteSpace: 'pre-line' } }
      )
      await deleteDictItem(row.id)
      ElMessage.success('删除成功')
      handleItemChanged()
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(errorText(error, '删除失败'))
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

      .shared-tip {
        flex-shrink: 0;
        margin-bottom: 12px;
      }
    }
  }
</style>
