<!-- 合同基本信息共享表单：新建抽屉 / 详情就地编辑两处共用同一份实现。
     字段顺序与必填由「页面字段编排」（contract/contract_detail/basic_info）配置驱动，
     关联选择、只读派生项、条件字段经 #field 插槽自定义。通过 ref 暴露 collect() 产出提交负载。 -->
<template>
  <div class="contract-basic-form">
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_detail"
      sub-module="basic_info"
      label-width="140px"
      :extra-options="extraOptions"
      :hidden-codes="hiddenCodes"
      @field-change="onFieldChange"
      @loaded="onLoaded"
    >
      <!-- 上级合同：候选按合同类型挂靠表过滤，非独立类型必填 -->
      <template #field:parentId="{ value, set }">
        <ElSelect
          fit-input-width
          filterable
          clearable
          :model-value="asId(value)"
          :placeholder="parentPlaceholder"
          style="width: 100%"
          @update:model-value="set($event ?? null)"
        >
          <ElOption
            v-for="c in parentOptions"
            :key="c.id"
            :label="`${c.code} ${c.name}（${c.contractType}）`"
            :value="c.id"
          />
        </ElSelect>
      </template>

      <!-- 合同主体：我方签订主体下拉（来自合同主体配置，仅启用） -->
      <template #field:signSubjectId="{ value, set }">
        <ElSelect
          fit-input-width
          filterable
          clearable
          :model-value="asOptId(value)"
          placeholder="请选择我方合同主体"
          style="width: 100%"
          @update:model-value="onSignSubjectChange($event, set)"
        >
          <ElOption
            v-for="s in opts.signSubjectOptions.value"
            :key="s.id"
            :label="s.subjectName"
            :value="s.id"
          />
        </ElSelect>
      </template>

      <!-- 合同经办部门 / 交付部门：组织架构多选 -->
      <template #field:handlerDeptIds="{ value, set }">
        <ElTreeSelect
          :model-value="(value as number[]) || []"
          :data="opts.deptTree.value"
          :props="DEPT_PROPS"
          node-key="id"
          multiple
          filterable
          check-strictly
          clearable
          :render-after-expand="false"
          placeholder="请选择合同经办部门（可多选）"
          style="width: 100%"
          @update:model-value="set($event)"
        />
      </template>
      <template #field:deliveryDeptIds="{ value, set }">
        <ElTreeSelect
          :model-value="(value as number[]) || []"
          :data="opts.deptTree.value"
          :props="DEPT_PROPS"
          node-key="id"
          multiple
          filterable
          check-strictly
          clearable
          :render-after-expand="false"
          placeholder="请选择交付部门（可多选）"
          style="width: 100%"
          @update:model-value="set($event)"
        />
      </template>

      <!-- 合同经办人：发起人，只读 -->
      <template #field:ownerName="{ value }">
        <ElInput :model-value="(value as string) || ''" readonly />
      </template>

      <!-- 关联招投标项目：必填，「无」为合法选择（不关联）；选中项目后带出履约保证金，客户与金额为空时一并带出 -->
      <template #field:biddingId="{ value, set }">
        <ElSelect
          fit-input-width
          filterable
          clearable
          :model-value="asBiddingValue(value)"
          placeholder="请选择招投标项目"
          style="width: 100%"
          @update:model-value="onBiddingChange($event, set)"
        >
          <ElOption v-for="b in biddingChoices" :key="b.id" :label="b.name" :value="b.id" />
        </ElSelect>
      </template>

      <!-- 客户名称：客户树选择，带出上一级公司、客户所属类别，并刷新经营单元候选 -->
      <template #field:customerId="{ value, set }">
        <ElTreeSelect
          filterable
          clearable
          check-strictly
          :model-value="asId(value)"
          :data="opts.customerTree.value"
          :props="{ label: 'name' }"
          node-key="id"
          :render-after-expand="false"
          placeholder="请选择客户"
          style="width: 100%"
          @update:model-value="onCustomerChange($event ?? null, set)"
        />
      </template>

      <!-- 甲方经营单元：标签后附释义提示；候选来自所选客户的单元树（仅启用），未选客户时不可选 -->
      <template #label:businessUnitId="{ row }">
        <BusinessUnitTipLabel :text="row.dictName" />
      </template>
      <template #field:businessUnitId="{ value, set }">
        <ElTreeSelect
          filterable
          clearable
          check-strictly
          :model-value="asId(value)"
          :data="opts.businessUnitTree.value"
          :props="{ label: 'name' }"
          node-key="id"
          :render-after-expand="false"
          :placeholder="customerId ? '请选择甲方经营单元（可空）' : '请先选择客户'"
          :disabled="!customerId"
          style="width: 100%"
          @update:model-value="set($event ?? null)"
        />
      </template>

      <!-- 市场人员：从系统用户选，带出所属部门 -->
      <template #field:marketUserId="{ value, set }">
        <ElSelect
          fit-input-width
          filterable
          clearable
          :model-value="asId(value)"
          placeholder="请选择市场人员"
          style="width: 100%"
          @update:model-value="onMarketUserChange($event ?? null, set)"
        >
          <ElOption
            v-for="u in opts.marketUsers.value"
            :key="u.id"
            :label="personOptionLabel(u)"
            :value="u.id"
          />
        </ElSelect>
      </template>

      <!-- 归档人：从组织架构启用人员中下拉搜索单选，负责合同档案归档（候选与市场人员共用） -->
      <template #field:archivistId="{ value, set }">
        <ElSelect
          fit-input-width
          filterable
          clearable
          :model-value="asId(value)"
          placeholder="请选择归档人"
          style="width: 100%"
          @update:model-value="set($event ?? null)"
        >
          <ElOption
            v-for="u in opts.marketUsers.value"
            :key="u.id"
            :label="personOptionLabel(u)"
            :value="u.id"
          />
        </ElSelect>
      </template>

      <!-- 只读派生项：由所选客户/招投标/市场人员带出 -->
      <template #field:customerParentName>
        <ElInput :model-value="derived.customerParentName || '-'" readonly />
      </template>
      <template #field:customerCategory>
        <ElInput :model-value="derived.customerCategory || '-'" readonly />
      </template>
      <template #field:performanceBond>
        <ElInput :model-value="formatYuan(derived.performanceBond)" readonly />
      </template>
      <template #field:marketDeptName>
        <ElInput :model-value="derived.marketDeptName || '-'" readonly />
      </template>
      <template #field:grossProfitRate>
        <ElInput :model-value="grossProfitRate || '自动计算'" readonly />
      </template>

      <!-- 顺延月数：仅「自动顺延一次」时显示且必填 -->
      <template #field:renewMonths="{ value, set }">
        <ElInputNumber
          :model-value="asOptId(value)"
          :min="1"
          :max="120"
          :precision="0"
          :controls="false"
          placeholder="请输入顺延月数"
          style="width: 100%"
          @update:model-value="set($event ?? null)"
        />
      </template>

      <!-- 开始-结束日期：日期区间，精确到日 -->
      <template #field:dateRange="{ value, set }">
        <ElDatePicker
          :model-value="value as string[]"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          style="width: 100%"
          @update:model-value="set($event || [])"
        />
      </template>

      <!-- 附件：限图片/word/excel/pdf -->
      <template #field:attachments="{ value, set }">
        <CustomerAttachmentField
          :model-value="(value as ContractAttachment[]) || []"
          :accept="CONTRACT_ATTACHMENT_ACCEPT"
          tip="合同相关附件，可多选"
          @update:model-value="set($event)"
        />
      </template>
    </DynamicFormRuntime>

    <!-- 交付信息：随交付业务类别取值动态展开对应表单（固定分区） -->
    <DeliveryInfoForm
      v-if="deliveryCategory"
      ref="deliveryFormRef"
      v-model="deliveryInfo"
      :category="deliveryCategory"
      :customer="customerNode"
    />
  </div>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, nextTick, watch } from 'vue'
  import BusinessUnitTipLabel from '@/components/business/BusinessUnitTipLabel/index.vue'
  import type { Contract } from '@/api/contract'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import DeliveryInfoForm from '@/views/contract/draft/components/DeliveryInfoForm.vue'
  import type { DeliveryFormData } from '@/views/contract/draft/components/deliveryInfoSchema'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import { useUserStore } from '@/store/modules/user'
  import { personOptionLabel } from '@/utils/importPerson'
  import {
    CONTRACT_TYPES,
    CONTRACT_PARENT_TYPES,
    needsParentContract,
    conditionalHiddenCodes,
    FLOW_WRITEBACK_CODES,
    calcGrossProfitRate,
    formatYuan,
    RENEW_MODES,
    DELIVERY_CATEGORIES,
    CONTRACT_ATTACHMENT_ACCEPT,
    DYING_PENDING_ACTIONS,
    type ContractType
  } from '@/config/contractRules'
  import { useContractFormOptions, findInTree } from './useContractFormOptions'
  import { toFormModel, toPayload, type ContractFormModel } from './contractFormModel'
  import { buildBiddingChoices, NO_BIDDING_VALUE } from './contractBiddingOptions'

  defineOptions({ name: 'ContractBasicForm' })

  type ContractAttachment = { name: string; size: number }

  const props = defineProps<{
    /** 编辑/回填数据；新建传 null（可传部分字段作预填，如 OCR 识别结果） */
    editData?: Partial<Contract> | null
  }>()

  // 编码枚举：value 即中文值，经 extraOptions 注入引擎
  const toOptions = (list: readonly string[]): FieldOption[] =>
    list.map((v) => ({ label: v, value: v }))
  const extraOptions: Record<string, FieldOption[]> = {
    contractType: toOptions(CONTRACT_TYPES),
    renewFlag: toOptions(['新签', '续签']),
    renewMode: toOptions(RENEW_MODES),
    deliveryCategory: toOptions(DELIVERY_CATEGORIES)
  }
  const DEPT_PROPS = { label: 'name', children: 'children' }
  // 插槽 value 为 unknown：模板里写 `as number | null` 会被 eslint 误判为 Vue2 过滤器，故收窄在脚本里做
  const asId = (v: unknown) => (typeof v === 'number' ? v : null)
  const asOptId = (v: unknown) => (typeof v === 'number' ? v : undefined)
  // 关联招投标项目取值：项目 id 或「无」哨兵值，其余（未选）为 null
  const asBiddingValue = (v: unknown) => (v === NO_BIDDING_VALUE ? NO_BIDDING_VALUE : asId(v))

  const userStore = useUserStore()
  const opts = useContractFormOptions()
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const deliveryFormRef = ref<InstanceType<typeof DeliveryInfoForm>>()
  const deliveryInfo = ref<DeliveryFormData>({})

  // 本地镜像：值经 field-change/loaded 同步，驱动条件显隐、联动与计算
  const contractType = ref('')
  const renewMode = ref('')
  const deliveryCategory = ref('')
  const amount = ref<number | null>(null)
  const grossProfit = ref<number | null>(null)
  const customerId = ref<number | null>(null)
  // 随 id 一并提交的名称，以及只读派生展示项
  const extra = reactive({ customerName: '', signSubjectName: '', ownerId: 0, ownerName: '' })
  const derived = reactive({
    customerParentName: '',
    customerCategory: '',
    performanceBond: 0,
    marketDeptName: ''
  })
  // 流程回写字段（FLOW_WRITEBACK_CODES）表单内不展示；与只读详情共用同一编排位置，故在此隐藏而非删编排

  // 条件字段显隐（与只读详情共用 conditionalHiddenCodes 判据）
  const hiddenCodes = computed(() => [
    ...FLOW_WRITEBACK_CODES,
    ...conditionalHiddenCodes(contractType.value, renewMode.value)
  ])
  // 上级合同候选：按当前类型的挂靠表过滤，排除自身
  const allowedParentTypes = computed<string[]>(
    () => CONTRACT_PARENT_TYPES[contractType.value as ContractType] || []
  )
  // 作废/终止审批中的上级合同即将失效，不再作为候选；编辑时已挂靠的原上级合同保留，避免回显成裸 id
  const parentOptions = computed(() =>
    opts.parentCandidates.value.filter(
      (c) =>
        allowedParentTypes.value.includes(c.contractType) &&
        c.id !== props.editData?.id &&
        (!DYING_PENDING_ACTIONS.includes(c.pendingAction || '') ||
          c.id === props.editData?.parentId)
    )
  )
  const parentPlaceholder = computed(() =>
    allowedParentTypes.value.length
      ? `请选择关联的${allowedParentTypes.value.join('/')}`
      : '请先选择合同类型'
  )
  // 所选客户档案：紧密型交付信息据其所属类别显隐「非国企单位信息」组并带出该组字段
  const customerNode = computed(() => findInTree(opts.customerTree.value, customerId.value) ?? null) // 毛利率 = 毛利 / 总金额，保留 2 位小数，只读
  const grossProfitRate = computed(() => calcGrossProfitRate(amount.value, grossProfit.value))

  /** 字段值变化联动：同步本地镜像，并清理随源字段失效的值 */
  function onFieldChange(dictCode: string, value: unknown, model: Record<string, unknown>) {
    if (dictCode === 'contractType') {
      contractType.value = (value as string) || ''
      // 换类型后已选上级合同可能不再合法（如订单只能挂框架合同），不合法即清掉
      const parent = opts.parentCandidates.value.find((c) => c.id === model.parentId)
      if (parent && !allowedParentTypes.value.includes(parent.contractType)) {
        runtimeRef.value?.setField('parentId', null)
      }
      if (!needsParentContract(contractType.value)) runtimeRef.value?.setField('parentId', null)
    } else if (dictCode === 'renewMode') {
      renewMode.value = (value as string) || ''
      if (renewMode.value !== '自动顺延一次') runtimeRef.value?.setField('renewMonths', null)
    } else if (dictCode === 'amount') {
      amount.value = (value as number) ?? null
    } else if (dictCode === 'grossProfit') {
      grossProfit.value = (value as number) ?? null
    } else if (dictCode === 'deliveryCategory') {
      // 切换交付业务类别时清空交付信息，避免残留另一类别脏数据
      deliveryCategory.value = (value as string) || ''
      deliveryInfo.value = {}
    }
  }

  /** 选中签订主体：冗余记录主体名称 */
  function onSignSubjectChange(id: number | undefined, set: (v: unknown) => void) {
    set(id ?? null)
    extra.signSubjectName =
      opts.signSubjectOptions.value.find((s) => s.id === id)?.subjectName || ''
  }

  /** 选中招投标项目：带出该项目的履约保证金合计 */
  // 项目下拉：只列已中标项目；编辑存量合同时原关联项目若非已中标，仍补回一项保证回显
  const biddingChoices = computed(() =>
    buildBiddingChoices(
      opts.biddingOptions.value,
      props.editData?.biddingId,
      props.editData?.biddingName
    )
  )

  async function onBiddingChange(id: number | string | null, set: (v: unknown) => void) {
    // 「无」以哨兵值写入模型，使必填校验通过；提交时由 toPayload 转回 null
    const biddingId = typeof id === 'number' ? id : null
    set(id === NO_BIDDING_VALUE ? NO_BIDDING_VALUE : biddingId)
    fillFromBidding(biddingId)
    derived.performanceBond = await opts.sumPerformanceBond(biddingId, props.editData?.id ?? null)
  }

  /**
   * 选中已中标项目：客户、合同金额为空时带出（不覆盖已填值）。
   * 金额取实际中标金额，未落定取中标金额；招投标单位万元 → 合同单位元
   */
  function fillFromBidding(id: number | null) {
    const b = opts.biddingOptions.value.find((x) => x.id === id)
    if (!b) return
    if (customerId.value == null && b.customerId != null) {
      runtimeRef.value?.setField('customerId', b.customerId)
      applyCustomer(b.customerId)
      runtimeRef.value?.setField('businessUnitId', null)
      opts.loadBusinessUnitTree(b.customerId)
    }
    const win = b.actualWinAmount ?? b.winAmount
    if (amount.value == null && win != null) {
      const yuan = Math.round(Number(win) * 10000)
      runtimeRef.value?.setField('amount', yuan)
      amount.value = yuan
    }
  }

  /** 按客户 id 刷新客户名称与只读派生项 */
  function applyCustomer(id: number | null) {
    const node = findInTree(opts.customerTree.value, id)
    customerId.value = id
    extra.customerName = node?.name || ''
    derived.customerParentName =
      node?.parentName || findInTree(opts.customerTree.value, node?.parentId)?.name || ''
    derived.customerCategory = node?.category || ''
  }

  /** 选中客户：带出上一级公司/所属类别，并重置经营单元（单元归属在客户之下） */
  function onCustomerChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    applyCustomer(id)
    runtimeRef.value?.setField('businessUnitId', null)
    opts.loadBusinessUnitTree(id)
  }

  /** 选中市场人员：带出其所属部门 */
  function onMarketUserChange(id: number | null, set: (v: unknown) => void) {
    set(id)
    derived.marketDeptName = opts.marketUsers.value.find((u) => u.id === id)?.departmentName || ''
  }

  // 候选数据只拉一次；回填前须等它就绪，否则客户树为空时派生项取不到
  const optionsReady = opts.loadOptions()

  /** 把合同数据回填进表单（新建默认值 / 编辑回显） */
  async function fill(d: Partial<Contract>) {
    await optionsReady
    extra.ownerId = d.ownerId ?? userStore.info.id ?? 0
    extra.ownerName =
      d.ownerName || userStore.info.name || userStore.info.nickName || userStore.info.username || ''
    extra.signSubjectName = d.signSubjectName || ''
    runtimeRef.value?.setModel(toFormModel(d, extra.ownerName))
    // 已落库合同未关联项目（biddingId=null）即当初选了「无」，回显为「无」；新建/预填保持未选，须用户自行选择
    if (d.id != null && d.biddingId == null)
      runtimeRef.value?.setField('biddingId', NO_BIDDING_VALUE)
    contractType.value = d.contractType || ''
    renewMode.value = d.renewMode || '无'
    amount.value = d.amount ?? null
    grossProfit.value = d.grossProfit ?? null
    deliveryCategory.value = d.deliveryCategory || ''
    applyCustomer(d.customerId ?? null)
    opts.loadBusinessUnitTree(d.customerId ?? null)
    derived.marketDeptName =
      d.marketDeptName ||
      opts.marketUsers.value.find((u) => u.id === d.marketUserId)?.departmentName ||
      ''
    derived.performanceBond =
      d.performanceBond ?? (await opts.sumPerformanceBond(d.biddingId, d.id ?? null))
    // 交付信息需等 deliveryCategory 镜像稳定后再回填，避免被联动清空逻辑覆盖
    await nextTick()
    deliveryInfo.value = { ...(d.deliveryInfo || {}) }
  }

  /** 引擎配置加载完成：按 editData 回填（新建时也走一遍以写入经办人等默认值） */
  function onLoaded() {
    loaded.value = true
    fill(props.editData || {})
  }

  // 配置加载后 editData 再变化（如详情抽屉内切换合同）时重新回填
  const loaded = ref(false)
  watch(
    () => props.editData,
    (d) => {
      if (loaded.value) fill(d || {})
    }
  )

  /**
   * 校验并产出提交负载：校验不通过返回 null。
   * 只含表单可写字段 + 随 id 冗余的名称；状态/归档/派生项由服务端维护，不随表单提交
   */
  async function collect(): Promise<Partial<Contract> | null> {
    const valid = await runtimeRef.value?.validate()
    if (!valid) return null
    if (deliveryCategory.value && (await deliveryFormRef.value?.validate()) === false) return null
    const m = (runtimeRef.value?.getModel() || {}) as ContractFormModel
    return toPayload(m, extra, deliveryInfo.value)
  }

  defineExpose({ collect, fill })
</script>

<style lang="scss" scoped>
  .contract-basic-form {
    width: 100%;
  }
</style>
