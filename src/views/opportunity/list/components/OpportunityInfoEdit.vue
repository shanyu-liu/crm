<!-- 商机基本信息编辑表单：新增/编辑共用。基本信息区由「页面字段编排」配置驱动渲染，
     编码枚举经 extraOptions 注入、客户单位/分配部门经字段插槽自定义树选择并同步名称；
     项目类型联动的支撑型/紧密型字段组、指定负责人、编辑态只读信息为固定分区。
     通过 ref 暴露 submit()，对外契约不变。 -->
<template>
  <div class="opportunity-info-edit">
    <!-- 基本信息：配置驱动 -->
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="opportunity"
      sub-page="opportunity_detail"
      sub-module="basic_info"
      label-width="110px"
      :extra-options="extraOptions"
      @field-change="onFieldChange"
      @loaded="onLoaded"
    >
      <!-- 客户单位：客户树选择，同步客户名称 -->
      <template #field:customerId="{ value, set }">
        <ElTreeSelect filterable
          :model-value="value as number | null"
          :data="customerTree"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择客户单位"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="onCustomerChange($event, set)"
        />
      </template>

      <!-- 分配部门：部门树选择，同步部门名称 -->
      <template #field:deptId="{ value, set }">
        <ElTreeSelect filterable
          :model-value="value as number | null"
          :data="deptTree"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择分配部门"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="onDeptChange($event, set)"
        />
      </template>
    </DynamicFormRuntime>

    <!-- 项目类型联动字段组 + 指定负责人 + 编辑态只读信息：固定分区（非配置字段） -->
    <ElForm ref="fixedFormRef" :model="fixedModel" :rules="fixedRules" label-width="110px">
      <!-- 支撑型专属字段组：项目类型含「支撑型项目」时联动显示 -->
      <SupportProjectFields v-if="businessTypes.includes(1)" v-model="fixedModel.supportFields" />
      <!-- 紧密型专属字段组：项目类型含「紧密型项目」时联动显示 -->
      <CompactProjectFields v-if="businessTypes.includes(2)" v-model="fixedModel.compactFields" />
      <!-- 指定负责人：仅新增态，选填，指定他人后商机进入其待分配清单，留空则归属创建人本人 -->
      <ElFormItem v-if="!props.editData" label="指定负责人">
        <ElSelect fit-input-width
          v-model="fixedModel.ownerId"
          filterable
          clearable
          placeholder="留空则归属自己，指定他人后由其二次分配"
          style="width: 100%"
          @change="handleOwnerChange"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
        </ElSelect>
      </ElFormItem>
      <!-- 编辑态只读展示：负责人/状态/下次跟进由分配、调整状态、跟进记录等专门流程管理 -->
      <template v-if="props.editData">
        <ElFormItem label="负责人">
          <span class="readonly-text">{{ props.editData.ownerName || '公海池' }}</span>
        </ElFormItem>
        <ElFormItem label="创建人">
          <span class="readonly-text">{{ props.editData.creatorName || '-' }}</span>
        </ElFormItem>
        <ElFormItem label="商机状态">
          <ElTag
            :type="stageTagMap[props.editData.stage]?.tagType"
            size="small"
            disable-transitions
          >
            {{ stageTagMap[props.editData.stage]?.label }}
          </ElTag>
        </ElFormItem>
        <ElFormItem label="下次跟进">
          <span class="readonly-text">{{ props.editData.nextFollowTime || '-' }}</span>
        </ElFormItem>
      </template>
    </ElForm>
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addOpportunity,
    updateOpportunity,
    SOURCE_OPTIONS,
    LEAD_LEVEL_OPTIONS,
    OPPO_INDUSTRY_LINE_OPTIONS,
    BUSINESS_TYPE_OPTIONS,
    createSupportFields,
    createCompactFields,
    stageTagMap,
    type Opportunity
  } from '@/api/opportunity'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import { getUserList, getDepartmentTree } from '@/api/organization'
  import { useUserStore } from '@/store/modules/user'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import SupportProjectFields from './SupportProjectFields.vue'
  import CompactProjectFields from './CompactProjectFields.vue'

  defineOptions({ name: 'OpportunityInfoEdit' })

  const props = defineProps<{ editData?: Opportunity | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Opportunity): void }>()

  const userStore = useUserStore()

  interface UserOption {
    id: number
    name: string
  }
  interface DeptNode {
    id: number
    name: string
    children?: DeptNode[]
  }

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const fixedFormRef = ref<FormInstance>()
  const submitting = ref(false)
  const customerTree = ref<Customer[]>([])
  const userOptions = ref<UserOption[]>([])
  const deptTree = ref<DeptNode[]>([])

  // 项目类型本地镜像：引擎渲染 businessTypes，值经 field-change/loaded 同步至此，驱动固定分区联动显隐
  const businessTypes = ref<number[]>([])
  // 附加键：随 model 提交但不由配置字段录入（名称回显、负责人）
  const extra = reactive({ customerName: '', deptName: '', ownerName: '' })
  // 固定分区数据模型：项目类型专属字段组 + 指定负责人
  const fixedModel = reactive({
    supportFields: createSupportFields(),
    compactFields: createCompactFields(),
    ownerId: null as number | null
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
        { required: true, message: '请选择人力资源服务类型', trigger: 'change' }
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
        { required: true, message: '请选择工程分包类型', trigger: 'change' }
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

  /** 选中分配部门时写回 id 并同步部门名称，供提交与展示 */
  function onDeptChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    extra.deptName = findInTree(deptTree.value, id) || ''
  }

  /** 选中指定负责人时同步姓名，供提交与列表展示 */
  function handleOwnerChange(id: number | null) {
    extra.ownerName = userOptions.value.find((u) => u.id === id)?.name || ''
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

  /** 加载分配部门树 */
  async function loadDeptTree() {
    try {
      const { data } = await getDepartmentTree()
      deptTree.value = (data || []) as DeptNode[]
    } catch {
      deptTree.value = []
    }
  }

  /** 加载可指定的负责人选项 */
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 100 })
      userOptions.value = (data?.list || []).map((u: any) => ({ id: u.id, name: u.name }))
    } catch {
      userOptions.value = []
    }
  }

  /** 加载客户树、部门树、人员选项（独立于配置加载） */
  async function loadBaseData() {
    await Promise.all([loadCustomerTree(), loadDeptTree(), loadUsers()])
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
        businessRegion: d.businessRegion || '',
        budget: d.budget,
        businessTypes: Array.isArray(d.businessTypes) ? [...d.businessTypes] : [],
        industryLine: d.industryLine || '',
        relatedTenderUrl: d.relatedTenderUrl || '',
        source: d.source ?? 4,
        leadLevel: d.leadLevel || '',
        deptId: d.deptId ?? null,
        leadObtainDate: d.leadObtainDate || ''
      })
      businessTypes.value = Array.isArray(d.businessTypes) ? [...d.businessTypes] : []
      extra.customerName = d.customerName || ''
      extra.deptName = d.deptName || ''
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
        businessRegion: '',
        budget: undefined,
        businessTypes: [],
        industryLine: '',
        relatedTenderUrl: '',
        source: 4,
        leadLevel: '',
        deptId: null,
        leadObtainDate: ''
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
    fixedModel.ownerId = null
    extra.customerName = ''
    extra.deptName = ''
    extra.ownerName = ''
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
        customerName: extra.customerName,
        deptName: extra.deptName,
        supportFields: fixedModel.supportFields,
        compactFields: fixedModel.compactFields
      }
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
        // 新增：带上创建人（当前登录用户）与选填的指定负责人
        const createPayload = {
          ...payload,
          ownerId: fixedModel.ownerId,
          ownerName: extra.ownerName,
          creatorId: userStore.getUserInfo.id ?? null,
          creatorName: userStore.getUserInfo.name || ''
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
  }
  // 编辑态只读字段文本，与可编辑控件视觉区分
  .readonly-text {
    color: var(--el-text-color-regular);
  }
</style>


