<!-- 合同基本信息只读视图：配置驱动详情 + 尾部系统字段 + 交付信息明细（供合同详情抽屉使用） -->
<template>
  <DynamicDetail
    presentation="summary"
    menu="contract"
    sub-page="contract_detail"
    sub-module="basic_info"
    :entity="detail"
    :column="3"
    :hidden-codes="basicHiddenCodes"
    linkage
    groups
  >
    <!-- 派生/格式化/不规则渲染字段(顺序由编排决定，插槽仅提供渲染) -->
    <template #detail:parentId="{ entity }">{{
      entity.parentId ? `${entity.parentCode || ''} ${entity.parentName || ''}` : '-'
    }}</template>
    <template #detail:handlerDeptIds="{ entity }">{{
      joinNames(entity.handlerDeptNames)
    }}</template>
    <template #detail:deliveryDeptIds="{ entity }">{{
      joinNames(entity.deliveryDeptNames)
    }}</template>
    <template #detail:marketUserId="{ entity }">{{ entity.marketUserName || '-' }}</template>
    <template #detail:archivistId="{ entity }">{{ entity.archivistName || '-' }}</template>
    <template #detail:performanceBond="{ entity }">{{
      formatYuan(entity.performanceBond)
    }}</template>
    <!-- 合同总金额：有增补时附含增补合计 -->
    <template #detail:amount="{ entity }">
      {{ formatYuan(entity.amount) }}
      <span
        v-if="
          !applyForm && entity.totalWithSupplement && entity.totalWithSupplement !== entity.amount
        "
        class="supplement-total"
        >（含增补合计 {{ formatYuan(entity.totalWithSupplement) }}）</span
      >
    </template>
    <template #detail:grossProfit="{ entity }">{{ formatYuan(entity.grossProfit) }}</template>
    <template #detail:grossProfitRate>{{ grossProfitRate }}</template>
    <template #detail:renewMonths="{ entity }">{{
      entity.renewMonths ? `${entity.renewMonths} 个月` : '-'
    }}</template>
    <template #detail:attachments="{ entity }">
      <AttachmentListView :model-value="entity.attachments" />
    </template>
    <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
    <!-- 甲方经营单元：标签附释义提示；值按 id 反查派生名称，未标记时显示占位 -->
    <template #label:businessUnitId="{ field }">
      <BusinessUnitTipLabel :text="field.title || field.dictName" />
    </template>
    <template #detail:businessUnitId="{ entity }">{{ entity.businessUnitName || '-' }}</template>
    <template #detail:signSubjectId="{ entity }">{{ entity.signSubjectName || '-' }}</template>
    <!-- 合同状态：与列表同口径，扫描件已归档显示为「审批通过」 -->
    <template #detail:status="{ entity }">{{
      getContractStatusDisplay(entity.status) || '-'
    }}</template>
    <!-- 关联招投标项目：合同详情抽屉内可点击，叠加打开项目详情；审批单回显等场景保持纯文本 -->
    <template #detail:biddingId="{ entity }">
      <ElButton
        v-if="biddingClickable && entity.biddingId != null"
        link
        type="primary"
        @click="emit('view-bidding', entity.biddingId)"
        >{{ entity.biddingName || '查看项目' }}</ElButton
      >
      <template v-else>{{ entity.biddingName || '-' }}</template>
    </template>
    <!-- 开始-结束日期(单字段 dateRange)：只读态拼为区间 -->
    <template #detail:dateRange="{ entity }">
      {{ entity.effectiveDate || '-' }} 至 {{ entity.expiryDate || '-' }}
      <!-- 顺延审批通过后同格附顺延到期日期（原结束日期不动） -->
      <template v-if="!applyForm && entity.extendedExpiryDate">
        （已顺延至 {{ entity.extendedExpiryDate }}）
      </template>
    </template>
    <!-- 尾部固定：系统/流程字段(合同编号/标的/工号/时间)，不参与编排 -->
    <template v-if="!applyForm" #append>
      <ElDescriptionsItem label="合同编号">{{ detail.code }}</ElDescriptionsItem>
      <!-- 关联实体编号：与上方名称字段成对，由 mock 按关联 id 反查派生。
           与 code 同属派生只读字段故一并走 #append，不进编排（编排位置与编辑表单共用，
           加进去会在表单里多出三个不可编辑却可见的字段） -->
      <ElDescriptionsItem label="客户编号">{{ detail.customerCode || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="我方主体编号">{{
        detail.signSubjectCode || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="招投标项目编号">{{
        detail.biddingCode || '-'
      }}</ElDescriptionsItem>
      <!-- 经办人工号：与编排字段「合同经办人」成对，按 ownerId 反查用户档案 code 派生 -->
      <ElDescriptionsItem label="经办人工号">{{ detail.ownerCode || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="创建时间">{{ detail.createTime || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="更新时间">{{ detail.updateTime || '-' }}</ElDescriptionsItem>
    </template>
  </DynamicDetail>

  <!-- 交付信息明细：与新增/编辑表单同一编排位置与联动规则，字段、顺序、显隐一致，空值显示「-」 -->
  <template v-if="deliverySubModule">
    <h4 class="form-section-title is-sub">交付信息</h4>
    <DynamicDetail
      presentation="summary"
      :key="deliverySubModule"
      menu="contract"
      sub-page="contract_draft"
      :sub-module="deliverySubModule"
      :entity="deliveryEntity"
      :column="3"
      :hidden-codes="deliveryHiddenCodes"
      linkage
      groups
    >
      <!-- 富文本经 DOMPurify 净化后渲染，防 XSS -->
      <template #detail:contractChanges>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div v-if="deliveryEntity.contractChanges" class="delivery-rich" v-html="richHtml" />
        <template v-else>-</template>
      </template>
      <template #detail:invoiceTaxRate="{ entity }">
        {{
          Array.isArray(entity.invoiceTaxRate)
            ? joinNames(entity.invoiceTaxRate)
            : entity.invoiceTaxRate || '-'
        }}
      </template>
      <!-- 附件类字段存 { name, size }[]，可预览/下载 -->
      <template v-for="code in FILE_CODES" :key="code" #[`detail:${code}`]="{ entity }">
        <AttachmentListView :model-value="entity[code]" />
      </template>
      <!-- 紧密型非国企组：取自客户档案，与表单同一提示口径；附件项可预览 -->
      <template v-for="code in NON_SOE_CODES" :key="code" #[`detail:${code}`]="{ entity }">
        <span class="from-customer">
          <AttachmentListView
            v-if="Array.isArray(entity[code]) && entity[code].length"
            :model-value="entity[code]"
          />
          <template v-else>{{ nonSoeText(entity[code]) }}</template>
          <span class="from-customer__hint">{{
            nonSoeText(entity[code]) === '-' ? '客户档案未填写，请先完善客户档案' : '取自客户档案'
          }}</span>
        </span>
      </template>
      <!-- 带单位字段：与表单输入框后缀同口径 -->
      <template v-for="code in UNIT_CODES" :key="code" #[`detail:${code}`]="{ entity }">{{
        withUnit(entity[code], unitOf(code))
      }}</template>
    </DynamicDetail>
  </template>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import DOMPurify from 'dompurify'
  import type { Contract } from '@/api/contract'
  import { isNonSoeCategory } from '@/views/customer/archive/constants'
  import {
    calcGrossProfitRate,
    getContractStatusDisplay,
    conditionalHiddenCodes,
    FLOW_WRITEBACK_CODES,
    formatYuan
  } from '@/config/contractRules'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import BusinessUnitTipLabel from '@/components/business/BusinessUnitTipLabel/index.vue'

  defineOptions({ name: 'ContractBasicView' })

  const props = defineProps<{
    detail: Contract
    /** 审批单「申请内容」回显：字段与录入表单完全一致（去掉流程回写字段、尾部系统字段与附注） */
    applyForm?: boolean
    /** 关联招投标项目名称是否可点击（由宿主抽屉承接 view-bidding 打开项目详情） */
    biddingClickable?: boolean
  }>()
  const emit = defineEmits<{ 'view-bidding': [biddingId: number] }>()

  const joinNames = (names?: string[]) => (names?.length ? names.join('、') : '-')
  const attachmentNames = (list?: { name: string }[]) => joinNames(list?.map((a) => a.name))

  // 毛利率：毛利/总金额（与表单同一口径）
  const grossProfitRate = computed(
    () => calcGrossProfitRate(props.detail.amount, props.detail.grossProfit) || '-'
  )

  // 基本信息条件字段：与录入表单同一判据（状态/归档标记属流程回写，详情照常展示，申请内容按表单隐藏）
  const basicHiddenCodes = computed(() => [
    ...(props.applyForm ? FLOW_WRITEBACK_CODES : []),
    ...conditionalHiddenCodes(props.detail.contractType, props.detail.renewMode)
  ])

  // 交付信息：类别 → 编排位置子模块（与 DeliveryInfoForm 同一映射）
  const deliverySubModule = computed(() => {
    const c = props.detail.deliveryCategory
    if (c === '紧密型') return 'delivery_tight'
    if (c === '支撑型/自营型') return 'delivery_support'
    return ''
  })
  const deliveryEntity = computed<Record<string, any>>(() => props.detail.deliveryInfo || {})
  // 紧密型「非国企单位信息」组：客户所属类别≠国企 才出现（与 DeliveryInfoForm 的 hiddenCodes 同口径）
  const NON_SOE_CODES = [
    'establishDate',
    'taxClearanceStatus',
    'taxClearanceFiles',
    'taxClearanceReason',
    'soeProjectExperience',
    'soeProjectExample',
    'clientPartyAName'
  ]
  const NON_SOE_HIDDEN = ['nonSoeGroup', ...NON_SOE_CODES]
  /** 非国企组只读文本：附件列文件名，空值显示「-」（同 DeliveryInfoForm.nonSoeText） */
  function nonSoeText(v: unknown): string {
    if (Array.isArray(v)) return v.length ? attachmentNames(v as { name: string }[]) : '-'
    return v === undefined || v === null || v === '' ? '-' : String(v)
  }
  const deliveryHiddenCodes = computed(() =>
    deliverySubModule.value === 'delivery_tight' && !isNonSoeCategory(props.detail.customerCategory)
      ? NON_SOE_HIDDEN
      : []
  )
  // 附件字段与带单位字段（单位同表单输入框后缀）
  const FILE_CODES = ['advanceConfirmFile', 'legalOpinionFile']
  const UNIT_CODES = [
    'customerTaxRate',
    'mgmtFeeRate',
    'maxAdvanceAmount',
    'advancePeriod',
    'riskFundStandard'
  ]
  const FIXED_UNITS: Record<string, string> = {
    customerTaxRate: '%',
    mgmtFeeRate: '%',
    maxAdvanceAmount: '元',
    advancePeriod: '月'
  }
  /** 计提标准单位随计提方式变化：按人数=元/人，按收入金额=% */
  function unitOf(code: string): string {
    if (code !== 'riskFundStandard') return FIXED_UNITS[code] || ''
    const mode = deliveryEntity.value.riskFundMode
    return mode === '人数' ? '元/人' : mode === '收入金额' ? '%' : ''
  }
  function withUnit(v: unknown, unit: string): string {
    if (v === undefined || v === null || v === '') return '-'
    return unit ? `${v} ${unit}` : String(v)
  }
  const richHtml = computed(() =>
    DOMPurify.sanitize(String(deliveryEntity.value.contractChanges ?? ''))
  )
</script>

<style lang="scss" scoped>
  .supplement-total {
    color: var(--el-text-color-secondary);
  }

  .delivery-rich :deep(p) {
    margin: 0;
  }

  .from-customer {
    display: inline-flex;
    gap: 8px;
    align-items: baseline;
    word-break: break-all;
  }

  .from-customer__hint {
    flex-shrink: 0;
    font-size: var(--el-font-size-extra-small);
    color: var(--el-text-color-secondary);
  }
</style>
