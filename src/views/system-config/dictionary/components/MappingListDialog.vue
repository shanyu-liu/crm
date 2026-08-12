<!-- 枚举映射管理弹窗：列出已配置的映射，支持新增/编辑/删除，内嵌映射配置表单 -->
<template>
  <ElDialog
    :model-value="open"
    width="820px"
    @update:model-value="handleClose"
  >
    <template #header>
      <span>枚举映射配置</span>
      <span v-if="dictName" class="dialog-sub">（{{ dictName }} 相关映射）</span>
    </template>

    <div class="mapping-toolbar">
      <ElInput
        v-model="filterName"
        placeholder="按映射名称筛选"
        clearable
        :prefix-icon="Search"
        style="width: 240px"
        @input="fetchList"
      />
      <ElButton type="primary" :icon="Plus" @click="handleAdd">新增映射</ElButton>
    </div>
    <ElTable
      v-loading="loading"
      :data="mappingList"
      border
      stripe
      empty-text="暂无枚举映射，请新增"
    >
      <ElTableColumn prop="mappingName" label="映射名称" min-width="180" show-overflow-tooltip />
      <ElTableColumn label="上级字典" min-width="130">
        <template #default="{ row }">{{
          dictNameMap[row.parentDictCode] || row.parentDictCode
        }}</template>
      </ElTableColumn>
      <ElTableColumn label="下级字典" min-width="130">
        <template #default="{ row }">{{
          dictNameMap[row.childDictCode] || row.childDictCode
        }}</template>
      </ElTableColumn>
      <ElTableColumn label="映射条数" width="90" align="center">
        <template #default="{ row }">{{ row.mappingItems?.length || 0 }}</template>
      </ElTableColumn>
      <ElTableColumn prop="status" label="状态" width="90" align="center">
        <template #default="{ row }">
          <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
            {{ row.status === 1 ? '启用' : '停用' }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="createTime" label="创建时间" width="160" align="center">
        <template #default="{ row }">{{ row.createTime || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="updateTime" label="更新时间" width="160" align="center">
        <template #default="{ row }">{{ row.updateTime || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="200" align="center" fixed="right">
        <template #default="{ row }">
          <ElButton link type="primary" @click="handleEdit(row as DictMapping)">编辑</ElButton>
          <ElButton link type="primary" @click="openHistory(row as DictMapping)">操作日志</ElButton>
          <ElButton link type="danger" @click="handleDelete(row as DictMapping)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    <template #footer>
      <ElButton @click="handleClose(false)">关闭</ElButton>
    </template>

    <!-- 映射配置表单弹窗 -->
    <MappingConfigDialog
      v-model:open="formVisible"
      :dict-options="dictOptions"
      :edit-data="editingMapping"
      @success="fetchList"
    />
    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="dictMapping"
      :entity-id="historyId"
    />
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search } from '@element-plus/icons-vue'
  import {
    getDictMappingList,
    deleteDictMapping,
    type DictMapping,
    type DictOption
  } from '@/api/dictionary'
  import MappingConfigDialog from './MappingConfigDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  const props = defineProps<{
    open: boolean
    /** 字典分类下拉选项 */
    dictOptions: DictOption[]
    /** 传入时只展示该字典参与的映射，并在标题标注字典名 */
    dictCode?: string
    /** 当前字典名称（标题展示用） */
    dictName?: string
  }>()

  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const loading = ref(false)
  const mappingList = ref<DictMapping[]>([])
  const filterName = ref('')
  const formVisible = ref(false)
  const editingMapping = ref<DictMapping | null>(null)

  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: DictMapping) {
    historyId.value = row.id
    historyVisible.value = true
  }

  // 字典编码→名称映射，用于列表展示
  const dictNameMap = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    props.dictOptions.forEach((d) => (map[d.dictCode] = d.dictName))
    return map
  })

  /** 加载映射列表 */
  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getDictMappingList({
        mappingName: filterName.value || undefined,
        dictCode: props.dictCode || undefined
      })
      mappingList.value = data?.list || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取枚举映射失败')
    } finally {
      loading.value = false
    }
  }

  function handleAdd() {
    editingMapping.value = null
    formVisible.value = true
  }

  function handleEdit(row: DictMapping) {
    editingMapping.value = row
    formVisible.value = true
  }

  async function handleDelete(row: DictMapping) {
    try {
      await ElMessageBox.confirm(`确定删除枚举映射"${row.mappingName}"吗？`, '提示', {
        type: 'warning'
      })
      await deleteDictMapping(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  // 打开时加载列表
  watch(
    () => props.open,
    (val) => {
      if (val) {
        filterName.value = ''
        fetchList()
      }
    }
  )
</script>

<style lang="scss" scoped>
  .dialog-sub {
    font-size: 13px;
    font-weight: 400;
    color: var(--el-text-color-secondary);
  }

  .mapping-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
</style>
