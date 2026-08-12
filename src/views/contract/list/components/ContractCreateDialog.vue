<!-- 新增合同弹窗：本页面弹出起拟合同，支持无合同/有合同/批量三种起拟方式，提交后保存草稿或送审 -->
<template>
  <ElDialog
    v-model="visible"
    title="新增合同"
    width="900px"
    top="6vh"
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <div class="create-body">
      <!-- 起拟方式选择 -->
      <div class="mode-bar">
        <span class="mode-label">起拟方式</span>
        <ElRadioGroup v-model="mode" @change="onModeChange">
          <ElRadioButton value="blank">无合同报备</ElRadioButton>
          <ElRadioButton value="existing">有合同起拟</ElRadioButton>
          <ElRadioButton value="batch">批量起拟</ElRadioButton>
        </ElRadioGroup>
      </div>

      <!-- 无合同报备：必须关联一条已通过的无合同报备审批，方可提交合同审批 -->
      <BlankDraftApprovalSelector
        v-if="mode === 'blank'"
        v-model="blankApprovalId"
        :approved-list="approvedBlankList"
        @go-apply="goApply"
      />

      <!-- 无合同报备起拟：填写合同预计签订时间，用于后续到期提醒补齐正式合同 -->
      <div v-if="mode === 'blank'" class="expected-sign-row">
        <span class="es-label">合同预计签订时间</span>
        <ElDatePicker
          v-model="form.expectedSignDate"
          type="date"
          placeholder="请选择合同预计签订时间"
          value-format="YYYY-MM-DD"
          style="width: 260px"
        />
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
              <ElSelect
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
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { Document, Download } from '@element-plus/icons-vue'
  import { useRouter } from 'vue-router'
  import { addContract, getContractList, type Contract } from '@/api/contract'
  import { submitApproval } from '@/api/contractFlow'
  import {
    getApprovedBlankDraftList,
    type BlankDraftApproval
  } from '@/api/blankDraftApproval'
  import { getCustomerTree, type Customer } from '@/api/customer'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import DeliveryInfoForm from '@/views/contract/draft/components/DeliveryInfoForm.vue'
  import type { DeliveryFormData } from '@/views/contract/draft/components/deliveryInfoSchema'
  import BlankDraftApprovalSelector from '@/views/contract/components/BlankDraftApprovalSelector.vue'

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

  const router = useRouter()
  const mode = ref<'blank' | 'existing' | 'batch'>('blank')
  const batchFileName = ref('')

  // 无合同报备关联的「无合同报备审批」
  const blankApprovalId = ref<number | undefined>(undefined)
  const approvedBlankList = ref<BlankDraftApproval[]>([])

  const formRef = ref<FormInstance>()
  const deliveryFormRef = ref<InstanceType<typeof DeliveryInfoForm>>()
  const deliveryInfo = ref<DeliveryFormData>({})
  const saving = ref(false)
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
    terms: '',
    // 无合同报备起拟时填写，用于后续到期提醒补齐正式合同
    expectedSignDate: ''
  })
  const form = reactive(initialForm())

  // 切换交付业务类别时清空交付信息，避免残留另一类别脏数据
  watch(
    () => form.deliveryCategory,
    () => {
      deliveryInfo.value = {}
    }
  )

  // 选中已通过的无合同报备后，自动带出该报备承诺的合同预计签订时间
  watch(blankApprovalId, (id) => {
    if (!id) return
    const matched = approvedBlankList.value.find((a) => a.id === id)
    if (matched?.expectedSignDate) form.expectedSignDate = matched.expectedSignDate
  })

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
      const [custRes, bidRes, contractRes, blankRes] = await Promise.all([
        getCustomerTree(),
        getBiddingList({ page: 1, pageSize: 200 }),
        getContractList({ contractType: 1, page: 1, pageSize: 200 }),
        getApprovedBlankDraftList()
      ])
      customerTree.value = custRes.data || []
      biddingOptions.value = bidRes.data?.list || []
      frameContracts.value = contractRes.data?.list || []
      approvedBlankList.value = blankRes.data || []
    } catch {
      // 选项加载失败不阻断填写
    }
  }

  // 跳转到无合同报备审批管理页发起审批
  function goApply() {
    visible.value = false
    router.push('/contract/blank-draft-approval')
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
      // 无合同报备提交审批前，必须关联审批并填写合同预计签订时间
      if (action === 'submit' && mode.value === 'blank') {
        if (!blankApprovalId.value) {
          ElMessage.warning('请先关联已通过的无合同报备审批，方可提交合同审批')
          return
        }
        if (!form.expectedSignDate) {
          ElMessage.warning('请填写合同预计签订时间')
          return
        }
      }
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
        parentId: form.parentId ?? null,
        amount: form.amount,
        signDate: form.dateRange[0] || '',
        effectiveDate: form.dateRange[0] || '',
        expiryDate: form.dateRange[1] || '',
        legalReview: form.legalReview,
        terms: form.terms,
        deliveryCategory: form.deliveryCategory,
        deliveryInfo: { ...deliveryInfo.value },
        // 无合同报备起拟携带合同预计签订时间，供后续到期提醒
        expectedSignDate: mode.value === 'blank' ? form.expectedSignDate : undefined,
        // 持久化起拟方式：blank 无合同报备（初始未签订），existing 有合同起拟（已签订）
        draftMode: mode.value === 'blank' ? 'blank' : 'existing'
      }
      const res: any = await addContract(payload)
      const newId = res?.data?.id
      if (action === 'submit' && newId) {
        await submitApproval(newId, {
          legalReview: form.legalReview,
          // 携带起拟方式与无合同报备关联的审批 ID，供服务端强制校验
          draftMode: mode.value,
          blankDraftApprovalId: mode.value === 'blank' ? blankApprovalId.value : undefined,
          // 无合同报备携带合同预计签订时间，服务端据此生成补齐合同到期提醒
          expectedSignDate: mode.value === 'blank' ? form.expectedSignDate : undefined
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
    mode.value = 'blank'
    batchFileName.value = ''
    blankApprovalId.value = undefined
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

  .expected-sign-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;

    .es-label {
      font-size: 14px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      white-space: nowrap;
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
