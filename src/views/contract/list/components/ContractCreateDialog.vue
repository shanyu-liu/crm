<!-- 新增合同弹窗：本页面弹出起拟合同，支持无合同/有合同/批量三种起拟方式，提交后保存草稿或送审 -->
<template>
  <ElDrawer
    v-model="visible"
    title="新增合同"
    size="960px"
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <div class="create-body">
      <!-- 起拟方式选择 -->
      <div class="mode-bar">
        <span class="mode-label">起拟方式</span>
        <ElRadioGroup v-model="mode" @change="onModeChange">
          <ElRadioButton value="existing">有合同起拟</ElRadioButton>
          <ElRadioButton value="batch">批量起拟</ElRadioButton>
        </ElRadioGroup>
      </div>

      <!-- 批量起拟 -->
      <div v-if="mode === 'batch'" class="batch-row">
        <ElAlert
          type="info"
          :closable="false"
          show-icon
          title="下载模板后批量导入合同信息，导入完成后进入收入合同管理集中维护"
        />
        <div class="batch-actions">
          <ElButton :icon="Download" @click="downloadTemplate">下载导入模板</ElButton>
          <ElInput
            v-model="batchFileName"
            placeholder="请输入导入文件名（Excel）"
            clearable
            style="max-width: 320px"
          >
            <template #prepend
              ><ElIcon><Document /></ElIcon
            ></template>
          </ElInput>
          <ElButton type="primary" :disabled="!batchFileName.trim()" @click="runBatchImport"
            >导入</ElButton
          >
        </div>
      </div>

      <!-- 合同信息表单（无合同 / 有合同起拟共用，全部手动填写） -->
      <ElForm
        v-if="mode !== 'batch'"
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="130px"
        class="draft-form"
      >
        <ElDivider content-position="left">合同基本信息</ElDivider>
        <ElRow :gutter="20">
          <ElCol :span="12">
            <ElFormItem label="合同类型" prop="contractType">
              <ElSelect fit-input-width filterable
                v-model="form.contractType"
                placeholder="请选择合同类型"
                style="width: 100%"
              >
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
              <ElInput
                v-model="form.name"
                maxlength="100"
                placeholder="请输入合同名称（2-100字）"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="合同新续" prop="renewFlag">
              <ElSelect fit-input-width filterable v-model="form.renewFlag" placeholder="请选择" style="width: 100%">
                <ElOption label="新签" value="新签" />
                <ElOption label="续签" value="续签" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :span="12">
            <ElFormItem label="客户名称" prop="customerId">
              <ElTreeSelect filterable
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
          <ElCol :span="12">
            <ElFormItem label="我方合同主体" prop="signSubjectId">
              <ElSelect fit-input-width
                v-model="form.signSubjectId"
                placeholder="请选择我方合同主体"
                filterable
                clearable
                style="width: 100%"
                @change="onSignSubjectChange"
              >
                <ElOption
                  v-for="s in signSubjectOptions"
                  :key="s.id"
                  :label="s.subjectName"
                  :value="s.id"
                />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol v-if="isSubContract" :span="12">
            <ElFormItem label="关联主合同" prop="parentId">
              <ElSelect fit-input-width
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
              <ElSelect fit-input-width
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
              <ElSelect fit-input-width filterable v-model="form.renewMode" placeholder="请选择续签方式" style="width: 100%">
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
              <ElSelect fit-input-width filterable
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
              <ElSelect fit-input-width filterable v-model="form.archiveOriginal" placeholder="请选择" style="width: 100%">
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
        v-if="mode !== 'batch' && form.deliveryCategory"
        ref="deliveryFormRef"
        :category="form.deliveryCategory"
        v-model="deliveryInfo"
      />
    </div>

    <template #footer>
      <template v-if="mode !== 'batch'">
        <ElButton @click="visible = false">取消</ElButton>
        <ElButton :loading="saving" @click="handleSave('draft')">保存草稿</ElButton>
        <ElButton type="primary" :loading="saving" @click="handleSave('submit')"
          >保存并提交审批</ElButton
        >
      </template>
      <ElButton v-else @click="visible = false">关闭</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Document, Download } from '@element-plus/icons-vue'
  import { addContract, getContractList, type Contract } from '@/api/contract'
  import { submitApproval } from '@/api/contractFlow'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import { getContractSubjectList, type ContractSubject } from '@/api/contractSubject'
  import DeliveryInfoForm from '@/views/contract/draft/components/DeliveryInfoForm.vue'
  import type { DeliveryFormData } from '@/views/contract/draft/components/deliveryInfoSchema'

  defineOptions({ name: 'ContractCreateDialog' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) loadOptions()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  // 合同类型枚举（与 SRS 3.4.3 一致）
  const CONTRACT_TYPES: Record<number, string> = {
    1: '框架合同',
    2: '商务合同',
    3: '战略合同',
    4: '常规合同',
    5: '子合同',
    6: '备忘录',
    7: '终止合同'
  }

  const mode = ref<'existing' | 'batch'>('existing')
  const batchFileName = ref('')

  const formRef = ref<FormInstance>()
  const deliveryFormRef = ref<InstanceType<typeof DeliveryInfoForm>>()
  const deliveryInfo = ref<DeliveryFormData>({})
  const saving = ref(false)
  const customerTree = ref<Customer[]>([])
  const biddingOptions = ref<Bidding[]>([])
  const frameContracts = ref<Contract[]>([])
  // 我方签订主体选项（仅启用状态，来自合同主体配置）
  const signSubjectOptions = ref<ContractSubject[]>([])

  const initialForm = () => ({
    contractType: undefined as number | undefined,
    name: '',
    renewFlag: '新签',
    customerId: null as number | null,
    customerName: '',
    // 我方签订主体（收入合同签订时选择的我方主体）
    signSubjectId: undefined as number | undefined,
    signSubjectName: '',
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

  // 选择签订主体时冗余记录主体名称，便于提交后列表/详情直接展示
  function onSignSubjectChange(id: number | undefined) {
    form.signSubjectName = signSubjectOptions.value.find((s) => s.id === id)?.subjectName || ''
  }

  function onModeChange() {
    batchFileName.value = ''
  }

  function downloadTemplate() {
    ElMessage.info('已生成导入模板下载（原型占位）')
  }
  function runBatchImport() {
    ElMessage.success('批量导入完成，请前往收入合同管理查看')
    batchFileName.value = ''
    visible.value = false
    emit('success')
  }

  async function handleSave(action: 'draft' | 'submit') {
    try {
      await formRef.value?.validate()
      // 交付信息表单同步校验（含条件必填），任一不通过则阻断
      const deliveryValid = await deliveryFormRef.value?.validate()
      if (deliveryValid === false) return
      saving.value = true
      const payload: Partial<Contract> = {
        contractType: form.contractType,
        name: form.name,
        customerId: form.customerId,
        customerName: form.customerName,
        signSubjectId: form.signSubjectId ?? null,
        signSubjectName: form.signSubjectName,
        parentId: form.parentId ?? null,
        amount: form.amount,
        signDate: form.dateRange[0] || '',
        effectiveDate: form.dateRange[0] || '',
        expiryDate: form.dateRange[1] || '',
        legalReview: form.legalReview,
        terms: form.terms,
        deliveryCategory: form.deliveryCategory,
        deliveryInfo: { ...deliveryInfo.value },
        // 有合同起拟（已签订）
        draftMode: 'existing'
      }
      const res: any = await addContract(payload)
      const newId = res?.data?.id
      if (action === 'submit' && newId) {
        await submitApproval(newId, {
          legalReview: form.legalReview,
          draftMode: mode.value
        })
        ElMessage.success('合同已提交审批')
      } else {
        ElMessage.success('合同起拟成功，已保存草稿')
      }
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      saving.value = false
    }
  }

  // 关闭后重置表单与起拟方式，避免下次打开残留
  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
    deliveryInfo.value = {}
    mode.value = 'existing'
    batchFileName.value = ''
  }
</script>

<style lang="scss" scoped>
  .create-body {
    // 表单较长时弹窗内部滚动，避免弹窗超出视口
    max-height: 68vh;
    overflow-y: auto;
    padding-right: 4px;
  }

  .mode-bar {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;

    .mode-label {
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .batch-row {
    display: flex;
    flex-direction: column;
    gap: 12px;

    .batch-actions {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
    }
  }

  .draft-form {
    margin-top: 8px;
  }
</style>
