<!--
  交付信息表单：随合同交付业务类别（支撑型/自营型、紧密型）配置驱动渲染
  字段由「页面字段编排」维护（contract/contract_draft/delivery_support|delivery_tight），
  条件必填（驻点/垫资/税金其他）走运行时联动规则，两类选项按类别经 extraOptions 注入
-->
<template>
  <div class="delivery-info-form">
    <ElDivider content-position="left">交付信息（{{ category }}）</ElDivider>
    <!-- 切换类别时以 subModule 为 key 强制重挂，避免另一类别字段值残留 -->
    <DynamicFormRuntime
      :key="subModule"
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_draft"
      :sub-module="subModule"
      label-width="150px"
      :extra-options="extraOptions"
      @loaded="onLoaded"
      @field-change="onFieldChange"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import type { FieldOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { DeliveryFormData } from './deliveryInfoSchema'

  defineOptions({ name: 'DeliveryInfoForm' })

  const props = defineProps<{
    /** 交付业务类别：支撑型/自营型 | 紧密型 */
    category: string
    /** 交付信息数据 */
    modelValue: DeliveryFormData
  }>()
  const emit = defineEmits<{ 'update:modelValue': [value: DeliveryFormData] }>()

  // —— 选项常量（由原 deliveryInfoSchema 迁移，供 extraOptions 注入）——
  const YES_NO = ['是', '否']
  const NEED = ['需要', '不需要']
  const SETTLE_CYCLE = ['月结', '季结', '一次性结款', '半年结', '年结', '分期付款']
  const AGREEMENT_MODE = ['协议约定', '会议纪要约定', '口头约定']
  const SAFE_HANDLING = ['安全事故由客户介入处理', '安全事故由我司处理']
  const DISPUTE_HANDLING = ['劳动纠纷由客户介入处理', '劳动纠纷由我司处理']
  const BEARING = ['客户承担经济补偿', '共同承担经济补偿', '我司承担经济补偿']
  const INVOICE_TYPE = ['增值税专用发票', '增值税普通发票']
  const INVOICE_CONTENT = ['技术服务费', '劳务费', '咨询服务费', '软件开发费']
  const SUPPORT_BUSINESS = [
    '服务外包（自营）', '派遣服务（人事派遣）', '现代服务（人事服务）',
    '服务外包（支撑型）', '服务外包（灵活用工）', '自营服务（内部结算）', '服务外包（全风险）'
  ]
  const SUPPORT_TAX = ['服务管理费', '代收代付费', '开票金额', '其他']
  const TIGHT_BUSINESS = ['业务分包（紧密型）', '硬转服（结算）']
  const TIGHT_TAX = [
    '回款金额（含税）', '回款金额（不含税）', '开票金额（含税）',
    '开票金额（不含税）', '应付金额（含管理费）', '应付金额（不含管理费）'
  ]
  // 两类共用的选项（发票/结算/保险/责任等）
  const COMMON: Record<string, FieldOption[]> = {
    residentService: NEED,
    invoiceType: INVOICE_TYPE,
    invoiceContent: INVOICE_CONTENT,
    settleCycle: SETTLE_CYCLE,
    allowAdvance: YES_NO,
    socialInsurance: YES_NO,
    housingFund: YES_NO,
    disabilityFund: YES_NO,
    commercialInsurance: YES_NO,
    constructionInjury: YES_NO,
    safetyAgreementMode: AGREEMENT_MODE,
    safetyHandling: SAFE_HANDLING,
    safetyBearing: BEARING,
    disputeAgreementMode: AGREEMENT_MODE,
    disputeHandling: DISPUTE_HANDLING,
    disputeBearing: BEARING,
    injuryAgreementMode: AGREEMENT_MODE,
    injuryHandling: DISPUTE_HANDLING,
    injuryBearing: BEARING
  }
  // 按类别注入 businessType/taxStandard（紧密型管理费标准也是枚举）
  const extraOptions = computed<Record<string, FieldOption[]>>(() =>
    props.category === '紧密型'
      ? { ...COMMON, businessType: TIGHT_BUSINESS, taxStandard: TIGHT_TAX, mgmtFeeStandard: TIGHT_TAX }
      : { ...COMMON, businessType: SUPPORT_BUSINESS, taxStandard: SUPPORT_TAX }
  )

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()

  // 类别 → 编排位置子模块
  const subModule = computed(() =>
    props.category === '紧密型' ? 'delivery_tight' : 'delivery_support'
  )

  // 运行时懒挂载：组件未就绪时暂存待回填数据，@loaded 后补写
  let pendingModel: DeliveryFormData | null = null

  /** 把父级数据回填进运行时表单 */
  function applyModel(data: DeliveryFormData) {
    runtimeRef.value?.setModel({ ...data })
  }

  // 回填：父级数据或类别变化时写入运行时（类别切换会重挂，靠 onLoaded 补回填）
  watch(
    () => props.modelValue,
    (val) => {
      if (runtimeRef.value) applyModel(val || {})
      else pendingModel = val || {}
    },
    { immediate: true, deep: true }
  )

  function onLoaded() {
    applyModel(pendingModel ?? props.modelValue ?? {})
    pendingModel = null
  }

  /** 字段值变化实时同步父级 v-model */
  function onFieldChange() {
    emit('update:modelValue', (runtimeRef.value?.getModel() || {}) as DeliveryFormData)
  }

  /** 校验交付信息表单，供父组件提交前调用 */
  async function validate(): Promise<boolean> {
    if (!runtimeRef.value) return true
    return runtimeRef.value.validate()
  }

  defineExpose({ validate })
</script>

<style lang="scss" scoped>
  .delivery-info-form {
    margin-top: 8px;
  }
</style>
