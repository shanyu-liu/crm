<!-- 转商机完整信息抽屉：提交前填写商机基本信息并关联客户单位 -->
<template>
  <ElDrawer
    v-model="visible"
    title="转商机"
    size="1600px"
    append-to-body
    class="crm-form-drawer"
    @closed="handleClosed"
  >
    <div class="drawer-intro">
      <div class="drawer-intro__eyebrow">线索转化</div>
      <h2>确认商机信息</h2>
      <!-- 审批中不派跟进提醒（服务端对账关闭已有提醒），提交前告知；底部不再重复提示审批流程 -->
      <p>
        补充客户和项目资料，提交后将进入线索转商机审批流程。审批期间该线索不再生成跟进待办，已有的跟进待办同步关闭。
      </p>
    </div>
    <ElButton
      v-if="props.clue?.id"
      link
      type="primary"
      class="source-clue-link"
      @click="viewSourceClue"
    >
      查看来源线索详情：{{ props.clue?.customerUnitName || props.clue?.code || '线索' }}
    </ElButton>

    <section class="form-section">
      <div class="section-heading">
        <div>
          <h3>商机基本信息</h3>
          <p>线索中的客户和联系人信息已自动带入，可按需要补充或调整。</p>
        </div>
        <span class="source-badge">来源：线索转化</span>
      </div>
      <DynamicFormRuntime
        ref="runtimeRef"
        menu="opportunity"
        sub-page="opportunity_detail"
        sub-module="basic_info"
        label-width="110px"
        :hidden-codes="[...OPPORTUNITY_ENTRY_HIDDEN_CODES]"
        :extra-options="extraOptions"
        @field-change="onFieldChange"
        @loaded="onLoaded"
      >
        <template #field:customerId="{ value, set }">
          <ElSelect
            :model-value="asCustomerId(value)"
            filterable
            clearable
            placeholder="请选择所属客户"
            style="width: 100%"
            @change="(id) => onCustomerChange(id, set)"
          >
            <ElOption v-for="c in customerOptions" :key="c.id" :label="c.name" :value="c.id" />
          </ElSelect>
        </template>
        <template #field:customerGrade="{ value }">
          <ElInput :model-value="gradeLabel(value)" readonly placeholder="选择所属客户后自动带出" />
        </template>
        <template #field:attachments="{ value, set }">
          <CustomerAttachmentField
            :model-value="asCustomerAttachments(value)"
            tip="来源线索附件，非必填，可多选"
            @update:model-value="set"
          />
        </template>
        <template #field:source><span class="readonly-text">线索转化</span></template>
      </DynamicFormRuntime>
    </section>

    <ElForm
      ref="fixedFormRef"
      :model="fixedModel"
      :rules="fixedRules"
      label-width="150px"
      class="fixed-fields-form"
    >
      <section v-if="businessTypes.length" class="form-section project-section">
        <div class="section-heading">
          <div>
            <h3>项目专项信息</h3>
            <p>根据项目类型补充对应的服务或工程信息。</p>
          </div>
          <span class="section-heading__count">{{ businessTypes.length }} 个项目类型</span>
        </div>
        <SupportProjectFields v-if="businessTypes.includes(1)" v-model="fixedModel.supportFields" />
        <CompactProjectFields v-if="businessTypes.includes(2)" v-model="fixedModel.compactFields" />
      </section>
      <section class="form-section system-section">
        <div class="section-heading">
          <div>
            <h3>系统信息</h3>
            <p>负责人和创建人沿用线索记录，由系统自动带出。</p>
          </div>
          <span class="system-badge">系统带出</span>
        </div>
        <div class="readonly-grid">
          <div class="readonly-item"
            ><span>负责人</span><strong>{{ props.clue?.ownerName || '公海池' }}</strong></div
          >
          <div class="readonly-item"
            ><span>负责人所属部门</span><strong>{{ props.clue?.ownerDeptName || '-' }}</strong></div
          >
          <div class="readonly-item"
            ><span>负责人工号</span><strong>{{ props.clue?.ownerCode || '-' }}</strong></div
          >
          <div class="readonly-item"
            ><span>创建人</span><strong>{{ props.clue?.creatorName || '-' }}</strong></div
          >
          <div class="readonly-item"
            ><span>创建人工号</span><strong>{{ props.clue?.creatorCode || '-' }}</strong></div
          >
        </div>
      </section>
    </ElForm>
    <!-- 子抽屉必须挂在父抽屉内部；由调用方填入来源线索详情，避免与线索详情组件循环引用。 -->
    <slot
      name="source-detail"
      :open="sourceClueVisible"
      :clue-id="sourceClueId"
      :set-open="setSourceClueVisible"
    />
    <template #footer>
      <div class="drawer-footer">
        <div class="drawer-footer__actions">
          <ElButton @click="visible = false">取消</ElButton>
          <ElButton type="primary" :loading="loading" @click="handleConfirm">提交审批</ElButton>
        </div>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { getCustomerOptions } from '@/api/customer'
  import type { Clue } from '@/api/clue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { OPPORTUNITY_ENTRY_HIDDEN_CODES } from '@/views/opportunity/opportunityFormConfig'
  import {
    SOURCE_OPTIONS,
    LEAD_LEVEL_OPTIONS,
    BUSINESS_TYPE_OPTIONS,
    createSupportFields,
    createCompactFields
  } from '@/api/opportunity'
  import SupportProjectFields from '@/views/opportunity/list/components/SupportProjectFields.vue'
  import CompactProjectFields from '@/views/opportunity/list/components/CompactProjectFields.vue'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import type { CustomerAttachment } from '@/api/customer'

  defineOptions({ name: 'ConvertToOppDialog' })

  const visible = defineModel<boolean>('open', { default: false })
  const sourceClueVisible = ref(false)
  const sourceClueId = ref<number | null>(null)
  // loading 由父级传入，跟随真实转商机异步（防提交态与请求脱节）
  const props = defineProps<{
    clue: Clue | null
    loading?: boolean
  }>()
  const emit = defineEmits<{
    confirm: [payload: Record<string, any>]
  }>()
  defineSlots<{
    'source-detail'?: (props: {
      open: boolean
      clueId: number | null
      setOpen: (value: boolean) => void
    }) => any
  }>()

  function setSourceClueVisible(value: boolean) {
    sourceClueVisible.value = value
  }

  interface CustomerOption {
    id: number
    name: string
    customerGrade: 'A' | 'B' | 'C' | ''
  }

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const fixedFormRef = ref<FormInstance>()
  const customerOptions = ref<CustomerOption[]>([])
  const businessTypes = ref<number[]>([])
  const fixedModel = reactive({
    supportFields: createSupportFields(),
    compactFields: createCompactFields()
  })

  function asCustomerId(value: unknown): number | undefined {
    return typeof value === 'number' ? value : undefined
  }

  function asCustomerAttachments(value: unknown): CustomerAttachment[] {
    return Array.isArray(value) ? (value as CustomerAttachment[]) : []
  }

  function viewSourceClue() {
    if (props.clue?.id) {
      sourceClueId.value = props.clue.id
      sourceClueVisible.value = true
    }
  }
  const fixedRules = computed<FormRules>(() => {
    const rules: FormRules = {}
    if (businessTypes.value.includes(1)) {
      rules['supportFields.laborServiceTypes'] = [
        { required: true, message: '请选择业务类型', trigger: 'change' }
      ]
      rules['supportFields.servicePostTypes'] = [
        { required: true, message: '请选择服务岗位类型', trigger: 'change' }
      ]
      rules['supportFields.staffScale'] = [
        { required: true, message: '请输入需求人员总规模', trigger: 'blur' }
      ]
    }
    if (businessTypes.value.includes(2)) {
      rules['compactFields.subcontractTypes'] = [
        { required: true, message: '请选择业务类型', trigger: 'change' }
      ]
      rules['compactFields.economicResponsibility'] = [
        { required: true, message: '请选择经济责任承担方', trigger: 'change' }
      ]
    }
    return rules
  })
  // 表单模型：customerId 关联客户档案，customerUnitName 冗余档案名随选择带出
  // 行业线不属于商机，转商机表单不录入
  const extraOptions = computed(() => ({
    source: SOURCE_OPTIONS,
    leadLevel: LEAD_LEVEL_OPTIONS,
    businessTypes: BUSINESS_TYPE_OPTIONS
  }))

  /** 加载客户单位选项 */
  async function loadBaseOptions() {
    try {
      const { data: customers } = await getCustomerOptions()
      customerOptions.value = (customers || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        customerGrade: c.customerGrade || ''
      }))
    } catch {
      customerOptions.value = []
    }
  }

  // 抽屉打开时加载客户选项并预填线索已有关联（一般为空，兜底回填）
  watch(visible, (val) => {
    if (val) {
      loadBaseOptions()
      runtimeRef.value?.reload()
    }
  })

  /** 客户单位选择变化：带出档案名 */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    runtimeRef.value?.setModel({
      customerGrade:
        customerOptions.value.find((customer) => customer.id === Number(id))?.customerGrade || ''
    })
  }

  function gradeLabel(value: unknown) {
    const labels: Record<string, string> = {
      A: 'A 级（高价值）',
      B: 'B 级（中价值）',
      C: 'C 级（低价值）'
    }
    return labels[String(value)] || ''
  }

  function onFieldChange(dictCode: string, value: unknown) {
    if (dictCode !== 'businessTypes') return
    const types = Array.isArray(value)
      ? value.map((item) => Number(item)).filter((item) => Number.isFinite(item))
      : []
    businessTypes.value = types
    if (!types.includes(1)) fixedModel.supportFields = createSupportFields()
    if (!types.includes(2)) fixedModel.compactFields = createCompactFields()
  }

  /** 确认转化：校验完整商机表单后回传全部字段（loading/重入由父级 confirming 控制） */
  async function handleConfirm() {
    if (props.loading) return
    const runtime = runtimeRef.value
    if (!runtime || !(await runtime.validate())) return
    const model = runtime.getModel()
    // 做条件判断的字段用 getValue 读：getModel 会剔除字段权限只读的键，只读时会误判为未选
    const rawTypes = runtime.getValue('businessTypes')
    businessTypes.value = Array.isArray(rawTypes)
      ? rawTypes
          .map((item: unknown) => Number(item))
          .filter((item: number) => Number.isFinite(item))
      : []
    if (!businessTypes.value.length) {
      ElMessage.warning('请选择项目类型')
      return
    }
    try {
      await fixedFormRef.value?.validate()
    } catch {
      return
    }
    const customerId = Number(runtime.getValue('customerId'))
    const customer = customerOptions.value.find((c) => c.id === customerId)
    if (!customer) return
    // 地域由客户 regionPath 回填，新建商机必须带上，只读时 getModel 会剔除，改用 getValue
    const region = runtime.getValue('businessRegion')
    emit('confirm', {
      ...model,
      customerId: customer.id,
      customerUnitName: customer.name,
      businessTypes: businessTypes.value,
      businessRegion: Array.isArray(region) ? region.join('/') : region,
      supportFields: fixedModel.supportFields,
      compactFields: fixedModel.compactFields
    })
  }

  /** 关闭后重置表单 */
  function handleClosed() {
    runtimeRef.value?.reset()
    fixedFormRef.value?.resetFields()
    businessTypes.value = []
    fixedModel.supportFields = createSupportFields()
    fixedModel.compactFields = createCompactFields()
  }

  function onLoaded() {
    const c = props.clue
    runtimeRef.value?.setModel({
      customerId: c?.customerId ?? null,
      contactName: c?.contactName || '',
      contactPhone: c?.contactPhone || '',
      contactAddress: c?.contactAddress || '',
      customerGrade:
        customerOptions.value.find((customer) => customer.id === Number(c?.customerId))
          ?.customerGrade ||
        c?.customerGrade ||
        '',
      businessRegion: Array.isArray(c?.regionPath) ? [...c.regionPath] : [],
      name: c?.customerUnitName ? `${c.customerUnitName}（线索转化）` : '',
      source: 5,
      detail: '',
      attachments: Array.isArray(c?.attachments) ? [...c.attachments] : [],
      businessTypes: []
    })
    businessTypes.value = []
    fixedModel.supportFields = createSupportFields()
    fixedModel.compactFields = createCompactFields()
  }
</script>

<style lang="scss" scoped>
  .drawer-intro {
    padding: 4px 0 20px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    &__eyebrow {
      color: var(--el-color-primary);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    h2 {
      margin: 6px 0 4px;
      color: var(--el-text-color-primary);
      font-size: 20px;
      line-height: 1.4;
    }

    p {
      margin: 0;
      color: var(--el-text-color-secondary);
      font-size: 13px;
    }
  }

  .source-clue-link {
    margin-top: 12px;
  }

  .form-section {
    margin-top: 16px;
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
  }

  .source-badge,
  .section-heading__count,
  .system-badge {
    flex-shrink: 0;
    padding: 3px 8px;
    border-radius: 999px;
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
    font-size: 12px;
  }

  .system-section {
    margin-top: 16px;
    background: var(--el-fill-color-lighter);
  }

  .readonly-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }

  .readonly-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 10px 12px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    background: var(--el-bg-color);

    span {
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

    strong {
      overflow: hidden;
      color: var(--el-text-color-primary);
      font-size: 13px;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .project-section {
    :deep(.support-fields + .compact-fields) {
      margin-top: 20px;
    }

    :deep(.el-form-item:last-child) {
      margin-bottom: 0;
    }
  }

  :deep(.dynamic-grid) {
    row-gap: 4px;
  }

  :deep(.dynamic-node:has(.el-textarea)) {
    width: 100% !important;
  }

  .drawer-footer {
    display: flex;
    align-items: center;
    /* 底部只剩操作按钮，靠右对齐，与原先 space-between 下按钮的位置一致 */
    justify-content: flex-end;
    width: 100%;

    &__actions {
      display: flex;
      gap: 10px;
    }
  }

  .fixed-fields-form {
    margin-top: 12px;
  }

  @media (max-width: 900px) {
    :deep(.dynamic-node) {
      width: 100% !important;
    }

    .readonly-grid {
      grid-template-columns: 1fr;
    }

    .form-section {
      padding: 16px;
    }
  }
</style>
