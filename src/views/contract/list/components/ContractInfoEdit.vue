<!-- 合同基本信息编辑表单：合同详情内就地编辑，复用交付信息动态表单，通过 ref 暴露 submit() -->
<template>
  <div class="contract-info-edit">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="130px">
      <ElDivider content-position="left">合同基本信息</ElDivider>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="合同类型" prop="contractType">
            <ElSelect v-model="form.contractType" placeholder="请选择合同类型" style="width: 100%">
              <ElOption
                v-for="(label, val) in CONTRACT_TYPES"
                :key="val"
                :label="label"
                :value="Number(val)"
              />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="合同名称" prop="name">
            <ElInput v-model="form.name" maxlength="100" placeholder="请输入合同名称（2-100字）" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="合同新续" prop="renewFlag">
            <ElSelect v-model="form.renewFlag" placeholder="请选择" style="width: 100%">
              <ElOption label="新签" value="新签" />
              <ElOption label="续签" value="续签" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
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
              @change="onCustomerChange"
            />
          </ElFormItem>
        </ElCol>
        <ElCol v-if="isSubContract" :span="12">
          <ElFormItem label="关联主合同" prop="parentId">
            <ElSelect
              v-model="form.parentId"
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
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="关联招投标项目">
            <ElSelect
              v-model="form.biddingId"
              placeholder="请选择项目（可选）"
              filterable
              clearable
              style="width: 100%"
            >
              <ElOption v-for="b in biddingOptions" :key="b.id" :label="b.name" :value="b.id" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElDivider content-position="left">金额与周期</ElDivider>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="合同金额(万元)" prop="amount">
            <ElInputNumber
              v-model="form.amount"
              :min="0"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="预估毛利(万元)" prop="grossProfit">
            <ElInputNumber
              v-model="form.grossProfit"
              :min="0"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="预估毛利率">
            <ElInput :model-value="grossProfitRate" readonly placeholder="自动计算" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="续签方式" prop="renewMode">
            <ElSelect v-model="form.renewMode" placeholder="请选择续签方式" style="width: 100%">
              <ElOption label="无" value="无" />
              <ElOption label="一次性合同" value="一次性合同" />
              <ElOption label="自动顺延一次" value="自动顺延一次" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="开始-结束日期" prop="dateRange">
            <ElDatePicker
              v-model="form.dateRange"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="交付业务类别" prop="deliveryCategory">
            <ElSelect
              v-model="form.deliveryCategory"
              placeholder="请选择交付业务类别"
              style="width: 100%"
            >
              <ElOption label="支撑型/自营型" value="支撑型/自营型" />
              <ElOption label="紧密型" value="紧密型" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="是否原件归档" prop="archiveOriginal">
            <ElSelect v-model="form.archiveOriginal" placeholder="请选择" style="width: 100%">
              <ElOption label="是" value="是" />
              <ElOption label="否" value="否" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="需法务审核">
            <ElSwitch v-model="form.legalReview" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="24">
          <ElFormItem label="技术标准服务要求">
            <ElInput
              v-model="form.terms"
              type="textarea"
              :rows="2"
              maxlength="2000"
              placeholder="选填合同内容技术标准服务要求"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>

    <!-- 交付信息：随交付业务类别取值动态展开对应表单 -->
    <DeliveryInfoForm
      v-if="form.deliveryCategory"
      ref="deliveryFormRef"
      :category="form.deliveryCategory"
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

  const props = defineProps<{ editData: Contract | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Contract): void }>()

  const formRef = ref<FormInstance>()
  const deliveryFormRef = ref<InstanceType<typeof DeliveryInfoForm>>()
  const deliveryInfo = ref<DeliveryFormData>({})
  const submitting = ref(false)
  const customerTree = ref<Customer[]>([])
  const biddingOptions = ref<Bidding[]>([])
  const frameContracts = ref<Contract[]>([])

  const initialForm = () => ({
    contractType: undefined as number | undefined,
    name: '',
    renewFlag: '新签',
    customerId: null as number | null,
    customerName: '',
    parentId: undefined as number | undefined,
    biddingId: undefined as number | undefined,
    amount: undefined as number | undefined,
    grossProfit: undefined as number | undefined,
    renewMode: '无',
    dateRange: [] as string[],
    deliveryCategory: '',
    archiveOriginal: '否',
    legalReview: false,
    terms: ''
  })
  const form = reactive(initialForm())

  // 切换交付业务类别时清空交付信息，避免残留另一类别脏数据
  watch(
    () => form.deliveryCategory,
    () => {
      deliveryInfo.value = {}
    }
  )

  // 子合同/备忘录需关联主合同
  const isSubContract = computed(() => form.contractType === 5 || form.contractType === 6)
  // 预估毛利率自动计算
  const grossProfitRate = computed(() => {
    if (!form.amount || !form.grossProfit) return ''
    return `${((form.grossProfit / form.amount) * 100).toFixed(2)}%`
  })

  const rules: FormRules = {
    contractType: [{ required: true, message: '请选择合同类型', trigger: 'change' }],
    name: [{ required: true, message: '请输入合同名称', trigger: 'blur' }],
    renewFlag: [{ required: true, message: '请选择合同新续', trigger: 'change' }],
    customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
    parentId: [
      {
        validator: (_r, value, cb) => {
          if (isSubContract.value && !value) cb(new Error('子合同/备忘录必须关联主合同'))
          else cb()
        },
        trigger: 'change'
      }
    ],
    amount: [{ required: true, message: '请输入合同金额', trigger: 'blur' }],
    grossProfit: [{ required: true, message: '请输入预估毛利', trigger: 'blur' }],
    renewMode: [{ required: true, message: '请选择续签方式', trigger: 'change' }],
    dateRange: [{ required: true, message: '请选择开始-结束日期', trigger: 'change' }],
    deliveryCategory: [{ required: true, message: '请选择交付业务类别', trigger: 'change' }],
    archiveOriginal: [{ required: true, message: '请选择是否原件归档', trigger: 'change' }]
  }

  async function loadOptions() {
    try {
      const [custRes, bidRes, contractRes] = await Promise.all([
        getCustomerTree(),
        getBiddingList({ page: 1, pageSize: 200 }),
        getContractList({ contractType: 1, page: 1, pageSize: 200 })
      ])
      customerTree.value = custRes.data || []
      biddingOptions.value = bidRes.data?.list || []
      frameContracts.value = contractRes.data?.list || []
    } catch {
      // 选项加载失败不阻断填写
    }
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
  function onCustomerChange(id: number | null) {
    form.customerName = findCustomer(customerTree.value, id)?.name || ''
  }

  /** 回填合同信息（含交付信息） */
  async function fillForm(data: Contract) {
    Object.assign(form, {
      contractType: data.contractType,
      name: data.name,
      renewFlag: data.renewFlag || '新签',
      customerId: data.customerId,
      customerName: data.customerName,
      parentId: data.parentId ?? undefined,
      biddingId: data.biddingId ?? undefined,
      amount: data.amount,
      grossProfit: data.grossProfit,
      renewMode: data.renewMode || '无',
      dateRange: [data.effectiveDate || data.signDate || '', data.expiryDate || ''],
      deliveryCategory: data.deliveryCategory || '',
      archiveOriginal: data.archiveOriginal || '否',
      legalReview: !!data.legalReview,
      terms: data.terms || ''
    })
    // 交付信息需等 category 变更监听（清空逻辑）执行后再回填，否则会被清空
    await nextTick()
    deliveryInfo.value = { ...(data.deliveryInfo || {}) }
  }

  /** 初始化：加载选项并回填 */
  async function init() {
    await loadOptions()
    if (props.editData) fillForm(props.editData)
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    if (!props.editData) return false
    try {
      await formRef.value?.validate()
      const deliveryValid = await deliveryFormRef.value?.validate()
      if (deliveryValid === false) return false
      submitting.value = true
      const payload = {
        id: props.editData.id,
        contractType: form.contractType,
        name: form.name,
        renewFlag: form.renewFlag,
        customerId: form.customerId,
        customerName: form.customerName,
        parentId: form.parentId ?? null,
        biddingId: form.biddingId ?? null,
        amount: form.amount,
        grossProfit: form.grossProfit,
        renewMode: form.renewMode,
        signDate: form.dateRange[0] || '',
        effectiveDate: form.dateRange[0] || '',
        expiryDate: form.dateRange[1] || '',
        deliveryCategory: form.deliveryCategory,
        archiveOriginal: form.archiveOriginal,
        legalReview: form.legalReview,
        terms: form.terms,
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

  watch(() => props.editData, init, { immediate: true })

  defineExpose({ submit, submitting })
</script>

<style lang="scss" scoped>
  .contract-info-edit {
    max-width: 900px;
  }
</style>
