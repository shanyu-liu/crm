<!-- 甲方经营单元页签：某客户下经营单元的树形列表与新增/编辑/删除，行内可查看该单元业务量 -->
<template>
  <div class="business-unit-tab">
    <!-- 工具栏：筛选 + 展开折叠 + 新增 -->
    <div class="tab-toolbar">
      <div class="toolbar-filters">
        <ElInput
          v-model="filterName"
          placeholder="按单元名称筛选"
          clearable
          :prefix-icon="Search"
          style="width: 180px"
          @input="handleFilter"
        />
        <ElSelect
          v-model="filterType"
          fit-input-width
          filterable
          placeholder="单元类型"
          clearable
          style="width: 130px"
          @change="fetchList"
        >
          <ElOption v-for="t in unitTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
        </ElSelect>
        <ElSelect
          v-model="filterStatus"
          fit-input-width
          placeholder="状态"
          clearable
          style="width: 110px"
          @change="fetchList"
        >
          <ElOption
            v-for="s in UNIT_STATUS_OPTIONS"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </ElSelect>
      </div>
      <div class="toolbar-actions">
        <ElButton :disabled="!hasChildNode" @click="toggleExpand">{{
          isExpanded ? '收起' : '展开'
        }}</ElButton>
        <!-- 新增与新增下级按 business-unit-add；编辑 / 删除分别按 business-unit-edit / -delete -->
        <ElButton
          v-if="canAdd"
          type="primary"
          :icon="Plus"
          :disabled="!customerId"
          @click="handleAdd(null)"
          >新增经营单元</ElButton
        >
      </div>
    </div>

    <!-- 单元树形列表：列走配置驱动；名称列插槽渲染为可点击链接，状态/统计列走插槽 -->
    <DynamicTable
      ref="tableRef"
      menu="customer"
      sub-page="customer_detail"
      sub-module="rel_business_unit"
      :data="tree as unknown as Record<string, unknown>[]"
      :data-loading="loading"
      row-key="id"
      :tree-props="{ children: 'children' }"
      :default-expand-all="isExpanded"
      empty-text="暂无经营单元（甲方内部分公司/部门，非独立法人）"
      :action-width="260"
    >
      <!-- 单元名称：点击打开该单元的业务量详情 -->
      <template #col:name="{ row }">
        <ElButton link type="primary" @click="handleView(row as unknown as BusinessUnitTreeNode)">{{
          row.name
        }}</ElButton>
      </template>
      <!-- 审批状态与客户、关键人同口径：有在途变更显示「变更审批中」 -->
      <template #col:approvalStatus="{ row }">
        <ApprovalStatusTag :record="row as unknown as BusinessUnitTreeNode" />
      </template>
      <template #col:status="{ row }">
        <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
          {{ row.status === 1 ? '启用' : '停用' }}
        </ElTag>
      </template>
      <!-- 新增下级仅对审批通过的单元开放（未生效单元不能被挂靠）；审批中锁定编辑与删除 -->
      <!-- 行内操作按按钮权限显示；全部无权限时整列隐藏 -->
      <template v-if="hasAnyRowAction" #actions="{ row }">
        <ElButton
          v-if="canAdd"
          link
          type="primary"
          :disabled="!isUnitApproved(row as unknown as BusinessUnitTreeNode)"
          @click="handleAdd((row as unknown as BusinessUnitTreeNode).id)"
          >新增下级</ElButton
        >
        <ElButton
          v-if="canEdit"
          link
          type="primary"
          :disabled="isApprovalLocked(row as unknown as BusinessUnitTreeNode)"
          @click="handleEdit(row as unknown as BusinessUnitTreeNode)"
          >编辑</ElButton
        >
        <ElButton
          v-if="canDelete"
          link
          type="danger"
          :disabled="isApprovalLocked(row as unknown as BusinessUnitTreeNode)"
          @click="handleDelete(row as unknown as BusinessUnitTreeNode)"
          >删除</ElButton
        >
        <AuditLogButton
          v-if="canCustomer('audit-log')"
          entity-type="customerBusinessUnit"
          :entity-id="(row as unknown as BusinessUnitTreeNode).id"
        />
      </template>
    </DynamicTable>

    <!-- 新增/编辑表单：嵌在客户详情抽屉内，按既有约定用弹窗不叠抽屉 -->
    <BusinessUnitFormDialog
      v-model:open="formVisible"
      :customer-id="customerId"
      :edit-data="editingUnit"
      :default-parent-id="defaultParentId"
      @success="handleSaved"
    />

    <!-- 单元业务量详情 -->
    <BusinessUnitDetailDialog v-model:open="detailVisible" :unit-id="viewingUnitId" />
  </div>
</template>

<script setup lang="ts">
  import ApprovalStatusTag from './ApprovalStatusTag.vue'
  import { computed, ref, watch } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search } from '@element-plus/icons-vue'
  import {
    getBusinessUnitTree,
    deleteBusinessUnit,
    UNIT_STATUS_OPTIONS,
    type BusinessUnitTreeNode
  } from '@/api/customerBusinessUnit'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { BUSINESS_UNIT_ENUM } from '../constants'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import BusinessUnitFormDialog from './BusinessUnitFormDialog.vue'
  import BusinessUnitDetailDialog from './BusinessUnitDetailDialog.vue'
  import { isApprovalLocked } from '@/api/customerApproval'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'BusinessUnitTab' })

  const props = defineProps<{ customerId: number | null; readonly?: boolean }>()

  // 按钮权限：操作日志按 customer:archive:audit-log；新增（含新增下级）/ 编辑 / 删除分别按
  // business-unit-add / -edit / -delete，且只读打开（工作台）时三者都不提供
  const { hasAuth } = useAuth()
  const canCustomer = (action: string) => hasAuth(`customer:archive:${action}`)
  const canWrite = (action: string) => !props.readonly && canCustomer(action)
  const canAdd = computed(() => canWrite('business-unit-add'))
  const canEdit = computed(() => canWrite('business-unit-edit'))
  const canDelete = computed(() => canWrite('business-unit-delete'))
  const hasAnyRowAction = computed(
    () => canAdd.value || canEdit.value || canDelete.value || canCustomer('audit-log')
  )
  // count-change：单元总数（含各层级，Tab 标题括号数字）；submitted：提交了审批，父级刷新审批流程 Tab
  const emit = defineEmits<{ 'count-change': [count: number]; submitted: [] }>()

  const loading = ref(false)
  const tree = ref<BusinessUnitTreeNode[]>([])
  const filterName = ref('')
  const filterType = ref('')
  const filterStatus = ref<number | ''>('')
  const isExpanded = ref(true)
  const tableRef = ref<InstanceType<typeof DynamicTable>>()
  // 单元类型筛选项取枚举字典启用项
  const { options: unitTypeOptions } = useDictOptions(BUSINESS_UNIT_ENUM.unitType)

  const formVisible = ref(false)
  const editingUnit = ref<BusinessUnitTreeNode | null>(null)
  const defaultParentId = ref<number | null>(null)
  const detailVisible = ref(false)
  const viewingUnitId = ref<number | null>(null)

  // 全是顶层单元时没有可展开的层级，展开/折叠按钮点了也没反应，故一并禁用
  const hasChildNode = computed(() => tree.value.some((n) => n.children?.length))

  /** 递归统计树上节点总数：Tab 标题要显示全部层级的单元数，不只是顶层 */
  function countNodes(nodes: BusinessUnitTreeNode[]): number {
    return nodes.reduce((sum, n) => sum + 1 + countNodes(n.children || []), 0)
  }

  /** 加载当前客户的经营单元树 */
  async function fetchList() {
    if (!props.customerId) {
      tree.value = []
      return
    }
    loading.value = true
    try {
      const { data } = await getBusinessUnitTree({
        customerId: props.customerId,
        name: filterName.value || undefined,
        unitType: filterType.value || undefined,
        status: filterStatus.value === '' ? undefined : filterStatus.value
      })
      tree.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取经营单元失败')
    } finally {
      loading.value = false
    }
  }

  /**
   * 刷新 Tab 标题计数：必须走不带筛选的全局口径。
   * 借列表结果会拿到"命中节点 + 为保树结构补齐的祖先"，既不是总数也不是命中数。
   * 计数结果不写进 tree，与列表取数彻底解耦。
   */
  async function refreshCount() {
    if (!props.customerId) return emit('count-change', 0)
    try {
      const { data } = await getBusinessUnitTree({ customerId: props.customerId })
      emit('count-change', countNodes(data || []))
    } catch {
      // 计数失败不打扰用户，保留上一次的数字
    }
  }

  const handleFilter = useDebounceFn(fetchList, 300)

  /** 展开/折叠切换：改 default-expand-all 后触发引擎整表重渲染读取新值 */
  function toggleExpand() {
    isExpanded.value = !isExpanded.value
    tableRef.value?.toggleTreeExpand()
  }

  function handleAdd(parentId: number | null) {
    editingUnit.value = null
    defaultParentId.value = parentId
    formVisible.value = true
  }

  function handleEdit(row: BusinessUnitTreeNode) {
    editingUnit.value = row
    defaultParentId.value = null
    formVisible.value = true
  }

  function handleView(row: BusinessUnitTreeNode) {
    viewingUnitId.value = row.id
    detailVisible.value = true
  }

  async function handleDelete(row: BusinessUnitTreeNode) {
    try {
      await ElMessageBox.confirm(`确定删除经营单元「${row.name}」吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteBusinessUnit(row.id)
      ElMessage.success('删除成功')
      fetchList()
      refreshCount()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  function handleSaved() {
    fetchList()
    refreshCount()
    emit('submitted')
  }

  /** 单元是否已审批通过（存量无该字段视为通过） */
  function isUnitApproved(row: BusinessUnitTreeNode) {
    return !row.approvalStatus || row.approvalStatus === '审批通过'
  }

  // 客户切换时重置筛选并重新加载
  watch(
    () => props.customerId,
    () => {
      filterName.value = ''
      filterType.value = ''
      filterStatus.value = ''
      fetchList()
      refreshCount()
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .business-unit-tab {
    .tab-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;

      .toolbar-filters {
        display: flex;
        gap: 12px;
      }

      // 全局重置了 ElButton 默认 margin-left，这里显式补回按钮间距
      .toolbar-actions {
        display: flex;
        gap: 12px;
      }
    }
  }
</style>
