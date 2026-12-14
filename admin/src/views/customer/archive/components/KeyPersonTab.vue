<!-- 客户关键人信息页签：某客户下关键人的列表展示与新增/变更/删除 -->
<template>
  <div class="key-person-tab">
    <!-- 工具栏：筛选 + 新增 -->
    <div class="tab-toolbar">
      <div class="toolbar-filters">
        <ElInput
          v-model="filterName"
          placeholder="按姓名筛选"
          clearable
          :prefix-icon="Search"
          style="width: 180px"
          @input="handleFilter"
        />
        <ElSelect
          fit-input-width
          filterable
          v-model="filterStatus"
          placeholder="状态"
          clearable
          style="width: 120px"
          @change="fetchList"
        >
          <ElOption
            v-for="s in keyPersonStatusOptions"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </ElSelect>
      </div>
      <div class="toolbar-actions">
        <!-- 导出沿用 customer:archive:export；新增 / 变更 / 删除分别按 key-person-add / -edit / -delete -->
        <ElButton
          v-if="canCustomer('export')"
          :icon="Download"
          :loading="exporting"
          :disabled="!list.length"
          @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ElButton
          v-if="canAdd"
          type="primary"
          :icon="Plus"
          :disabled="!customerId"
          @click="handleAdd"
          >新增关键人</ElButton
        >
      </div>
    </div>

    <!-- 关键人列表：列走配置驱动;attitude/status可空条件色/交付项目派生列走插槽,操作走#actions -->
    <DynamicTable
      menu="customer"
      sub-page="customer_detail"
      sub-module="rel_keyperson"
      :data="list as unknown as Record<string, unknown>[]"
      :data-loading="loading"
      empty-text="暂无关键人信息"
      :action-width="180"
      @columns-loaded="onColumnsLoaded"
    >
      <template #col:attitude="{ row }">
        <ElTag
          v-if="row.attitude"
          :type="attitudeTagMap[row.attitude as string] || 'info'"
          size="small"
          disable-transitions
        >
          {{ row.attitude }}
        </ElTag>
        <span v-else>-</span>
      </template>
      <template #col:status="{ row }">
        <ElTag :type="row.status === 1 ? 'success' : 'info'" size="small" disable-transitions>
          {{ statusText(row.status) }}
        </ElTag>
      </template>
      <template #col:deliveryProjectCount="{ row }">
        <ElButton
          v-if="!readonly"
          link
          type="primary"
          :disabled="!row.deliveryProjectCount"
          @click="handleViewProjects(row as KeyPersonListItem)"
        >
          {{ row.deliveryProjectCount }} 个
        </ElButton>
      </template>
      <!-- 姓名点击查看已填写的关键人信息与底部审批流 -->
      <template #col:name="{ row }">
        <ElButton link type="primary" @click="handleViewDetail(row as KeyPersonListItem)">
          {{ row.name }}
        </ElButton>
      </template>
      <!-- 审批状态独立列，不与姓名合并 -->
      <template #col:approvalStatus="{ row }">
        <ApprovalStatusBadge
          :status="approvalStatusTag(row as KeyPersonListItem).status"
          :label="approvalStatusTag(row as KeyPersonListItem).label"
        />
      </template>
      <!-- 行内操作按按钮权限显示；变更/删除/操作日志全部无权限时整列隐藏 -->
      <template v-if="hasAnyRowAction" #actions="{ row }">
        <!-- 审批中（新增或变更）锁定变更与删除 -->
        <ElButton
          v-if="canEdit"
          link
          type="primary"
          :disabled="isApprovalLocked(row as KeyPersonListItem)"
          @click="handleEdit(row as KeyPerson)"
          >变更</ElButton
        >
        <!-- 只读打开（工作台）与「变更」一样不提供删除 -->
        <ElButton
          v-if="canDelete"
          link
          type="danger"
          :disabled="isApprovalLocked(row as KeyPersonListItem)"
          @click="handleDelete(row as KeyPerson)"
          >删除</ElButton
        >
        <AuditLogButton
          v-if="canCustomer('audit-log')"
          entity-type="customerKeyPerson"
          :entity-id="(row as KeyPersonListItem).id"
        />
      </template>
    </DynamicTable>

    <!-- 新增/变更关键人弹窗 -->
    <ElDialog
      v-model="dialogVisible"
      :title="isEditing ? '变更关键人' : '新增关键人'"
      width="720px"
      append-to-body
      @closed="resetForm"
    >
      <!-- 关键人录入字段配置驱动（customer/customer_detail/key_person），选项按字段 enumCode 取枚举字典 -->
      <DynamicFormRuntime
        ref="runtimeRef"
        menu="customer"
        sub-page="customer_detail"
        sub-module="key_person"
        label-width="90px"
        @loaded="onLoaded"
      />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDialog>

    <!-- 关联交付项目弹窗 -->
    <DeliveryProjectDialog
      v-model:open="projectDialogVisible"
      :key-person-id="currentPersonId"
      :key-person-name="currentPersonName"
    />

    <KeyPersonApprovalDrawer
      v-model="approvalDrawerVisible"
      :customer-id="customerId"
      :person="currentPerson"
    />
  </div>
</template>

<script setup lang="ts">
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import { computed, ref, watch } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search, Download } from '@element-plus/icons-vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import {
    getKeyPersonList,
    addKeyPerson,
    updateKeyPerson,
    deleteKeyPerson,
    attitudeTagMap,
    type KeyPerson,
    type KeyPersonListItem
  } from '@/api/customerKeyPerson'
  import { useDictOptions } from '@/composables/useDictOptions'
  import { KEY_PERSON_ENUM } from '../constants'
  import { useExcelExport } from '@/composables/useExcelExport'
  import type { ExportColumn } from '@/utils/exportExcel'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import {
    listToExportColumns,
    type ExportFormatterMap
  } from '@/components/DynamicForm/exportColumns'
  import DeliveryProjectDialog from './DeliveryProjectDialog.vue'
  import KeyPersonApprovalDrawer from './KeyPersonApprovalDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import { isApprovalLocked } from '@/api/customerApproval'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'KeyPersonTab' })

  const props = defineProps<{ customerId: number | null; readonly?: boolean }>()

  // 按钮权限：导出 / 操作日志按 customer:archive:*；新增、变更、删除分别按 key-person-add / -edit / -delete，
  // 且只读打开（工作台）时三者都不提供
  const { hasAuth } = useAuth()
  const canCustomer = (action: string) => hasAuth(`customer:archive:${action}`)
  const canWrite = (action: string) => !props.readonly && canCustomer(action)
  const canAdd = computed(() => canWrite('key-person-add'))
  const canEdit = computed(() => canWrite('key-person-edit'))
  const canDelete = computed(() => canWrite('key-person-delete'))
  const hasAnyRowAction = computed(
    () => canEdit.value || canDelete.value || canCustomer('audit-log')
  )
  // count-change：关键人条数（Tab 标题括号数字）；submitted：提交了审批，父级刷新审批流程 Tab
  const emit = defineEmits<{ 'count-change': [count: number]; submitted: [] }>()

  const loading = ref(false)
  const submitLoading = ref(false)
  const list = ref<KeyPersonListItem[]>([])
  const filterName = ref('')
  const filterStatus = ref<number | ''>('')
  // 状态取枚举字典：筛选用启用项；列表/导出文案用 labelOf（含停用项，字典拉取失败时回退显示原值而非一律「-」）
  const { options: keyPersonStatusOptions, labelOf: keyPersonStatusLabelOf } = useDictOptions(
    KEY_PERSON_ENUM.status
  )
  /** 状态文案：空值显示「-」，其余按字典取名称，查不到原样显示 */
  const statusText = (v: unknown) => keyPersonStatusLabelOf(v) || '-'

  // 关联交付项目弹窗
  const projectDialogVisible = ref(false)
  const currentPersonId = ref<number | null>(null)
  const currentPersonName = ref('')
  const approvalDrawerVisible = ref(false)
  const currentPerson = ref<KeyPersonListItem | null>(null)

  // 关键人列表已加载的列：导出列与列表列一模一样（列表无列设置，不存在隐藏列）
  const listColumns = ref<PlacementFieldItem[]>([])

  /** 关键人列表列加载完成回调：记录列供导出派生 */
  function onColumnsLoaded(columns: PlacementFieldItem[]) {
    listColumns.value = columns
  }

  // 导出格式化器：逐一对齐列表 #col:attitude/status/deliveryProjectCount 插槽显示文本
  const exportFormatters: ExportFormatterMap = {
    attitude: (v) => (v ? String(v) : '-'),
    status: statusText,
    deliveryProjectCount: (v) => `${Number(v) || 0} 个`
  }
  // 主表导出列 = 列表当前显示的列（编排调整自动跟随）
  const buildExportColumns = (): ExportColumn[] =>
    listToExportColumns(listColumns.value, [], exportFormatters)
  // 导出：拉取当前客户全部关键人后导出（子列表数据量小，直接用当前筛选结果）
  const { exporting, progressText, handleExport } = useExcelExport<KeyPersonListItem>({
    fetchAll: async () => {
      if (!props.customerId) return []
      const { data } = await getKeyPersonList({
        customerId: props.customerId,
        name: filterName.value || undefined,
        status: filterStatus.value === '' ? undefined : filterStatus.value
      })
      return data || []
    },
    columns: buildExportColumns,
    fileName: '客户关键人'
  })

  /** 查看指定关键人关联的交付项目 */
  function handleViewProjects(row: KeyPersonListItem) {
    currentPersonId.value = row.id
    currentPersonName.value = row.name
    projectDialogVisible.value = true
  }

  function handleViewDetail(row: KeyPersonListItem) {
    currentPerson.value = row
    currentPersonName.value = row.name
    approvalDrawerVisible.value = true
  }

  function approvalStatusTag(row: KeyPersonListItem): {
    label: string
    status: string
  } {
    if (row.approvalStatus === '审批中') return { label: '审批中', status: row.approvalStatus }
    if (row.approvalStatus === '已驳回') return { label: '已驳回', status: row.approvalStatus }
    if (row.pendingChange) return { label: '变更审批中', status: '审批中' }
    return { label: '审批通过', status: '审批通过' }
  }

  /** 加载当前客户的关键人列表 */
  async function fetchList() {
    if (!props.customerId) {
      list.value = []
      return
    }
    loading.value = true
    try {
      const { data } = await getKeyPersonList({
        customerId: props.customerId,
        name: filterName.value || undefined,
        status: filterStatus.value === '' ? undefined : filterStatus.value
      })
      list.value = data || []
    } catch (error: any) {
      ElMessage.error(error.message || '获取关键人列表失败')
    } finally {
      loading.value = false
    }
  }

  /**
   * 刷新分区标题计数：取不带筛选的总数（与经营单元同口径），不随姓名/状态筛选变化。
   * 计数结果不写进 list，与列表取数解耦
   */
  async function refreshCount() {
    if (!props.customerId) return emit('count-change', 0)
    try {
      const { data } = await getKeyPersonList({ customerId: props.customerId })
      emit('count-change', (data || []).length)
    } catch {
      // 计数失败不打扰用户，保留上一次的数字
    }
  }

  const handleFilter = useDebounceFn(fetchList, 300)

  // 弹窗与表单（字段配置驱动，校验规则由字段编排 required/validation 生成）
  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const editingId = ref<number | undefined>()

  const initialModel = (): Partial<KeyPerson> => ({
    name: '',
    category: '',
    department: '',
    title: '',
    phone: '',
    attitude: '',
    personality: '',
    hobby: '',
    birthday: '',
    status: 1
  })

  // 首次打开时 ElDialog 内容懒渲染，运行时组件尚未挂载，需等 @loaded 后再回填
  let pendingModel: Partial<KeyPerson> | null = null

  function applyModel(model: Partial<KeyPerson>) {
    runtimeRef.value?.setModel({ ...model } as Record<string, unknown>)
  }

  function openDialog(model: Partial<KeyPerson>) {
    if (runtimeRef.value) applyModel(model)
    else pendingModel = model
    dialogVisible.value = true
  }

  function onLoaded() {
    if (pendingModel) {
      applyModel(pendingModel)
      pendingModel = null
    }
  }

  function handleAdd() {
    isEditing.value = false
    editingId.value = undefined
    openDialog(initialModel())
  }

  function handleEdit(row: KeyPerson) {
    isEditing.value = true
    editingId.value = row.id
    openDialog({ ...initialModel(), ...row })
  }

  async function handleDelete(row: KeyPerson) {
    try {
      await ElMessageBox.confirm(`确定删除关键人「${row.name}」吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteKeyPerson(row.id)
      ElMessage.success('删除成功')
      fetchList()
      refreshCount()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }

  /** 提交新增/变更 */
  async function handleSubmit() {
    if (!props.customerId) return
    const runtime = runtimeRef.value
    if (!runtime) return
    try {
      if (!(await runtime.validate())) return
      submitLoading.value = true
      const model = runtime.getModel() as Partial<KeyPerson>
      // 审批人由服务端取默认值；变更时仅切换状态直接生效，其余改动转变更审批
      if (isEditing.value && editingId.value) {
        const { data } = await updateKeyPerson({ ...model, id: editingId.value })
        // 三种结果：转变更审批 / 仅切换状态已直接生效 / 无改动
        ElMessage.success(
          data?.pending
            ? '已提交变更审批，审批通过后生效'
            : data?.applied
              ? '保存成功'
              : '未修改任何内容'
        )
      } else {
        await addKeyPerson({ ...model, customerId: props.customerId })
        ElMessage.success('已提交新增审批，审批通过后生效')
      }
      dialogVisible.value = false
      fetchList()
      refreshCount()
      emit('submitted')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    runtimeRef.value?.setModel({ ...initialModel() } as Record<string, unknown>)
    pendingModel = null
  }

  // 客户切换时重新加载列表；筛选条件重置
  watch(
    () => props.customerId,
    () => {
      filterName.value = ''
      filterStatus.value = ''
      fetchList()
      refreshCount()
    },
    { immediate: true }
  )
</script>

<style lang="scss" scoped>
  .key-person-tab {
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
