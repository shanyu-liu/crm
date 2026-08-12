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
          v-model="filterStatus"
          placeholder="状态"
          clearable
          style="width: 120px"
          @change="fetchList"
        >
          <ElOption
            v-for="s in KEY_PERSON_STATUS_OPTIONS"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </ElSelect>
      </div>
      <div class="toolbar-actions">
        <ElButton :icon="Download" :loading="exporting" :disabled="!list.length" @click="handleExport"
          >{{ exporting && progressText ? progressText : '导出 Excel' }}</ElButton
        >
        <ElButton type="primary" :icon="Plus" :disabled="!customerId" @click="handleAdd"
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
          {{ keyPersonStatusMap[row.status as number] ?? '-' }}
        </ElTag>
      </template>
      <template #col:deliveryProjectCount="{ row }">
        <ElButton
          link
          type="primary"
          :disabled="!row.deliveryProjectCount"
          @click="handleViewProjects(row as KeyPersonListItem)"
        >
          {{ row.deliveryProjectCount }} 个
        </ElButton>
      </template>
      <template #actions="{ row }">
        <ElButton link type="primary" @click="handleEdit(row as KeyPerson)">变更</ElButton>
        <ElButton link type="primary" @click="openHistory(row as KeyPersonListItem)"
          >操作日志</ElButton
        >
        <ElButton link type="danger" @click="handleDelete(row as KeyPerson)">删除</ElButton>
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
      <!-- 关键人录入字段配置驱动（customer/customer_detail/key_person），选项经 extraOptions 注入 -->
      <DynamicFormRuntime
        ref="runtimeRef"
        menu="customer"
        sub-page="customer_detail"
        sub-module="key_person"
        label-width="90px"
        :extra-options="extraOptions"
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
    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="customerKeyPerson"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { useDebounceFn } from '@vueuse/core'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus, Search, Download } from '@element-plus/icons-vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import {
    getKeyPersonList,
    addKeyPerson,
    updateKeyPerson,
    deleteKeyPerson,
    CATEGORY_OPTIONS,
    TITLE_OPTIONS,
    ATTITUDE_OPTIONS,
    KEY_PERSON_STATUS_OPTIONS,
    keyPersonStatusMap,
    attitudeTagMap,
    type KeyPerson,
    type KeyPersonListItem
  } from '@/api/customerKeyPerson'
  import { useExcelExport } from '@/composables/useExcelExport'
  import type { ExportColumn } from '@/utils/exportExcel'
  import DeliveryProjectDialog from './DeliveryProjectDialog.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'KeyPersonTab' })

  const props = defineProps<{ customerId: number | null }>()
  // 向父级上报关键人条数，供详情抽屉 Tab 标题显示括号数字
  const emit = defineEmits<{ 'count-change': [count: number] }>()

  const loading = ref(false)
  const submitLoading = ref(false)
  const list = ref<KeyPersonListItem[]>([])
  const filterName = ref('')
  const filterStatus = ref<number | ''>('')

  // 关联交付项目弹窗
  const projectDialogVisible = ref(false)
  const currentPersonId = ref<number | null>(null)
  const currentPersonName = ref('')

  // 操作日志抽屉状态
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  function openHistory(row: KeyPersonListItem) {
    historyId.value = row.id
    historyVisible.value = true
  }

  // 导出列定义：与列表展示字段对齐，含创建时间/更新时间
  const exportColumns: ExportColumn[] = [
    { prop: 'name', label: '姓名' },
    { prop: 'category', label: '所属类别' },
    { prop: 'department', label: '所在部门' },
    { prop: 'title', label: '职务层级' },
    { prop: 'phone', label: '联系电话' },
    { prop: 'attitude', label: '对我方态度', formatter: (v: unknown) => (v ? String(v) : '-') },
    { prop: 'personality', label: '性格类型' },
    { prop: 'hobby', label: '个人爱好' },
    { prop: 'birthday', label: '生日' },
    { prop: 'creatorName', label: '录入人' },
    { prop: 'creatorDept', label: '录入部门' },
    {
      prop: 'status',
      label: '状态',
      formatter: (v: unknown) => keyPersonStatusMap[v as number] ?? '-'
    },
    { prop: 'createTime', label: '创建时间' },
    { prop: 'updateTime', label: '更新时间' }
  ]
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
    columns: exportColumns,
    fileName: '客户关键人'
  })

  /** 查看指定关键人关联的交付项目 */
  function handleViewProjects(row: KeyPersonListItem) {
    currentPersonId.value = row.id
    currentPersonName.value = row.name
    projectDialogVisible.value = true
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

  const handleFilter = useDebounceFn(fetchList, 300)

  // 弹窗与表单（字段配置驱动，校验规则由字段编排 required/validation 生成）
  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const editingId = ref<number | undefined>()

  // 注入枚举选项：类别/职务/态度为名称字符串数组，状态为 {label,value}
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    category: CATEGORY_OPTIONS,
    title: TITLE_OPTIONS,
    attitude: ATTITUDE_OPTIONS,
    status: KEY_PERSON_STATUS_OPTIONS
  }))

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
      await ElMessageBox.confirm(`确定删除关键人"${row.name}"吗？删除后将无法恢复`, '提示', {
        type: 'warning'
      })
      await deleteKeyPerson(row.id)
      ElMessage.success('删除成功')
      fetchList()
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
      if (isEditing.value && editingId.value) {
        await updateKeyPerson({ ...model, id: editingId.value })
        ElMessage.success('更新成功')
      } else {
        await addKeyPerson({ ...model, customerId: props.customerId })
        ElMessage.success('新增成功')
      }
      dialogVisible.value = false
      fetchList()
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
    },
    { immediate: true }
  )

  // 列表条数变化时上报父级（Tab 标题括号数字）
  watch(
    () => list.value.length,
    (count) => emit('count-change', count),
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
    }
  }
</style>
