<!-- 线索基本信息编辑表单：新增/编辑共用。客户单位/地区/线索详情由「页面字段编排」配置驱动，
     客户单位下拉带出档案名留存；通过 ref 暴露 submit()，对外契约与商机 InfoEdit 一致。 -->
<template>
  <div class="clue-info-edit">
    <section class="form-section">
      <div class="section-heading">
        <div>
          <h3>基本信息</h3>
          <p>先关联所属客户，再补充联系人和线索详情。</p>
        </div>
        <span class="section-heading__count">必填项已标记</span>
      </div>
      <DynamicFormRuntime
        ref="runtimeRef"
        menu="clue"
        sub-page="clue_list"
        sub-module="clue_basic"
        label-width="96px"
        @loaded="onLoaded"
      >
        <!-- 客户单位：关联客户档案下拉（录入必填），选中后带出档案名留存 -->
        <template #field:customerId="{ value, set }">
          <ElSelect
            fit-input-width
            :model-value="(value as number | null) ?? undefined"
            filterable
            clearable
            placeholder="请选择所属客户"
            style="width: 100%"
            @change="(id: number | null) => onCustomerChange(id, set)"
          >
            <ElOption v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
          </ElSelect>
        </template>
        <template #field:customerGrade="{ model }">
          <CustomerGradeTag :customer-id="model.customerId" />
        </template>
        <template #field:attachments="{ value, set }">
          <CustomerAttachmentField
            :model-value="Array.isArray(value) ? (value as CustomerAttachment[]) : []"
            tip="线索附件，非必填，可多选"
            @update:model-value="set"
          />
        </template>
      </DynamicFormRuntime>
    </section>
    <section class="form-section system-section">
      <div class="section-heading">
        <div>
          <h3>系统信息</h3>
          <p>以下信息由系统自动带出，无需手工填写。</p>
        </div>
        <span class="system-badge">系统带出</span>
      </div>
      <div class="system-info-rows">
        <div class="system-info-grid system-info-grid--owner">
          <div class="system-info-item">
            <span>负责人</span>
            <strong>{{ readonlyMeta.ownerName || '-' }}</strong>
          </div>
          <div class="system-info-item">
            <span>负责人工号</span>
            <strong>{{ readonlyMeta.ownerCode || '-' }}</strong>
          </div>
          <div class="system-info-item">
            <span>负责人所属部门</span>
            <strong>{{ readonlyMeta.ownerDeptName || '-' }}</strong>
          </div>
        </div>
        <div class="system-info-grid system-info-grid--creator">
          <div class="system-info-item">
            <span>创建人</span>
            <strong>{{ readonlyMeta.creatorName || '-' }}</strong>
          </div>
          <div class="system-info-item">
            <span>创建人工号</span>
            <strong>{{ readonlyMeta.creatorCode || '-' }}</strong>
          </div>
          <div class="system-info-item">
            <span>创建人部门</span>
            <strong>{{ readonlyMeta.creatorDeptName || '-' }}</strong>
          </div>
          <div class="system-info-item">
            <span>创建时间</span>
            <strong :class="{ 'is-pending': !readonlyMeta.createTime }">{{
              readonlyMeta.createTime || (props.editData ? '-' : '保存后自动生成')
            }}</strong>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import CustomerGradeTag from '@/components/business/CustomerGradeTag/index.vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { addClue, updateClue, type Clue } from '@/api/clue'
  import { getCustomerOptions } from '@/api/customer'
  import { getUserList } from '@/api/organization'
  import { useUserStore } from '@/store/modules/user'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import type { CustomerAttachment } from '@/api/customer'

  defineOptions({ name: 'ClueInfoEdit' })

  // editData 有值即编辑态，回填其基本字段；null/undefined 为新增态
  const props = defineProps<{ editData?: Clue | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Clue): void }>()

  interface CustomerOption {
    id: number
    name: string
  }

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const userStore = useUserStore()
  const submitting = ref(false)
  const customerOptions = ref<CustomerOption[]>([])
  // 负责人/创建人信息来自人员档案与业务记录，只读展示；提交时不写回这些字段。
  const readonlyMeta = ref({
    ownerName: '',
    ownerDeptName: '',
    ownerCode: '',
    creatorName: '',
    creatorCode: '',
    creatorDeptName: '',
    createTime: '',
    updateTime: ''
  })
  // 客户单位档案名冗余留存：随客户单位选择带出，供详情/转商机展示
  const customerUnitName = ref('')

  /** 加载客户单位下拉选项（与商机同一数据源） */
  async function loadCustomers() {
    if (customerOptions.value.length) return
    try {
      const { data } = await getCustomerOptions()
      customerOptions.value = (data || []).map((c: any) => ({ id: c.id, name: c.name }))
    } catch {
      customerOptions.value = []
    }
  }

  /** 配置加载完成：编辑态回填线索基本字段，新增态显式清空（避免同实例复用残留旧值） */
  function onLoaded() {
    const d = props.editData
    // 先整体复位再回填：不残留上一条线索的值与校验提示（含清空清单未覆盖的编排新增字段）
    runtimeRef.value?.reset()
    if (d && d.id) {
      readonlyMeta.value = {
        ownerName: d.ownerName || (d.assignStatus === 1 ? '待分配' : '公海池'),
        ownerDeptName: d.ownerDeptName || '',
        ownerCode: d.ownerCode || '',
        creatorName: d.creatorName || '',
        creatorCode: d.creatorCode || '',
        creatorDeptName: (d as any).creatorDeptName || (d as any).creatorDept || '',
        createTime: d.createTime || '',
        updateTime: d.updateTime || ''
      }
      runtimeRef.value?.setModel({
        customerId: d.customerId ?? null,
        contactName: d.contactName || '',
        contactPhone: d.contactPhone || '',
        contactAddress: d.contactAddress || '',
        regionPath: Array.isArray(d.regionPath) ? [...d.regionPath] : [],
        detail: d.detail || '',
        attachments: d.attachments || []
      })
      customerUnitName.value = d.customerUnitName || ''
    } else {
      readonlyMeta.value = {
        ownerName: '',
        ownerDeptName: '',
        ownerCode: '',
        creatorName: '',
        creatorCode: '',
        creatorDeptName: '',
        createTime: '',
        updateTime: ''
      }
      void loadCurrentUserFields()
      runtimeRef.value?.setModel({
        customerId: null,
        contactName: '',
        contactPhone: '',
        contactAddress: '',
        regionPath: [],
        detail: '',
        attachments: []
      })
      customerUnitName.value = ''
    }
  }

  /** 新增线索的负责人/创建人均为当前账号对应人员，部门与工号从同一人员档案只读带出。 */
  async function loadCurrentUserFields() {
    const info = userStore.info || {}
    const currentName = String(info.nickName || info.name || info.username || '').trim()
    try {
      const { data } = await getUserList({ page: 1, pageSize: 1000 })
      const users = data?.list || []
      const current =
        users.find((item: any) => currentName && item.name === currentName) ||
        users.find((item: any) => info.id != null && Number(item.id) === Number(info.id))
      readonlyMeta.value = {
        ...readonlyMeta.value,
        ownerName: current?.name || currentName,
        ownerDeptName: current?.department?.name || current?.departmentName || '',
        ownerCode: current?.code || '',
        creatorName: current?.name || currentName,
        creatorCode: current?.code || '',
        creatorDeptName: current?.department?.name || current?.departmentName || ''
      }
    } catch {
      // 人员档案暂不可用时保留账号姓名；业务提交仍由服务端按当前账号取负责人和创建人。
      readonlyMeta.value = {
        ...readonlyMeta.value,
        ownerName: currentName,
        creatorName: currentName
      }
    }
  }

  /** 客户单位选择变化：写回模型并带出客户单位档案名 */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    customerUnitName.value = customerOptions.value.find((c) => c.id === id)?.name || ''
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    const runtime = runtimeRef.value
    if (!runtime) return false
    if (!(await runtime.validate())) return false
    const current = runtime.getModel()
    if (current.customerId == null) {
      ElMessage.warning('请选择所属客户')
      return false
    }
    submitting.value = true
    try {
      const model = current
      const payload = {
        customerId: (model.customerId as number | null) ?? null,
        customerUnitName: customerUnitName.value,
        contactName: (model.contactName as string) || '',
        contactPhone: (model.contactPhone as string) || '',
        contactAddress: (model.contactAddress as string) || '',
        regionPath: (model.regionPath as string[]) || [],
        detail: (model.detail as string) || '',
        attachments: (model.attachments as CustomerAttachment[]) || []
      }
      let saved: Clue
      if (props.editData && props.editData.id) {
        const { data } = await updateClue(props.editData.id, payload)
        saved =
          data && typeof data === 'object'
            ? (data as Clue)
            : ({ ...props.editData, ...payload } as Clue)
        ElMessage.success('更新成功')
      } else {
        const { data } = await addClue(payload)
        saved = data as Clue
        ElMessage.success('录入成功')
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error && error.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  // editData 变化时按需加载客户选项并触发引擎重新加载配置（onLoaded 负责回填/清空）
  watch(
    () => props.editData,
    () => {
      loadCustomers()
      runtimeRef.value?.reload()
    },
    { immediate: true }
  )

  defineExpose({ submit, submitting })
</script>

<style lang="scss" scoped>
  .clue-info-edit {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .form-section {
    padding: 20px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 12px;
    background: var(--el-bg-color);
  }

  .section-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 18px;

    h3 {
      margin: 0;
      color: var(--el-text-color-primary);
      font-size: 15px;
      line-height: 1.5;
    }

    p {
      margin: 4px 0 0;
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    &__count,
    .system-badge {
      flex-shrink: 0;
      padding: 3px 8px;
      border-radius: 999px;
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary);
      font-size: 12px;
    }
  }

  .system-info-rows {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .system-info-grid {
    display: grid;
    gap: 10px;

    &--owner {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    &--creator {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  .system-info-item {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
    min-width: 0;
    min-height: 62px;
    padding: 10px 14px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    background: var(--el-bg-color);

    span {
      color: var(--el-text-color-secondary);
      font-size: 12px;
      line-height: 1.4;
    }

    strong {
      overflow: hidden;
      color: var(--el-text-color-primary);
      font-size: 14px;
      font-weight: 500;
      line-height: 1.4;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .is-pending {
      color: var(--el-text-color-placeholder);
      font-size: 12px;
      font-weight: 400;
    }
  }

  .system-section {
    background: var(--el-fill-color-lighter);

    :deep(.el-descriptions__body) {
      background: transparent;
    }

    :deep(.el-descriptions__label),
    :deep(.el-descriptions__content) {
      background: var(--el-bg-color);
    }
  }

  @media (max-width: 900px) {
    .system-info-grid--owner,
    .system-info-grid--creator {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    :deep(.dynamic-node) {
      width: 100% !important;
    }
  }
</style>
