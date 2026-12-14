<!-- 投标费用申请抽屉（2026-10-16 字段表）：基本信息走 fee_form 编排（三列），账号清单为固定子表
     （FeeAccountTable），其他信息（备注/附件）走 fee_extra 编排。
     投标负责人部门/出款单位/行业线取关联项目，发起人取当前用户，申请金额 = 账号清单金额合计，均只读。
     底部操作与其他发起抽屉一致：取消 / 保存（存为未提交，不校验必填）/ 提交（校验后进入审批）。 -->
<template>
  <ElDrawer v-model="visible" size="1600px" destroy-on-close>
    <template #header>
      <span class="drawer-title">投标费用申请</span>
    </template>

    <!-- v-if 保证每次打开重新挂载，触发引擎按 editData 回填 -->
    <div v-if="visible" class="drawer-body">
      <section class="form-section">
        <h3 class="section-title">基本信息</h3>
        <DynamicFormRuntime
          ref="runtimeRef"
          menu="bidding"
          sub-page="bidding_fee"
          sub-module="fee_form"
          label-width="120px"
          :extra-options="extraOptions"
          :hidden-codes="hiddenCodes"
          @loaded="onLoaded"
          @field-change="onFieldChange"
        >
          <!-- 投标项目：由项目详情发起时锁定显示名称，否则下拉选择 -->
          <template #field:biddingId="{ set }">
            <span v-if="lockBidding" class="readonly-text">{{ picked?.name || '-' }}</span>
            <ElSelect
              v-else
              fit-input-width
              :model-value="biddingIdMirror"
              placeholder="请选择投标项目"
              filterable
              style="width: 100%"
              @update:model-value="(v: any) => onBiddingChange(v, set)"
            >
              <ElOption v-for="b in biddingOptions" :key="b.id" :label="b.name" :value="b.id" />
            </ElSelect>
          </template>
          <template #field:businessSegment>
            <span class="readonly-text">{{ derived.businessSegment || '-' }}</span>
          </template>
          <template #field:payerUnit>
            <span class="readonly-text">{{ derived.payerUnit || '-' }}</span>
          </template>
          <template #field:industryLine>
            <span class="readonly-text">{{ derived.industryLine || '-' }}</span>
          </template>
          <template #field:applicant>
            <span class="readonly-text">{{ applicantName || '-' }}</span>
          </template>
          <template #field:amount>
            <span class="amount-text">{{ formatAmount(totalAmount) }}</span>
          </template>
          <!-- 出款时间 / 承诺提供发票时间：只能选当日及以后，统一存 YYYY-MM-DD -->
          <template #field:payoutDate="{ value, set }">
            <ElDatePicker
              :model-value="(value as string) || ''"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择出款时间"
              :disabled-date="beforeToday"
              style="width: 100%"
              @update:model-value="set"
            />
          </template>
          <template #field:promisedInvoiceDate="{ value, set }">
            <ElDatePicker
              :model-value="(value as string) || ''"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择承诺提供发票时间"
              :disabled-date="beforeToday"
              style="width: 100%"
              @update:model-value="set"
            />
          </template>
          <template #field:expectedRefundDate="{ value, set }">
            <ElDatePicker
              :model-value="(value as string) || ''"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择预计回款时间"
              :disabled-date="beforeToday"
              style="width: 100%"
              @update:model-value="set"
            />
          </template>
          <!-- 关联合同（仅履约保证金，选填，未选归项目首份合同）：本项目已签订、客户一致的收入合同 -->
          <template #field:contractId="{ value, set }">
            <ElSelect
              :model-value="(value as number | undefined) ?? undefined"
              clearable
              filterable
              :placeholder="
                projectContracts.length
                  ? '选填，未选归项目首份合同'
                  : '本项目暂无已签订的合同，可不选'
              "
              style="width: 100%"
              @update:model-value="(v: any) => set(v ?? null)"
            >
              <ElOption
                v-for="c in projectContracts"
                :key="c.id"
                :label="`${c.code} ${c.name}`"
                :value="c.id"
              />
            </ElSelect>
          </template>
          <!-- 申请部门：按发起人所在部门自动带出，只读 -->
          <template #field:applyDeptId>
            <span class="readonly-text">{{ applyDeptName || '-' }}</span>
          </template>
        </DynamicFormRuntime>
      </section>

      <section class="form-section">
        <h3 class="section-title">
          <span class="required-mark">*</span>账号清单
          <span class="section-sub">提交时至少一条有效账号；申请金额 = 各账号金额合计</span>
        </h3>
        <!-- 行内收款对象必填校验走本 ElForm 上下文（子表内 ElFormItem prop=accounts.i.x） -->
        <ElForm ref="accountFormRef" :model="accountForm">
          <FeeAccountTable
            v-model="accountForm.accounts"
            :payee-options="FEE_PAYEE_TYPE_OPTIONS"
            extra-columns
          />
        </ElForm>
        <p v-if="accountError" class="account-error" role="alert">{{ accountError }}</p>
      </section>

      <section class="form-section">
        <h3 class="section-title">其他信息</h3>
        <DynamicFormRuntime
          ref="extraRuntimeRef"
          menu="bidding"
          sub-page="bidding_fee"
          sub-module="fee_extra"
          label-width="120px"
          @loaded="onExtraLoaded"
        >
          <template #field:attachments="{ value, set }">
            <CustomerAttachmentField
              :model-value="(value as Attachment[]) || []"
              :accept="CONTRACT_ATTACHMENT_ACCEPT"
              tip="费用申请相关附件"
              @update:model-value="set"
            />
          </template>
        </DynamicFormRuntime>
      </section>
    </div>

    <!-- 底部操作：与其他发起抽屉一致（取消 / 保存 / 主按钮提交） -->
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton :loading="submitting" @click="handleSave(false)">保存</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSave(true)">提交</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch, nextTick } from 'vue'
  import { ElMessage, type FormInstance } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import {
    addFee,
    updateFee,
    FEE_TYPE_OPTIONS,
    FEE_PAYEE_TYPE_OPTIONS,
    emptyFeeAccount,
    type BiddingFee,
    type FeeAccount
  } from '@/api/biddingFee'
  import { getBiddingList, type Bidding } from '@/api/bidding'
  import { getDepartmentTree } from '@/api/organization'
  import { getContractList, type Contract } from '@/api/contract'
  import type { CustomerAttachment as Attachment } from '@/api/customer'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { useUserStore } from '@/store/modules/user'
  import {
    CONTRACT_ATTACHMENT_ACCEPT,
    EFFECTIVE_STATUSES,
    DYING_PENDING_ACTIONS
  } from '@/config/contractRules'
  import { feeFormHiddenCodes } from '../feeFormRules'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import FeeAccountTable from './FeeAccountTable.vue'

  defineOptions({ name: 'FeeForm' })

  const props = defineProps<{
    open: boolean
    editData: BiddingFee | null
    /** 预设关联投标项目（由项目详情发起时传入，锁定项目不可更改） */
    presetBidding?: { id: number; name: string } | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  // 编码枚举选项注入引擎：费用类型为「值=标签」字符串枚举
  const extraOptions = computed<Record<string, FieldOption[]>>(() => ({
    feeType: FEE_TYPE_OPTIONS
  }))

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const extraRuntimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const accountFormRef = ref<FormInstance>()
  const biddingOptions = ref<Bidding[]>([])
  const isEdit = computed(() => !!props.editData)
  // 新增且带预设项目时锁定关联项目
  const lockBidding = computed(() => !isEdit.value && !!props.presetBidding)

  // 当前选中项目 id 镜像（引擎 model 不可直接读，选择时同步）
  const biddingIdMirror = ref<number | undefined>()
  const picked = computed(() => biddingOptions.value.find((b) => b.id === biddingIdMirror.value))

  /**
   * 取自关联项目的只读字段：投标负责人部门、出款单位=投标单位、行业线=项目行业线。
   * 项目选项未加载到（如已作废项目）时回退编辑记录的原值
   */
  const derived = computed(() => {
    const b = picked.value
    const d = props.editData
    if (!b) {
      return {
        businessSegment: d?.businessSegment || '',
        payerUnit: d?.payerUnit || '',
        industryLine: d?.industryLine || ''
      }
    }
    return {
      businessSegment: b.ownerDeptName || '',
      payerUnit: b.bidderUnit || '',
      industryLine: b.industryLine || ''
    }
  })

  const userStore = useUserStore()
  const applicantName = computed(
    () =>
      props.editData?.applicant ||
      userStore.info.nickName ||
      userStore.info.name ||
      userStore.info.username ||
      ''
  )
  // 申请部门随发起人自动带出：新建取当前登录人部门，编辑沿用原申请记录（发起人不变）
  const applyDeptId = computed<number | null>(() =>
    props.editData ? props.editData.applyDeptId : (userStore.info.departmentId ?? null)
  )
  // 名称按部门档案反查（与列表「申请部门」同口径；登录信息里的部门名与档案叫法可能不一致）
  const deptTree = ref<{ id: number; name: string; children?: any[] }[]>([])
  function findDeptName(nodes: any[], id: number | null): string {
    if (id == null) return ''
    for (const n of nodes) {
      if (n.id === id) return n.name || ''
      const hit = findDeptName(n.children || [], id)
      if (hit) return hit
    }
    return ''
  }
  const applyDeptName = computed(
    () => findDeptName(deptTree.value, applyDeptId.value) || props.editData?.applyDeptName || ''
  )
  async function loadDeptTree() {
    try {
      const { data } = await getDepartmentTree()
      deptTree.value = (data as any[]) || []
    } catch {
      deptTree.value = []
    }
  }

  /** 今天（本地日期 YYYY-MM-DD）：出款时间 / 承诺提供发票时间只能选当日及以后 */
  function todayStr() {
    const d = new Date()
    const p = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  }
  /** 日期选择器禁用今天之前的日期 */
  function beforeToday(date: Date) {
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    return date.getTime() < t.getTime()
  }

  // 承诺提供发票时间仅「招标代理费」显示：费用类型镜像驱动 hiddenCodes
  const AGENCY_FEE = '招标代理费'
  const feeTypeMirror = ref('')
  // 预计回款时间仅投标保证金/履约保证金显示
  const BOND_FEES = ['投标保证金', '履约保证金']
  const isBond = computed(() => BOND_FEES.includes(feeTypeMirror.value))
  // 与费用详情 / 审批回显共用同一判据
  const hiddenCodes = computed(() => feeFormHiddenCodes(feeTypeMirror.value))

  // 本项目关联的收入合同（一个项目可关联多份），履约保证金选关联合同用；
  // 只列已签订（审批通过/扫描件已归档）、不在作废/终止审批中、且客户与项目一致的合同，与服务端提交校验同口径；
  // 项目未填所属客户时无合同可选（服务端同样拒绝）
  const allProjectContracts = ref<Contract[]>([])
  const projectContracts = computed(() =>
    allProjectContracts.value.filter(
      (c) =>
        EFFECTIVE_STATUSES.includes(c.status || '') &&
        !DYING_PENDING_ACTIONS.includes(c.pendingAction || '') &&
        picked.value?.customerId != null &&
        Number(c.customerId) === Number(picked.value.customerId)
    )
  )
  async function loadProjectContracts(biddingId: number | undefined) {
    allProjectContracts.value = []
    if (!biddingId) return
    try {
      allProjectContracts.value = await fetchAllPages((p) =>
        getContractList({ biddingId, excludeDead: true, ...p })
      )
    } catch {
      allProjectContracts.value = []
    }
  }
  // 换项目后清合同放在 onBiddingChange（仅用户操作）；此处不清，否则编辑回填换项目会误清已有合同
  watch(biddingIdMirror, (id) => {
    loadProjectContracts(id)
  })
  function onFieldChange(code: string, value: unknown) {
    if (code === 'feeType') feeTypeMirror.value = String(value || '')
  }

  // 账号清单：申请金额 = 各行金额合计（按分累加避免浮点尾差）
  const accountForm = reactive({ accounts: [] as FeeAccount[] })
  const totalAmount = computed(
    () =>
      Math.round(accountForm.accounts.reduce((s, a) => s + (Number(a.amount) || 0) * 100, 0)) / 100
  )
  /** 整行未填（金额 0 视同未填） */
  function isBlankAccount(a: FeeAccount) {
    return (
      !a.accountName?.trim() &&
      !a.bankName &&
      !a.branchName &&
      !a.accountNo?.trim() &&
      !(Number(a.amount) > 0) &&
      !a.payeeType
    )
  }

  /**
   * 账号清单提交校验：至少一条，且每条帐户/总行/开户行/银行账号必填、金额 > 0（收款对象由行内规则校验）
   * @returns 首个问题描述，无问题返回空串
   */
  function accountProblem(list: FeeAccount[]): string {
    if (list.every(isBlankAccount)) return '账号清单至少填写一条'
    // 行号按界面所见（含空白行）计，便于用户定位
    const i = list.findIndex(
      (a) =>
        !isBlankAccount(a) &&
        (!a.accountName?.trim() ||
          !a.bankName ||
          !a.branchName?.trim() ||
          !a.accountNo?.trim() ||
          !(Number(a.amount) > 0))
    )
    if (i < 0) return ''
    return `第 ${i + 1} 行账号的帐户、总行、开户行、银行账号、金额（大于 0）须填写完整`
  }

  // 账号清单校验提示：改动账号后清除，下次提交重新判定
  const accountError = ref('')
  watch(
    () => accountForm.accounts,
    () => (accountError.value = ''),
    { deep: true }
  )

  // 与列表 amount 列同口径（toLocaleString 千分位）
  const formatAmount = (v: number) => v.toLocaleString()

  /**
   * 加载项目选项；预设项目 / 编辑记录的原项目不在选项里时补回一项，保证名称回显
   * （编辑已作废项目的费用时，保留原快照值，不被当成「未选项目」）
   */
  async function loadBiddingOptions() {
    try {
      biddingOptions.value = await fetchAllPages((p) => getBiddingList(p))
    } catch {
      biddingOptions.value = []
    }
    const keep = props.presetBidding
      ? { id: props.presetBidding.id, name: props.presetBidding.name }
      : props.editData
        ? { id: props.editData.biddingId, name: props.editData.biddingName }
        : null
    if (keep && !biddingOptions.value.some((b) => b.id === keep.id)) {
      biddingOptions.value.unshift({ id: keep.id, name: keep.name } as Bidding)
    }
  }

  /** 只读派生值同步进引擎模型：必填校验（出款单位/行业线）按模型值判定，与显示保持一致 */
  watch(derived, (v) => {
    const rt = runtimeRef.value
    if (!rt) return
    rt.setModel({ ...v })
  })

  /** 选择投标项目：写回引擎模型，派生字段随 picked 联动 */
  function onBiddingChange(id: number | undefined, set: (v: unknown) => void) {
    set(id)
    // 用户换项目后原合同不再属于本项目，清掉（仅用户操作触发，编辑回填不会误清）
    if (id !== biddingIdMirror.value) runtimeRef.value?.setModel({ contractId: null })
    biddingIdMirror.value = id
  }

  /** 上段配置加载完成：回填 editData（编辑）或预填/清空（新建） */
  function onLoaded() {
    const rt = runtimeRef.value
    if (!rt) return
    const d = props.editData
    biddingIdMirror.value = d ? d.biddingId : props.presetBidding?.id
    feeTypeMirror.value = d?.feeType || ''
    rt.setModel({
      biddingId: biddingIdMirror.value,
      feeType: feeTypeMirror.value,
      payoutDate: d?.payoutDate || '',
      promisedInvoiceDate: d?.promisedInvoiceDate || '',
      expectedRefundDate: d?.expectedRefundDate || '',
      contractId: d?.contractId ?? null,
      applyDeptId: applyDeptId.value ?? undefined,
      ...derived.value
    })
    // 新建默认带一行空账号，省去先点「新增账号」；存量账号补齐扩展列默认值
    accountForm.accounts = d?.accounts?.length
      ? d.accounts.map((a) => ({ ...emptyFeeAccount(), ...a }))
      : [emptyFeeAccount()]
  }

  /** 下段（备注/附件）配置加载完成：回填 */
  function onExtraLoaded() {
    const d = props.editData
    extraRuntimeRef.value?.setModel({
      remark: d?.remark || '',
      attachments: (d?.attachments || []).map((a) => ({ ...a }))
    })
  }

  // 抽屉开合：打开时加载项目选项，关闭时回传父级
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) {
        loadBiddingOptions()
        loadDeptTree()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /**
   * 保存 / 提交：保存只要求选了项目（未提交草稿，可分次填写）；
   * 提交校验上段必填 + 账号清单（至少一行、收款对象必填、金额合计 > 0）
   */
  async function validate(submit: boolean): Promise<boolean> {
    const rt = runtimeRef.value
    if (!rt) return false
    if (!biddingIdMirror.value) {
      ElMessage.warning('请选择投标项目')
      return false
    }
    if (!submit) {
      accountFormRef.value?.clearValidate()
      accountError.value = ''
      return true
    }
    const okTop = await rt.validate()
    const okExtra = (await extraRuntimeRef.value?.validate()) ?? true
    if (!okTop || !okExtra) return false
    // 日期下限：草稿可能是前几天存的，提交时按当天重新判定
    // 提交前校验是「读值」：用 getValue 取，避免字段权限只读键被 getModel 剔除后漏校或误报未填
    const m = {
      payoutDate: rt.getValue('payoutDate'),
      expectedRefundDate: rt.getValue('expectedRefundDate'),
      contractId: rt.getValue('contractId'),
      promisedInvoiceDate: rt.getValue('promisedInvoiceDate')
    }
    const today = todayStr()
    if (m.payoutDate && String(m.payoutDate) < today) {
      ElMessage.warning('出款时间只能选择当日及以后')
      return false
    }
    if (isBond.value && m.expectedRefundDate && String(m.expectedRefundDate) < today) {
      ElMessage.warning('预计回款时间只能选择当日及以后')
      return false
    }
    // 履约保证金关联合同选填；选了须为本项目已签订、客户一致的合同（服务端同口径校验）
    if (
      feeTypeMirror.value === '履约保证金' &&
      m.contractId != null &&
      !projectContracts.value.some((c) => c.id === Number(m.contractId))
    ) {
      ElMessage.warning('履约保证金须关联本项目已签订的合同')
      return false
    }
    if (feeTypeMirror.value === AGENCY_FEE) {
      if (!m.promisedInvoiceDate) {
        ElMessage.warning('请选择承诺提供发票时间')
        return false
      }
      if (String(m.promisedInvoiceDate) < today) {
        ElMessage.warning('承诺提供发票时间只能选择当日及以后')
        return false
      }
    }
    // 整行空白的账号行视为未填：默认空行不算「至少一条」
    const filled = accountForm.accounts.filter((a) => !isBlankAccount(a))
    const problem = accountProblem(accountForm.accounts)
    if (problem) {
      // 不改动清单（改动会触发 watch 清掉提示），直接给出提示
      accountError.value = problem
      return false
    }
    // 校验通过才剔除空行，再跑行内收款对象规则（prop 下标须与剔除后的清单一致）
    if (filled.length !== accountForm.accounts.length) {
      accountForm.accounts = filled
      await nextTick()
    }
    const okAcc = (await accountFormRef.value?.validate().catch(() => false)) ?? true
    return okTop && okExtra && okAcc
  }

  async function handleSave(submit: boolean) {
    if (!(await validate(submit))) return
    const top = runtimeRef.value!.getModel() as Record<string, unknown>
    const extra = (extraRuntimeRef.value?.getModel() ?? {}) as Record<string, unknown>
    // 只回传可写键；派生/只读值由服务端按关联项目与账号清单重算
    const payload = {
      biddingId: top.biddingId as number,
      feeType: (top.feeType as string) || '',
      payoutDate: (top.payoutDate as string) || null,
      // 非招标代理费不带承诺发票时间（切换费用类型后残留值不提交）
      promisedInvoiceDate:
        feeTypeMirror.value === AGENCY_FEE ? (top.promisedInvoiceDate as string) || null : null,
      expectedRefundDate: isBond.value ? (top.expectedRefundDate as string) || null : null,
      contractId:
        feeTypeMirror.value === '履约保证金' ? ((top.contractId as number | null) ?? null) : null,
      applyDeptId: applyDeptId.value,
      accounts: accountForm.accounts.map((a) => ({ ...a })),
      remark: (extra.remark as string) || '',
      attachments: (extra.attachments as Attachment[]) || [],
      submit
    }
    try {
      submitting.value = true
      if (isEdit.value && props.editData) {
        await updateFee({ ...payload, id: props.editData.id })
      } else {
        await addFee(payload)
      }
      ElMessage.success(submit ? '费用申请已提交' : '费用申请已保存')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }
</script>

<style lang="scss" scoped>
  // 抽屉版式：分区标题 + 区块间距；
  // 抽屉经 teleport 渲染，样式挂在插槽内容自身（插槽内容带本组件 scope id）
  .drawer-title {
    color: var(--el-text-color-primary);
    font-size: 16px;
  }

  .drawer-body {
    min-height: 200px;

    .form-section {
      margin-bottom: 16px;
    }

    .section-title {
      margin: 0 0 12px;
      color: var(--el-text-color-primary);
      font-weight: 600;
      font-size: 14px;
    }

    .required-mark {
      margin-right: 4px;
      color: var(--el-color-danger);
    }

    .account-error {
      margin: 6px 0 0;
      color: var(--el-color-danger);
      font-size: 12px;
    }

    .section-sub {
      margin-left: 8px;
      color: var(--el-text-color-secondary);
      font-weight: 400;
      font-size: 12px;
    }
  }

  .readonly-text {
    color: var(--el-text-color-primary);
  }

  .amount-text {
    color: var(--el-text-color-primary);
    font-weight: 600;
  }
</style>
