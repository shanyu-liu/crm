<!-- 商机基本信息编辑表单：新增/编辑共用。基本信息区由「页面字段编排」配置驱动渲染，
     编码枚举经 extraOptions 注入、客户单位经字段插槽自定义树选择并同步名称；
     项目类型联动的支撑型/紧密型字段组、编辑态只读信息为固定分区；新增不指定负责人，由分配规则确定。
     通过 ref 暴露 submit()，对外契约不变。 -->
<template>
  <div class="opportunity-info-edit">
    <section class="form-section">
      <div class="section-heading">
        <div>
          <h3>商机基本信息</h3>
          <p>完善客户、联系人和商机的核心业务信息。</p>
        </div>
        <span class="section-heading__count">必填项已标记</span>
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
        <!-- 客户单位：客户树选择，同步客户名称 -->
        <template #field:customerId="{ value, set }">
          <ElTreeSelect
            filterable
            :model-value="value == null ? null : Number(value)"
            :data="customerTree"
            :props="{ label: 'name' }"
            node-key="id"
            placeholder="请选择所属客户"
            clearable
            check-strictly
            :render-after-expand="false"
            style="width: 100%"
            @update:model-value="onCustomerChange($event, set)"
          />
        </template>
        <template #field:customerGrade="{ value, set }">
          <ElSelect
            :model-value="value"
            placeholder="请选择客户等级"
            clearable
            style="width: 100%"
            @change="set"
          >
            <ElOption label="A 级（高价值）" value="A" />
            <ElOption label="B 级（中价值）" value="B" />
            <ElOption label="C 级（低价值）" value="C" />
          </ElSelect>
        </template>
        <template #field:attachments="{ value, set }">
          <CustomerAttachmentField
            :model-value="Array.isArray(value) ? (value as CustomerAttachment[]) : []"
            tip="商机附件，非必填，可多选"
            @update:model-value="set"
          />
        </template>
        <template #field:ownerDeptName="{ model }">
          <span class="readonly-text">{{ model.ownerDeptName || '-' }}</span>
        </template>

        <!-- 商机来源：线索转化(5)为系统生成来源，不进下拉，编辑时只读显示原来源，提交时服务端保留原值 -->
        <template v-if="isClueSource" #field:source>
          <span class="readonly-text">{{ sourceMap[5] }}</span>
        </template>
      </DynamicFormRuntime>
    </section>

    <!-- 项目类型联动字段组 + 编辑态只读信息：固定分区（非配置字段） -->
    <ElForm
      ref="fixedFormRef"
      :model="fixedModel"
      :rules="fixedRules"
      label-width="150px"
      class="fixed-form"
    >


      <section v-if="businessTypes.length" class="form-section project-section">
        <div class="section-heading">
          <div>
            <h3>项目专项信息</h3>
            <p>根据已选择的项目类型补充专项字段。</p>
          </div>
          <span class="section-heading__count">{{ businessTypes.length }} 个项目类型</span>
        </div>
        <!-- 支撑型专属字段组：项目类型含「支撑型项目」时联动显示 -->
        <SupportProjectFields v-if="businessTypes.includes(1)" v-model="fixedModel.supportFields" />
        <!-- 紧密型专属字段组：项目类型含「紧密型项目」时联动显示 -->
        <CompactProjectFields v-if="businessTypes.includes(2)" v-model="fixedModel.compactFields" />
      </section>
      <!-- 编辑态只读展示：状态/下次跟进由专门流程管理 -->
      <section v-if="props.editData" class="form-section trace-section">
        <div class="section-heading">
          <div>
            <h3>跟进与来源</h3>
            <p>以下信息由业务流程维护。</p>
          </div>
        </div>
        <ElFormItem label="商机状态">
          <ElTag
            class="business-status-tag"
            :type="stageTagMap[props.editData.stage]?.tagType"
            :style="getBusinessStatusTagStyle(stageTagMap[props.editData.stage]?.color)"
            size="small"
            disable-transitions
          >
            {{ stageTagMap[props.editData.stage]?.label }}
          </ElTag>
        </ElFormItem>
        <ElFormItem label="下次跟进">
          <span class="readonly-text">{{ props.editData.nextFollowTime || '-' }}</span>
        </ElFormItem>
        <ElFormItem v-if="hasOpportunitySourceClue(props.editData)" label="来源线索">
          <span class="readonly-text">{{ sourceClueDisplay(props.editData) }}</span>
        </ElFormItem>
        <ElFormItem v-if="hasOpportunitySourceClue(props.editData)" label="来源线索编号">
          <span class="readonly-text">{{ props.editData.sourceClueCode || '-' }}</span>
        </ElFormItem>
        <ElFormItem
          v-if="hasOpportunitySourceRef(props.editData) && props.editData.sourceRefType === 3"
          label="关联合同"
        >
          <span class="readonly-text">
            {{
              props.editData.sourceRefName ||
              props.editData.sourceRefCode ||
              `合同 #${props.editData.sourceRefId}`
            }}
          </span>
        </ElFormItem>
        <ElFormItem
          v-if="hasOpportunitySourceRef(props.editData) && props.editData.sourceRefType === 4"
          label="关联招投标项目"
        >
          <span class="readonly-text">
            {{
              props.editData.sourceRefName ||
              props.editData.sourceRefCode ||
              `项目 #${props.editData.sourceRefId}`
            }}
          </span>
        </ElFormItem>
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
              <strong>{{ readonlyFields.ownerName || '-' }}</strong>
            </div>
            <div class="system-info-item">
              <span>负责人工号</span>
              <strong>{{ readonlyFields.ownerCode || '-' }}</strong>
            </div>
            <div class="system-info-item">
              <span>负责人所属部门</span>
              <strong>{{ readonlyFields.ownerDeptName || '-' }}</strong>
            </div>
          </div>
          <div class="system-info-grid system-info-grid--creator">
            <div class="system-info-item">
              <span>创建人</span>
              <strong>{{ readonlyFields.creatorName || '-' }}</strong>
            </div>
            <div class="system-info-item">
              <span>创建人工号</span>
              <strong>{{ readonlyFields.creatorCode || '-' }}</strong>
            </div>
            <div class="system-info-item">
              <span>创建人部门</span>
              <strong>{{ readonlyFields.creatorDeptName || '-' }}</strong>
            </div>
            <div class="system-info-item">
              <span>创建时间</span>
              <strong :class="{ 'is-pending': !readonlyFields.createTime }">{{
                readonlyFields.createTime || (props.editData ? '-' : '保存后自动生成')
              }}</strong>
            </div>
          </div>
        </div>
      </section>
    </ElForm>
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { getBusinessStatusTagStyle } from '@/utils/businessStatusTag'
  import { parseOpportunityRegion, serializeOpportunityRegion } from './regionValue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import {
    addOpportunity,
    checkOpportunityDuplicate,
    submitOpportunityDuplicateApproval,
    updateOpportunity,
    SOURCE_OPTIONS,
    sourceMap,
    LEAD_LEVEL_OPTIONS,
    OPPO_INDUSTRY_LINE_OPTIONS,
    BUSINESS_TYPE_OPTIONS,
    createSupportFields,
    createCompactFields,
    stageTagMap,
    type Opportunity
  } from '@/api/opportunity'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import { getUserList } from '@/api/organization'
  import { useUserStore } from '@/store/modules/user'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import type { CustomerAttachment } from '@/api/customer'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { OPPORTUNITY_ENTRY_HIDDEN_CODES } from '@/views/opportunity/opportunityFormConfig'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import SupportProjectFields from './SupportProjectFields.vue'
  import CompactProjectFields from './CompactProjectFields.vue'
  import {
    hasOpportunitySourceClue,
    sourceClueDisplay,
    hasOpportunitySourceRef
  } from '@/views/opportunity/components/opportunityTrace'

  defineOptions({ name: 'OpportunityInfoEdit' })

  const props = defineProps<{ editData?: Opportunity | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Opportunity): void }>()

  // 编辑由线索转化来的商机：来源只读，不进下拉（下拉不含线索转化，会显示裸值或被要求重选）
  const isClueSource = computed(() => props.editData?.source === 5)

  interface DeptNode {
    id: number
    name: string
    children?: DeptNode[]
  }

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const fixedFormRef = ref<FormInstance>()
  const submitting = ref(false)
  const customerTree = ref<Customer[]>([])
  const readonlyFields = reactive({
    ownerName: '',
    ownerCode: '',
    ownerDeptName: '',
    creatorName: '',
    creatorCode: '',
    creatorDeptName: '',
    createTime: ''
  })
  const userStore = useUserStore()

  // 项目类型本地镜像：引擎渲染 businessTypes，值经 field-change/loaded 同步至此，驱动固定分区联动显隐
  const businessTypes = ref<number[]>([])
  // 附加键：随 model 提交但不由配置字段录入（名称回显）
  const extra = reactive({ customerName: '' })
  // 固定分区数据模型：项目类型专属字段组
  const fixedModel = reactive({
    supportFields: createSupportFields(),
    compactFields: createCompactFields()
  })

  // 注入编码枚举选项：source/leadLevel/businessTypes 为编码对象，industryLine 为名称字符串
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    source: SOURCE_OPTIONS,
    leadLevel: LEAD_LEVEL_OPTIONS,
    businessTypes: BUSINESS_TYPE_OPTIONS,
    industryLine: OPPO_INDUSTRY_LINE_OPTIONS
  }))
  // 固定分区动态校验：专属字段组必填仅在对应项目类型勾选时生效，避免隐藏字段拦截提交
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

  /** 字段值变化联动：项目类型变更时同步本地镜像并重置未勾选类型的字段组，避免残留脏数据 */
  function onFieldChange(dictCode: string, value: unknown) {
    if (dictCode === 'businessTypes') {
      const types = Array.isArray(value) ? (value as number[]) : []
      businessTypes.value = types
      if (!types.includes(1)) fixedModel.supportFields = createSupportFields()
      if (!types.includes(2)) fixedModel.compactFields = createCompactFields()
    }
  }

  /** 选中客户时写回 id 并同步客户名称，供列表展示 */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    extra.customerName = findInTree(customerTree.value as DeptNode[], id) || ''
  }

  /** 在树（含 children）中按 id 查找节点名称 */
  function findInTree(tree: DeptNode[], id: number | null): string {
    if (id == null) return ''
    for (const node of tree) {
      if (node.id === id) return node.name
      if (node.children) {
        const sub = findInTree(node.children, id)
        if (sub) return sub
      }
    }
    return ''
  }
  /** 加载客户树 */
  async function loadCustomerTree() {
    try {
      const { data } = await getCustomerTree()
      customerTree.value = data || []
    } catch (error: any) {
      ElMessage.warning(error.message || '客户列表加载失败')
      customerTree.value = []
    }
  }

  /** 加载客户树（独立于配置加载） */
  async function loadBaseData() {
    await loadCustomerTree()
  }

  /** 读取当前登录人的人员档案，给新增表单展示只读负责人/创建人及工号 */
  async function loadReadonlyFields() {
    if (props.editData) return
    try {
      const { data } = await getUserList({ page: 1, pageSize: 1000 })
      const currentId = userStore.info?.id
      const currentName = String(
        userStore.info?.nickName || userStore.info?.name || userStore.info?.username || ''
      ).trim()
      const candidate = (data?.list || []).find(
        (item: any) => (currentId != null && item.id === currentId) || item.name === currentName
      )
      const current = candidate || (data?.list || []).find((item: any) => item.status === 1)
      if (!props.editData && current) {
        readonlyFields.ownerName = current.name || ''
        readonlyFields.ownerCode = current.code || ''
        readonlyFields.ownerDeptName = current.department?.name || current.departmentName || ''
        readonlyFields.creatorName = current.name || ''
        readonlyFields.creatorCode = current.code || ''
        readonlyFields.creatorDeptName = current.department?.name || current.departmentName || ''
        runtimeRef.value?.setModel({ ownerDeptName: readonlyFields.ownerDeptName })
      }
    } catch {
      // 只读展示失败时保留空值，不影响提交；服务端仍按当前登录人落库
    }
  }

  /** 运行时配置加载完成：回填 editData → model/extra/固定分区，或为新增设默认值 */
  function onLoaded() {
    const d = props.editData
    if (d) {
      runtimeRef.value?.setModel({
        name: d.name,
        customerId: d.customerId,
        contactName: d.contactName || '',
        contactPhone: d.contactPhone || '',
        contactAddress: d.contactAddress || '',
        customerGrade: d.customerGrade || '',
        detail: d.detail || '',
        attachments: d.attachments || [],
        businessRegion: parseOpportunityRegion(d.businessRegion),
        budget: d.budget,
        businessTypes: Array.isArray(d.businessTypes) ? [...d.businessTypes] : [],
        industryLine: d.industryLine || '',
        relatedTenderUrl: d.relatedTenderUrl || '',
        source: d.source ?? 4,
        leadLevel: d.leadLevel || '',
        ownerDeptName: d.ownerDeptName || ''
      })
      businessTypes.value = Array.isArray(d.businessTypes) ? [...d.businessTypes] : []
      extra.customerName = d.customerName || ''
      readonlyFields.ownerName = d.ownerName || ''
      readonlyFields.ownerCode = d.ownerCode || ''
      readonlyFields.ownerDeptName = d.ownerDeptName || ''
      readonlyFields.creatorName = d.creatorName || ''
      readonlyFields.creatorCode = d.creatorCode || ''
      readonlyFields.creatorDeptName = (d as any).creatorDeptName || (d as any).creatorDept || ''
      readonlyFields.createTime = d.createTime || ''
      fixedModel.supportFields = { ...createSupportFields(), ...(d.supportFields || {}) }
      fixedModel.compactFields = { ...createCompactFields(), ...(d.compactFields || {}) }
    } else {
      // 新增：显式重置全部配置字段，避免同实例从编辑态切回新增态残留旧值；来源默认其他(4)
      runtimeRef.value?.setModel({
        name: '',
        customerId: null,
        contactName: '',
        contactPhone: '',
        contactAddress: '',
        customerGrade: '',
        detail: '',
        attachments: [],
        businessRegion: [],
        budget: undefined,
        businessTypes: [],
        industryLine: '',
        relatedTenderUrl: '',
        source: 4,
        leadLevel: '',
        ownerDeptName: readonlyFields.ownerDeptName
      })
      businessTypes.value = []
    }
  }
  /** 重置固定分区与本地镜像（配置字段模型由引擎按配置重建） */
  function resetForm() {
    fixedFormRef.value?.resetFields()
    businessTypes.value = []
    fixedModel.supportFields = createSupportFields()
    fixedModel.compactFields = createCompactFields()
    extra.customerName = ''
    readonlyFields.ownerName = ''
    readonlyFields.ownerCode = ''
    readonlyFields.ownerDeptName = ''
    readonlyFields.creatorName = ''
    readonlyFields.creatorCode = ''
    readonlyFields.creatorDeptName = ''
    readonlyFields.createTime = ''
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    // 配置字段校验 + 固定分区校验（专属字段组）
    const engineValid = await runtimeRef.value?.validate()
    let fixedValid = true
    try {
      await fixedFormRef.value?.validate()
    } catch {
      fixedValid = false
    }
    // 项目类型新增态必填：位置层不设必填，此处补校验放开老商机编辑
    const model = runtimeRef.value?.getModel() || {}
    const types = Array.isArray(model.businessTypes) ? (model.businessTypes as number[]) : []
    if (!props.editData && types.length === 0) {
      ElMessage.warning('请选择项目类型')
      return false
    }
    if (!engineValid || !fixedValid) return false

    try {
      submitting.value = true
      const payload: any = {
        ...model,
        businessRegion: serializeOpportunityRegion(model.businessRegion),
        customerName: extra.customerName,
        supportFields: fixedModel.supportFields,
        compactFields: fixedModel.compactFields
      }
      delete payload.ownerDeptName
      let saved: Opportunity
      if (props.editData && props.editData.id) {
        // 编辑态不提供指定负责人控件，不写入负责人字段，避免覆盖清空原负责人
        const editPayload = { ...payload, id: props.editData.id }
        const { data } = await updateOpportunity(editPayload)
        saved =
          data && typeof data === 'object'
            ? (data as Opportunity)
            : (editPayload as unknown as Opportunity)
        ElMessage.success('更新成功')
      } else {
        // 新增：不传负责人（服务端按分配规则确定）；创建人由服务端取当前登录人，不由前端传
        const createPayload = { ...payload }
        const { data: duplicates } = await checkOpportunityDuplicate({
          customerId: createPayload.customerId ?? null,
          contactName: String(createPayload.contactName || '')
        })
        if (duplicates?.length) {
          const details = duplicates
            .map(
              (item) =>
                `「${item.name || item.code || '-'}」：${item.ownerName || '公海池'}（${item.deptName || '未分配部门'}）`
            )
            .join('\n')
          try {
            await ElMessageBox.confirm(
              `检测到相同所属客户和联系人姓名的商机：\n${details}\n\n当前已有上述人员在跟进，是否继续创建？继续创建需领导审批通过后生效。`,
              '商机重复提示',
              { type: 'warning', confirmButtonText: '继续创建', cancelButtonText: '取消' }
            )
          } catch (error) {
            if (error !== 'cancel' && error !== 'close') throw error
            return false
          }
          await submitOpportunityDuplicateApproval(createPayload, duplicates)
          ElMessage.success('已提交重复商机创建审批')
          emit('success', createPayload as unknown as Opportunity)
          return true
        }
        const { data } = await addOpportunity(createPayload)
        saved =
          data && typeof data === 'object'
            ? (data as Opportunity)
            : (createPayload as unknown as Opportunity)
        ElMessage.success('新增商机成功')
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  // editData 变化时重载基础数据并触发引擎重新加载配置（onLoaded 负责回填）
  watch(
    () => props.editData,
    () => {
      resetForm()
      loadBaseData()
      loadReadonlyFields()
      runtimeRef.value?.reload()
    },
    { immediate: true }
  )

  defineExpose({ submit, submitting, resetForm })
</script>

<style lang="scss" scoped>
  .opportunity-info-edit {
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

  .trace-section {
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

  @media (max-width: 900px) {
    .system-info-grid--owner,
    .system-info-grid--creator {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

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

  // 编辑态只读字段文本，与可编辑控件视觉区分
  .readonly-text {
    color: var(--el-text-color-regular);
  }
</style>
