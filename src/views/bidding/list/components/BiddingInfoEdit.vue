<!-- 招投标基本信息编辑表单：新增/编辑共用字段主体，已投标及之后(SUBMITTED_STATUSES)关键字段冻结，通过 ref 暴露 submit() -->
<template>
  <ElForm ref="formRef" :model="form" :rules="formRules" label-width="120px">
    <ElFormItem label="项目名称" prop="name">
      <ElInput v-model="form.name" placeholder="请输入项目名称" maxlength="100" />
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
    <ElFormItem label="招标单位" prop="bidUnit">
      <ElInput v-model="form.bidUnit" placeholder="实际发布招标的单位" maxlength="100" />
    </ElFormItem>
    <!-- 投标状态仅编辑时可调整，新建统一为待立项；结果终态只能经开标结果登记变更，此处禁用 -->
    <ElFormItem v-if="isEditing" label="投标状态" prop="status">
      <ElSelect
        v-model="form.status"
        :disabled="frozen"
        placeholder="请选择投标状态"
        style="width: 100%"
      >
        <ElOption
          v-for="s in PROCESS_STATUS_OPTIONS"
          :key="s.value"
          :label="s.label"
          :value="s.value"
        />
      </ElSelect>
      <div
        v-if="isResultStatus"
        style="font-size: 12px; color: var(--el-text-color-secondary); line-height: 1.5"
      >
        已进入开标结果态，如需调整请前往「开标结果」重新登记
      </div>
      <div
        v-else-if="frozen"
        style="font-size: 12px; color: var(--el-text-color-secondary); line-height: 1.5"
      >
        已投标后不可退回投标前阶段，如需登记开标结果请前往「开标结果」
      </div>
    </ElFormItem>
    <ElFormItem label="项目预算(万元)">
      <ElInputNumber
        v-model="form.budget"
        :min="0"
        :precision="2"
        placeholder="万元"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="投标截止时间" prop="bidDeadline">
      <ElDatePicker
        v-model="form.bidDeadline"
        type="datetime"
        placeholder="请选择投标截止时间"
        value-format="YYYY-MM-DD HH:mm:ss"
        :disabled="frozen"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="开标时间">
      <ElDatePicker
        v-model="form.openTime"
        type="datetime"
        placeholder="请选择开标时间"
        value-format="YYYY-MM-DD HH:mm:ss"
        :disabled="frozen"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="项目类型">
      <ElSelect v-model="form.projectType" placeholder="请选择项目类型" style="width: 100%">
        <ElOption v-for="t in PROJECT_TYPE_OPTIONS" :key="t" :label="t" :value="t" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="客户大类">
      <ElInput v-model="form.customerCategory" placeholder="请输入客户大类" maxlength="50" />
    </ElFormItem>
    <ElFormItem label="项目所在区域">
      <ElInput v-model="form.region" placeholder="请输入项目所在区域" maxlength="50" />
    </ElFormItem>
    <ElFormItem label="市场负责人">
      <ElInput v-model="form.marketOwner" placeholder="请输入市场负责人" maxlength="50" />
    </ElFormItem>
    <ElFormItem label="招标公告发布时间">
      <ElDatePicker
        v-model="form.announceTime"
        type="date"
        placeholder="请选择招标公告发布时间"
        value-format="YYYY-MM-DD"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="项目描述">
      <ElInput
        v-model="form.description"
        type="textarea"
        :rows="3"
        maxlength="2000"
        placeholder="请输入项目描述"
      />
    </ElFormItem>
  </ElForm>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addBidding, updateBidding, type Bidding } from '@/api/bidding'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import {
    PROCESS_STATUS_OPTIONS,
    PROJECT_TYPE_OPTIONS,
    SUBMITTED_STATUSES,
    RESULT_STATUSES
  } from '../constants'

  defineOptions({ name: 'BiddingInfoEdit' })

  // prefill：由商机转化立项时携带的预填信息（含来源商机 ID 及可编辑字段初值）
  interface BiddingPrefill {
    opportunityId: number
    name?: string
    customerId?: number | null
    customerName?: string
    budget?: number | null
    description?: string
  }

  const props = defineProps<{ editData?: Bidding | null; prefill?: BiddingPrefill | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Bidding): void }>()

  // 来源商机 ID：新建且来自商机转化时携带，提交时透传给后端标记立项来源
  const opportunityId = ref<number | null>(null)

  const isEditing = computed(() => !!props.editData)
  // 已投标及之后关键字段冻结
  const frozen = computed(
    () => !!props.editData && SUBMITTED_STATUSES.includes(props.editData.status as any)
  )
  // 已进入开标结果终态：状态下拉禁用，结果只能经开标结果登记(ResultForm)变更
  const isResultStatus = computed(
    () => !!props.editData && RESULT_STATUSES.includes(props.editData.status as any)
  )
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const customerTree = ref<Customer[]>([])

  const initialForm = () => ({
    id: undefined as number | undefined,
    name: '',
    customerId: null as number | null,
    customerName: '',
    bidUnit: '',
    status: '待立项',
    budget: undefined as number | undefined,
    bidDeadline: '',
    openTime: '',
    projectType: '其他',
    customerCategory: '',
    region: '',
    marketOwner: '',
    announceTime: '',
    description: ''
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    name: [
      { required: true, message: '请输入项目名称', trigger: 'blur' },
      { min: 2, max: 100, message: '项目名称长度为2-100个字符', trigger: 'blur' }
    ],
    customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
    bidUnit: [{ required: true, message: '请输入招标单位', trigger: 'blur' }],
    bidDeadline: [{ required: true, message: '请选择投标截止时间', trigger: 'change' }]
  }

  /** 初始化：加载客户树，回填或重置 */
  async function init() {
    await loadCustomerTree()
    if (props.editData) {
      opportunityId.value = null
      fillForm(props.editData)
    } else {
      resetForm()
      if (props.prefill) applyPrefill(props.prefill)
    }
  }

  /** 应用商机转化预填：回填可编辑字段并记录来源商机 ID */
  function applyPrefill(data: BiddingPrefill) {
    opportunityId.value = data.opportunityId
    Object.assign(form, {
      name: data.name || '',
      customerId: data.customerId ?? null,
      customerName: data.customerName || '',
      budget: data.budget ?? undefined,
      description: data.description || ''
    })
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

  function fillForm(data: Bidding) {
    Object.assign(form, {
      id: data.id,
      name: data.name,
      customerId: data.customerId,
      customerName: data.customerName,
      bidUnit: data.bidUnit,
      status: data.status,
      budget: data.budget ?? undefined,
      bidDeadline: data.bidDeadline,
      openTime: data.openTime || '',
      projectType: data.projectType || '其他',
      customerCategory: data.customerCategory || '',
      region: data.region || '',
      marketOwner: data.marketOwner || '',
      announceTime: data.announceTime || '',
      description: data.description
    })
  }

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
      let saved: Bidding
      if (props.editData && form.id) {
        const { data } = await updateBidding({ ...payload, id: form.id })
        saved =
          data && typeof data === 'object'
            ? (data as Bidding)
            : ({ ...payload, id: form.id } as unknown as Bidding)
        ElMessage.success('更新成功')
      } else {
        // 来自商机转化立项时带上 opportunityId，后端据此标记为「商机转化」并回写商机
        const addPayload = opportunityId.value
          ? { ...payload, opportunityId: opportunityId.value }
          : payload
        const { data } = await addBidding(addPayload)
        saved =
          data && typeof data === 'object'
            ? (data as Bidding)
            : (addPayload as unknown as Bidding)
        ElMessage.success('新增招投标项目成功')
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

  watch([() => props.editData, () => props.prefill], init, { immediate: true })

  defineExpose({ submit, submitting, resetForm })
</script>
