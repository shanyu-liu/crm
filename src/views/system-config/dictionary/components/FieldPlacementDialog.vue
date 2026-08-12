<!-- 字段位置配置弹窗：展示当前字段已绑定的位置列表，支持增删改与启停，必填跟随各位置 -->
<template>
  <ElDialog
    :model-value="open"
    width="820px"
    top="8vh"
    @update:model-value="handleClose"
    @open="init"
  >
    <template #header>
      <span>字段位置配置</span>
      <span v-if="dictName" class="dialog-sub">（{{ dictName }}）</span>
    </template>

    <div class="placement-toolbar">
      <span class="tip">配置该字段可出现在哪些菜单子页面的子模块中，并按位置设置是否必填</span>
      <ElButton type="primary" size="small" :icon="Plus" @click="handleAdd">新增位置</ElButton>
    </div>

    <ElTable
      v-loading="loading"
      :data="list"
      border
      stripe
      max-height="440"
      empty-text="该字段暂未配置位置绑定"
    >
      <ElTableColumn prop="menuName" label="菜单" min-width="120" />
      <ElTableColumn prop="subPageName" label="子页面" min-width="120" />
      <ElTableColumn prop="subModuleName" label="子模块" min-width="120" />
      <ElTableColumn label="是否必填" width="100" align="center">
        <template #default="{ row }">
          <ElTag :type="row.required === 1 ? 'danger' : 'info'" size="small" disable-transitions>
            {{ row.required === 1 ? '必填' : '非必填' }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn label="状态" width="90" align="center">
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
      <ElTableColumn label="操作" width="240" align="center" fixed="right">
        <template #default="{ row }">
          <ElButton link type="primary" @click="handleEdit(row as DictFieldPlacement)">编辑</ElButton>
          <ElButton link type="primary" @click="handleToggleStatus(row as DictFieldPlacement)">
            {{ row.status === 1 ? '停用' : '启用' }}
          </ElButton>
          <ElButton link type="primary" @click="openHistory(row as DictFieldPlacement)"
            >操作日志</ElButton
          >
          <ElButton link type="danger" @click="handleDelete(row as DictFieldPlacement)"
            >删除</ElButton
          >
        </template>
      </ElTableColumn>
    </ElTable>

    <template #footer>
      <ElButton @click="handleClose(false)">关闭</ElButton>
    </template>

    <!-- 新增/编辑位置绑定 -->
    <FieldPlacementFormDialog
      v-model:open="formVisible"
      :dict-code="dictCode"
      :dict-name="dictName"
      :catalog="catalog"
      :edit-data="editingPlacement"
      @success="fetchList"
    />
    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="dictFieldPlacement"
      :entity-id="historyId"
    />
  </ElDialog>
</template>
<script setup lang="ts">
  import { ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getPlacementCatalog,
    getFieldPlacementList,
    updateFieldPlacementStatus,
    deleteFieldPlacement,
    type DictFieldPlacement,
    type PlacementNode
  } from '@/api/dictionary'
  import FieldPlacementFormDialog from './FieldPlacementFormDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'

  const props = defineProps<{
    open: boolean
    /** 当前字段编码 */
    dictCode: string
    /** 当前字段名称（展示用） */
    dictName: string
  }>()

  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const loading = ref(false)
  const list = ref<DictFieldPlacement[]>([])
  const catalog = ref<PlacementNode[]>([])

  // 表单弹窗状态
  const formVisible = ref(false)
  const editingPlacement = ref<DictFieldPlacement | null>(null)

  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: DictFieldPlacement) {
    historyId.value = row.id
    historyVisible.value = true
  }

  /** 加载位置目录（仅首次） */
  async function loadCatalog() {
    if (catalog.value.length) return
    try {
      const { data } = await getPlacementCatalog()
      catalog.value = data || []
    } catch (error: any) {
      catalog.value = []
      ElMessage.error(error.message || '获取位置目录失败')
    }
  }

  /** 加载当前字段的位置绑定列表 */
  async function fetchList() {
    if (!props.dictCode) {
      list.value = []
      return
    }
    loading.value = true
    try {
      const { data } = await getFieldPlacementList(props.dictCode)
      list.value = data?.list || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取位置绑定失败')
    } finally {
      loading.value = false
    }
  }

  /** 弹窗打开时初始化 */
  function init() {
    loadCatalog()
    fetchList()
  }

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  function handleAdd() {
    editingPlacement.value = null
    formVisible.value = true
  }

  function handleEdit(row: DictFieldPlacement) {
    editingPlacement.value = row
    formVisible.value = true
  }

  async function handleToggleStatus(row: DictFieldPlacement) {
    const next = row.status === 1 ? 0 : 1
    try {
      await updateFieldPlacementStatus(row.id, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      fetchList()
    } catch (error: any) {
      ElMessage.error(error.message || '操作失败')
    }
  }

  async function handleDelete(row: DictFieldPlacement) {
    try {
      await ElMessageBox.confirm(
        `确定删除位置绑定「${row.menuName}/${row.subPageName}/${row.subModuleName}」吗？`,
        '提示',
        { type: 'warning' }
      )
      await deleteFieldPlacement(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }
</script>

<style lang="scss" scoped>
  .dialog-sub {
    font-size: 13px;
    font-weight: 400;
    color: var(--el-text-color-secondary);
  }

  .placement-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;

    .tip {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }
</style>
