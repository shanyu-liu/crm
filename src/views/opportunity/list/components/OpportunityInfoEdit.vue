<!-- 商机基本信息编辑表单：新增/编辑共用字段主体，通过 ref 暴露 submit() 供父级调用 -->
<template>
  <ElForm ref="formRef" :model="form" :rules="formRules" label-width="110px">
    <ElFormItem label="商机名称" prop="name">
      <ElInput v-model="form.name" placeholder="请输入商机名称" maxlength="100" />
    </ElFormItem>
    <ElFormItem label="客户名称" prop="customerId">
      <ElTreeSelect
        v-model="form.customerId"
        :data="customerTree"
        :props="{ label: 'name' }"
        node-key="id"
        placeholder="请选择客户"
        clearable
        check-strictly
        :render-after-expand="false"
        style="width: 100%"
        @change="handleCustomerChange"
      />
    </ElFormItem>
    <ElFormItem label="预算(万元)" prop="budget">
      <ElInputNumber
        v-model="form.budget"
        :min="0"
        :precision="2"
        placeholder="万元"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="预计签约时间" prop="expectedCloseDate">
      <ElDatePicker
        v-model="form.expectedCloseDate"
        type="date"
        placeholder="请选择日期"
        value-format="YYYY-MM-DD"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="项目性质" prop="projectType">
      <ElSelect v-model="form.projectType" placeholder="请选择项目性质" style="width: 100%">
        <ElOption label="新建" :value="1" />
        <ElOption label="续约" :value="2" />
        <ElOption label="扩容" :value="3" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="项目类型" prop="businessTypes">
      <ElSelect
        v-model="form.businessTypes"
        multiple
        collapse-tags
        collapse-tags-tooltip
        placeholder="请选择项目类型（可多选）"
        style="width: 100%"
        @change="handleBusinessTypesChange"
      >
        <ElOption
          v-for="o in BUSINESS_TYPE_OPTIONS"
          :key="o.value"
          :label="o.label"
          :value="o.value"
        />
      </ElSelect>
    </ElFormItem>
    <!-- 支撑型专属字段组：项目类型含「支撑型项目」时联动显示 -->
    <SupportProjectFields v-if="form.businessTypes.includes(1)" v-model="form.supportFields" />
    <!-- 紧密型专属字段组：项目类型含「紧密型项目」时联动显示 -->
    <CompactProjectFields v-if="form.businessTypes.includes(2)" v-model="form.compactFields" />
    <ElFormItem label="商机来源" prop="source">
      <ElSelect v-model="form.source" placeholder="请选择商机来源" style="width: 100%">
        <ElOption v-for="s in SOURCE_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="项目周期">
      <ElInputNumber v-model="form.projectCycle" :min="0" placeholder="月" style="width: 100%" />
    </ElFormItem>
    <!-- 指定负责人：选填，指定他人后商机进入其待分配清单，留空则归属创建人本人 -->
    <ElFormItem v-if="!props.editData" label="指定负责人">
      <ElSelect
        v-model="form.ownerId"
        filterable
        clearable
        placeholder="留空则归属自己，指定他人后由其二次分配"
        style="width: 100%"
        @change="handleOwnerChange"
      >
        <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="人员配置">
      <ElInput
        v-model="form.staffRequirement"
        type="textarea"
        :rows="2"
        maxlength="500"
        placeholder="说明人员需求"
      />
    </ElFormItem>
    <ElFormItem label="商机描述">
      <ElInput
        v-model="form.description"
        type="textarea"
        :rows="3"
        maxlength="1000"
        placeholder="请输入商机描述"
      />
    </ElFormItem>
    <!-- 编辑态只读展示：负责人/状态/下次跟进由分配、调整状态、跟进记录等专门流程管理，创建人不可改 -->
    <template v-if="props.editData">
      <ElFormItem label="负责人">
        <span class="readonly-text">{{ props.editData.ownerName || '公海池' }}</span>
      </ElFormItem>
      <ElFormItem label="创建人">
        <span class="readonly-text">{{ props.editData.creatorName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="商机状态">
        <ElTag :type="stageTagMap[props.editData.stage]?.tagType" size="small" disable-transitions>
          {{ stageTagMap[props.editData.stage]?.label }}
        </ElTag>
      </ElFormItem>
      <ElFormItem label="下次跟进">
        <span class="readonly-text">{{ props.editData.nextFollowTime || '-' }}</span>
      </ElFormItem>
    </template>
  </ElForm>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addOpportunity,
    updateOpportunity,
    SOURCE_OPTIONS,
    BUSINESS_TYPE_OPTIONS,
    createSupportFields,
    createCompactFields,
    stageTagMap,
    type Opportunity
  } from '@/api/opportunity'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import { getUserList } from '@/api/organization'
  import { useUserStore } from '@/store/modules/user'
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

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const customerTree = ref<Customer[]>([])
  const userOptions = ref<UserOption[]>([])

  const initialForm = () => ({
    id: undefined as number | undefined,
    name: '',
    customerId: null as number | null,
    customerName: '',
    budget: undefined as number | undefined,
    expectedCloseDate: '',
    projectType: 1,
    // 项目类型（多选）：1支撑型 2紧密型，默认空
    businessTypes: [] as number[],
    // 支撑型/紧密型专属字段组，始终初始化对象，按 businessTypes 决定是否展示与校验
    supportFields: createSupportFields(),
    compactFields: createCompactFields(),
    // 商机来源：新增默认手动录入(2)，编辑态回填原值
    source: 2,
    projectCycle: undefined as number | undefined,
    staffRequirement: '',
    description: '',
    // 指定负责人：选填，留空则归属创建人本人
    ownerId: null as number | null,
    ownerName: ''
  })
  const form = reactive(initialForm())

  // 动态校验规则：专属字段组的必填仅在对应项目类型被勾选时生效，避免隐藏字段拦截提交
  const formRules = computed<FormRules>(() => {
    const rules: FormRules = {
      name: [
        { required: true, message: '请输入商机名称', trigger: 'blur' },
        { min: 2, max: 100, message: '商机名称长度为2-100个字符', trigger: 'blur' }
      ],
      customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
      budget: [{ required: true, message: '请输入预算', trigger: 'blur' }],
      expectedCloseDate: [{ required: true, message: '请选择预计签约时间', trigger: 'change' }],
      projectType: [{ required: true, message: '请选择项目性质', trigger: 'change' }]
    }
    // 项目类型仅新增态必填；编辑态放开，避免拦截历史无该字段的老商机
    if (!props.editData) {
      rules.businessTypes = [{ required: true, message: '请选择项目类型', trigger: 'change' }]
    }
    if (form.businessTypes.includes(1)) {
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
    if (form.businessTypes.includes(2)) {
      rules['compactFields.subcontractTypes'] = [
        { required: true, message: '请选择工程分包类型', trigger: 'change' }
      ]
      rules['compactFields.economicResponsibility'] = [
        { required: true, message: '请选择经济责任承担方', trigger: 'change' }
      ]
    }
    return rules
  })

  /** 切换项目类型：取消勾选某类型时重置对应字段组，避免残留脏数据被提交 */
  function handleBusinessTypesChange(types: number[]) {
    if (!types.includes(1)) form.supportFields = createSupportFields()
    if (!types.includes(2)) form.compactFields = createCompactFields()
  }

  /** 初始化：加载客户树与人员选项，有编辑数据则回填，否则重置 */
  async function init() {
    await Promise.all([loadCustomerTree(), loadUsers()])
    if (props.editData) fillForm(props.editData)
    else resetForm()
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

  /** 选中负责人时同步姓名，供提交与列表展示 */
  function handleOwnerChange(id: number | null) {
    form.ownerName = userOptions.value.find((u) => u.id === id)?.name || ''
  }

  async function loadCustomerTree() {
    try {
      const { data } = await getCustomerTree()
      customerTree.value = data || []
    } catch (error: any) {
      ElMessage.warning(error.message || '客户列表加载失败')
      customerTree.value = []
    }
  }

  function fillForm(data: Opportunity) {
    Object.assign(form, {
      id: data.id,
      name: data.name,
      customerId: data.customerId,
      customerName: data.customerName,
      budget: data.budget,
      expectedCloseDate: data.expectedCloseDate,
      projectType: data.projectType,
      // 项目类型与专属字段组：老数据缺省时兜底为空数组/默认对象
      businessTypes: Array.isArray(data.businessTypes) ? [...data.businessTypes] : [],
      supportFields: { ...createSupportFields(), ...(data.supportFields || {}) },
      compactFields: { ...createCompactFields(), ...(data.compactFields || {}) },
      source: data.source ?? 2,
      projectCycle: data.projectCycle ?? undefined,
      staffRequirement: data.staffRequirement,
      description: data.description
    })
  }

  /** 选中客户时同步客户名称，供列表展示 */
  function handleCustomerChange(id: number | null) {
    form.customerName = findCustomer(customerTree.value, id)?.name || ''
  }

  function findCustomer(tree: Customer[], id: number | null): Customer | undefined {
    if (!id) return undefined
    for (const node of tree) {
      if (node.id === id) return node
      if (node.children) {
        const sub = findCustomer(node.children, id)
        if (sub) return sub
      }
    }
    return undefined
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    try {
      await formRef.value?.validate()
      submitting.value = true
      const payload = { ...form }
      let saved: Opportunity
      if (props.editData && form.id) {
        // 编辑态不提供指定负责人控件，剔除表单默认的负责人字段，避免覆盖清空原负责人
        const editPayload = { ...payload, id: form.id }
        delete (editPayload as Partial<typeof editPayload>).ownerId
        delete (editPayload as Partial<typeof editPayload>).ownerName
        const { data } = await updateOpportunity(editPayload)
        saved =
          data && typeof data === 'object'
            ? (data as Opportunity)
            : (editPayload as unknown as Opportunity)
        ElMessage.success('更新成功')
      } else {
        // 新增时带上创建人（当前登录用户），负责人为选填的指定人
        const createPayload = {
          ...payload,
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

  watch(() => props.editData, init, { immediate: true })

  defineExpose({ submit, submitting, resetForm })
</script>

<style lang="scss" scoped>
  // 编辑态只读字段文本，与可编辑控件视觉区分
  .readonly-text {
    color: var(--el-text-color-regular);
  }
</style>
