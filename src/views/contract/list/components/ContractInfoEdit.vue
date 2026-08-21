<!-- 合同基本信息编辑表单：合同详情内就地编辑。基本信息区由「页面字段编排」配置驱动渲染，
     编码枚举经 extraOptions 注入、客户/招投标/日期区间/毛利率经字段插槽自定义；
     关联主合同（条件字段）、交付信息（随类别联动）为固定分区。通过 ref 暴露 submit()，契约不变。 -->
<template>
  <div class="contract-info-edit">
    <!-- 基本信息：配置驱动（含「合同基本信息」「金额与周期」两分节容器） -->
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_detail"
      sub-module="basic_info"
      label-width="130px"
      :extra-options="extraOptions"
      @field-change="onFieldChange"
      @loaded="onLoaded"
    >
      <!-- 客户名称：客户树选择，同步客户名称 -->
      <template #field:customerId="{ value, set }">
        <ElTreeSelect filterable
          :model-value="value as number | null"
          :data="customerTree"
          :props="{ label: 'name' }"
          node-key="id"
          placeholder="请选择客户"
          clearable
          check-strictly
          :render-after-expand="false"
          style="width: 100%"
          @update:model-value="onCustomerChange($event, set)"
        />
      </template>

      <!-- 签订主体：我方签订主体下拉，同步主体名称 -->
      <template #field:signSubjectId="{ value, set }">
        <ElSelect fit-input-width
          :model-value="value as number | undefined"
          placeholder="请选择我方合同主体"
          filterable
          clearable
          style="width: 100%"
          @update:model-value="onSignSubjectChange($event, set)"
        >
          <ElOption
            v-for="s in signSubjectOptions"
            :key="s.id"
            :label="s.subjectName"
            :value="s.id"
          />
        </ElSelect>
      </template>

      <!-- 关联招投标项目：可选扁平下拉 -->
      <template #field:biddingId="{ value, set }">
        <ElSelect fit-input-width
          :model-value="value as number | undefined"
          placeholder="请选择项目（可选）"
          filterable
          clearable
          style="width: 100%"
          @update:model-value="set($event)"
        >
          <ElOption v-for="b in biddingOptions" :key="b.id" :label="b.name" :value="b.id" />
        </ElSelect>
      </template>

      <!-- 开始-结束日期：日期区间选择 -->
      <template #field:dateRange="{ value, set }">
        <ElDatePicker
          :model-value="value as string[]"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          style="width: 100%"
          @update:model-value="set($event)"
        />
      </template>

      <!-- 预估毛利率：由金额与毛利自动计算，只读 -->
      <template #field:grossProfitRate>
        <ElInput :model-value="grossProfitRate" readonly placeholder="自动计算" />
      </template>
    </DynamicFormRuntime>

    <!-- 关联主合同：子合同/备忘录才需要，条件字段走固定分区 -->
    <ElForm
      v-if="isSubContract"
      ref="fixedFormRef"
      :model="fixedModel"
      :rules="fixedRules"
      label-width="130px"
    >
      <ElFormItem label="关联主合同" prop="parentId">
        <ElSelect fit-input-width
          v-model="fixedModel.parentId"
          placeholder="请选择框架合同"
          filterable
          style="width: 100%"
        >
          <ElOption
            v-for="c in frameContracts"
            :key="c.id"
            :label="`${c.code} ${c.name}`"
            :value="c.id"
          />
        </ElSelect>
      </ElFormItem>
    </ElForm>

    <!-- 交付信息：随交付业务类别取值动态展开对应表单（固定分区） -->
    <DeliveryInfoForm
      v-if="deliveryCategory"
      ref="deliveryFormRef"
      :category="deliveryCategory"
      v-model="deliveryInfo"
    />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch, nextTick } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { updateContract, getContractList, type Contract } from '@/api/contract'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import { getContractSubjectList, type ContractSubject } from '@/api/contractSubject'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import DeliveryInfoForm from '@/views/contract/draft/components/DeliveryInfoForm.vue'
  import type { DeliveryFormData } from '@/views/contract/draft/components/deliveryInfoSchema'

  defineOptions({ name: 'ContractInfoEdit' })

  // 合同类型枚举（与合同起拟页一致）
  const CONTRACT_TYPES: Record<number, string> = {
    1: '框架合同',
    2: '商务合同',
    3: '战略合同',
    4: '常规合同',
    5: '子合同',
    6: '备忘录',
    7: '终止合同'
  }
  // 各编码枚举下拉选项（value≠label 或含固定枚举，经 extraOptions 注入引擎）
  const CONTRACT_TYPE_OPTIONS: FieldOption[] = Object.entries(CONTRACT_TYPES).map(
    ([val, label]) => ({ label, value: Number(val) })
  )
  const RENEW_FLAG_OPTIONS: FieldOption[] = [
    { label: '新签', value: '新签' },
    { label: '续签', value: '续签' }
  ]
  const RENEW_MODE_OPTIONS: FieldOption[] = [
    { label: '无', value: '无' },
    { label: '一次性合同', value: '一次性合同' },
    { label: '自动顺延一次', value: '自动顺延一次' }
  ]
  const DELIVERY_CATEGORY_OPTIONS: FieldOption[] = [
    { label: '支撑型/自营型', value: '支撑型/自营型' },
    { label: '紧密型', value: '紧密型' }
  ]
  const YES_NO_OPTIONS: FieldOption[] = [
    { label: '是', value: '是' },
    { label: '否', value: '否' }
  ]

  const props = defineProps<{ editData: Contract | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Contract): void }>()

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const fixedFormRef = ref<FormInstance>()
  const deliveryFormRef = ref<InstanceType<typeof DeliveryInfoForm>>()
  const deliveryInfo = ref<DeliveryFormData>({})
  const submitting = ref(false)
  const customerTree = ref<Customer[]>([])
  const biddingOptions = ref<Bidding[]>([])
  const frameContracts = ref<Contract[]>([])
  // 我方签订主体选项（仅启用状态，来自合同主体配置）
  const signSubjectOptions = ref<ContractSubject[]>([])

  // 本地镜像：引擎渲染这些字段，值经 field-change/loaded 同步至此，驱动条件显隐/联动/计算
  const contractType = ref<number | undefined>(undefined)
  const deliveryCategory = ref('')
  const amount = ref<number | undefined>(undefined)
  const grossProfit = ref<number | undefined>(undefined)
  // 附加键：随 model 提交但不由配置字段录入（客户名称、签订主体名称）
  const extra = reactive({ customerName: '', signSubjectName: '' })
  const fixedModel = reactive({ parentId: undefined as number | undefined })

  // 注入编码枚举选项
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    contractType: CONTRACT_TYPE_OPTIONS,
    renewFlag: RENEW_FLAG_OPTIONS,
    renewMode: RENEW_MODE_OPTIONS,
    deliveryCategory: DELIVERY_CATEGORY_OPTIONS,
    archiveOriginal: YES_NO_OPTIONS
  }))

  // 子合同/备忘录需关联主合同
  const isSubContract = computed(() => contractType.value === 5 || contractType.value === 6)
  // 预估毛利率自动计算
  const grossProfitRate = computed(() => {
    if (!amount.value || !grossProfit.value) return ''
    return `${((grossProfit.value / amount.value) * 100).toFixed(2)}%`
  })
  // 固定分区校验：子合同/备忘录必须关联主合同
  const fixedRules = computed<FormRules>(() => ({
    parentId: [{ required: true, message: '子合同/备忘录必须关联主合同', trigger: 'change' }]
  }))

  /** 字段值变化联动：同步本地镜像，驱动条件显隐/毛利率计算/交付信息清空 */
  function onFieldChange(dictCode: string, value: unknown) {
    if (dictCode === 'contractType') {
      contractType.value = value as number | undefined
    } else if (dictCode === 'amount') {
      amount.value = value as number | undefined
    } else if (dictCode === 'grossProfit') {
      grossProfit.value = value as number | undefined
    } else if (dictCode === 'deliveryCategory') {
      // 切换交付业务类别时清空交付信息，避免残留另一类别脏数据
      deliveryCategory.value = (value as string) || ''
      deliveryInfo.value = {}
    }
  }

  /** 选中客户时写回 id 并同步客户名称，供提交与展示 */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    extra.customerName = findCustomer(customerTree.value, id)?.name || ''
  }

  /** 选中签订主体时写回 id 并冗余记录主体名称，供提交与展示 */
  function onSignSubjectChange(id: number | undefined, set: (v: unknown) => void) {
    set(id)
    extra.signSubjectName = signSubjectOptions.value.find((s) => s.id === id)?.subjectName || ''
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

  /** 加载客户树、招投标项目、框架合同选项 */
  async function loadOptions() {
    try {
      const [custRes, bidRes, contractRes, subjectRes] = await Promise.all([
        getCustomerTree(),
        getBiddingList({ page: 1, pageSize: 200 }),
        getContractList({ contractType: 1, page: 1, pageSize: 200 }),
        // 仅拉取启用状态的合同主体作为签订主体候选
        getContractSubjectList({ status: 1, page: 1, pageSize: 200 })
      ])
      customerTree.value = custRes.data || []
      biddingOptions.value = bidRes.data?.list || []
      frameContracts.value = contractRes.data?.list || []
      signSubjectOptions.value = subjectRes.data?.list || []
    } catch {
      // 选项加载失败不阻断填写
    }
  }
  /** 运行时配置加载完成：回填 editData → model/镜像/交付信息（合同仅编辑态） */
  async function onLoaded() {
    const d = props.editData
    if (!d) return
    const range = [d.effectiveDate || d.signDate || '', d.expiryDate || '']
    runtimeRef.value?.setModel({
      contractType: d.contractType,
      name: d.name,
      renewFlag: d.renewFlag || '新签',
      customerId: d.customerId,
      signSubjectId: d.signSubjectId ?? undefined,
      biddingId: d.biddingId ?? undefined,
      amount: d.amount,
      grossProfit: d.grossProfit,
      renewMode: d.renewMode || '无',
      dateRange: range,
      deliveryCategory: d.deliveryCategory || '',
      archiveOriginal: d.archiveOriginal || '否',
      legalReview: !!d.legalReview,
      terms: d.terms || ''
    })
    // 同步本地镜像
    contractType.value = d.contractType
    amount.value = d.amount
    grossProfit.value = d.grossProfit
    deliveryCategory.value = d.deliveryCategory || ''
    extra.customerName = d.customerName || ''
    extra.signSubjectName = d.signSubjectName || ''
    fixedModel.parentId = d.parentId ?? undefined
    // 交付信息需等 deliveryCategory 镜像稳定后再回填，避免被联动清空逻辑覆盖
    await nextTick()
    deliveryInfo.value = { ...(d.deliveryInfo || {}) }
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true（合同仅编辑态） */
  async function submit(): Promise<boolean> {
    if (!props.editData) return false
    const engineValid = await runtimeRef.value?.validate()
    if (!engineValid) return false
    // 子合同/备忘录才校验关联主合同
    if (isSubContract.value) {
      let fixedValid = true
      try {
        await fixedFormRef.value?.validate()
      } catch {
        fixedValid = false
      }
      if (!fixedValid) return false
    }
    const deliveryValid = await deliveryFormRef.value?.validate()
    if (deliveryValid === false) return false
    try {
      submitting.value = true
      // model 承载配置字段值（Contract 字段 + 表单用 dateRange），断言以复原强类型
      const model = (runtimeRef.value?.getModel() || {}) as Partial<Contract> & {
        dateRange?: string[]
      }
      const range = model.dateRange || []
      const payload = {
        id: props.editData.id,
        contractType: model.contractType,
        name: model.name,
        renewFlag: model.renewFlag,
        customerId: model.customerId,
        customerName: extra.customerName,
        signSubjectId: model.signSubjectId ?? null,
        signSubjectName: extra.signSubjectName,
        parentId: isSubContract.value ? (fixedModel.parentId ?? null) : null,
        biddingId: model.biddingId ?? null,
        amount: model.amount,
        grossProfit: model.grossProfit,
        renewMode: model.renewMode,
        signDate: range[0] || '',
        effectiveDate: range[0] || '',
        expiryDate: range[1] || '',
        deliveryCategory: model.deliveryCategory,
        archiveOriginal: model.archiveOriginal,
        legalReview: model.legalReview,
        terms: model.terms,
        deliveryInfo: { ...deliveryInfo.value }
      }
      const { data } = await updateContract(payload)
      const saved =
        data && typeof data === 'object'
          ? (data as Contract)
          : ({ ...props.editData, ...payload } as unknown as Contract)
      ElMessage.success('合同修改成功')
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  // editData 变化时重载选项并触发引擎重新加载配置（onLoaded 负责回填）
  watch(
    () => props.editData,
    async () => {
      await loadOptions()
      runtimeRef.value?.reload()
    },
    { immediate: true }
  )

  defineExpose({ submit, submitting })
</script>

<style lang="scss" scoped>
  .contract-info-edit {
    max-width: 900px;
  }
</style>


