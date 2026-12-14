<!--
  交付信息表单：随合同交付业务类别（支撑型/自营型、紧密型）配置驱动渲染
  字段由「页面字段编排」维护（contract/contract_draft/delivery_support|delivery_tight），
  条件显隐/必填走运行时联动规则，两类选项由字段定义的 enumCode 从枚举字典取（对照见 deliveryOptions.ts）。
  两类（2026-10 新字段表）共有的页面级交互（引擎表达不了）：附件/富文本控件、职务侵权释义提示、
  计提标准随计提方式切换单位、父字段变更时清空隐藏子字段；
  支撑型独有：风险金按业务类型（全风险/岗位外包/业务外包）锁定为「是」；
  紧密型独有：「非国企单位信息」组仅客户所属类别≠国企 时出现，整组取自客户档案只读展示
-->
<template>
  <div class="delivery-info-form">
    <h3 class="form-section-title"> 交付信息（{{ category }}） </h3>
    <!-- 切换类别时以 subModule 为 key 强制重挂，避免另一类别字段值残留 -->
    <DynamicFormRuntime
      :key="subModule"
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_draft"
      :sub-module="subModule"
      label-width="200px"
      :hidden-codes="hiddenCodes"
      @loaded="onLoaded"
      @field-change="onFieldChange"
    >
      <!-- 以下插槽按编码生效：位置里没编排该编码时插槽不渲染 -->
      <!-- 历史合同的单值在控件内按一项回显，用户修改时才写入数组 -->
      <template #field:invoiceTaxRate="{ row, value, set, context }">
        <DynamicFieldControl
          :field-type="row.fieldType"
          dict-code="invoiceTaxRate"
          :model-value="Array.isArray(value) ? value : value ? [value] : []"
          :placeholder="row.placeholder"
          :searchable="row.searchable"
          :context="context"
          @update:model-value="set"
        />
      </template>
      <!-- 垫资确权方式：真实附件上传（垫资函/邮件截图等），清空记 null 防绕过必填 -->
      <template #field:advanceConfirmFile="{ value, set }">
        <CustomerAttachmentField
          :model-value="Array.isArray(value) ? (value as CustomerAttachment[]) : []"
          :accept="ADVANCE_CONFIRM_ACCEPT"
          tip="垫资函、邮件截图等"
          @update:model-value="set($event.length ? $event : null)"
        />
      </template>
      <!-- 法务报审意见：真实附件上传（存 { name, size }[]）；清空时记 null，否则空数组会绕过必填校验 -->
      <template #field:legalOpinionFile="{ value, set }">
        <CustomerAttachmentField
          :model-value="Array.isArray(value) ? (value as CustomerAttachment[]) : []"
          :accept="LEGAL_OPINION_ACCEPT"
          tip="法务报审意见"
          @update:model-value="set($event.length ? $event : null)"
        />
      </template>
      <template #field:contractChanges="{ value, set }">
        <RichTextField
          :model-value="value as string"
          placeholder="请输入合同修改之处"
          @update:model-value="set"
        />
      </template>
      <!-- 紧密型非国企组：取自客户档案只读展示，要改去客户档案改（档案缺值时必填校验会拦下提交） -->
      <template v-for="code in NON_SOE_CODES" :key="code" #[`field:${code}`]="{ value }">
        <span class="from-customer">
          <AttachmentListView
            v-if="Array.isArray(value) && value.length"
            :model-value="value as CustomerAttachment[]"
          />
          <template v-else>{{ nonSoeText(value) }}</template>
          <span class="from-customer__hint">{{
            nonSoeText(value) === '-' ? '客户档案未填写，请先完善客户档案' : '取自客户档案'
          }}</span>
        </span>
      </template>
      <!-- 风险金：命中锁定业务类型时固定为「是」不可改 -->
      <template #field:riskFundAccrue="{ row, value, set, context }">
        <DynamicFieldControl
          :field-type="row.fieldType"
          dict-code="riskFundAccrue"
          :model-value="value"
          :placeholder="row.placeholder"
          :disabled="riskFundLocked"
          :context="context"
          @update:model-value="set"
        />
      </template>
      <!-- 计提标准：按人数填数字（元/人），按收入金额填比例（%） -->
      <template #field:riskFundStandard="{ value, set }">
        <div class="unit-input">
          <ElInputNumber
            :model-value="toNumber(value)"
            :min="0"
            :precision="riskFundMode === '收入金额' ? 2 : undefined"
            :controls="false"
            :disabled="!riskFundMode"
            :placeholder="riskFundMode ? '请输入计提标准' : '请先选择计提方式'"
            style="width: 100%"
            @update:model-value="set"
          />
          <span v-if="riskFundUnit" class="unit-input__unit">{{ riskFundUnit }}</span>
        </div>
      </template>
      <!-- 职务侵权三字段：标签后附释义提示 -->
      <template v-for="code in tortSlots" :key="code" #[`label:${code}`]="{ row }">
        <span class="tip-label">
          {{ row.dictName }}
          <ElTooltip :content="TORT_TIP" placement="top" :show-after="200">
            <ElIcon class="tip-label__icon" tabindex="0" aria-label="职务侵权释义"
              ><QuestionFilled
            /></ElIcon>
          </ElTooltip>
        </span>
      </template>
    </DynamicFormRuntime>
  </div>
</template>
<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { QuestionFilled } from '@element-plus/icons-vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import DynamicFieldControl from '@/components/DynamicForm/DynamicFieldControl.vue'
  import { fieldKey } from '@/components/DynamicForm/fieldKey'
  import CustomerAttachmentField from '@/views/customer/archive/components/CustomerAttachmentField.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { isNonSoeCategory } from '@/views/customer/archive/constants'
  import type { Customer, CustomerAttachment } from '@/api/customer'
  import RichTextField from './RichTextField.vue'
  import type { DeliveryFormData } from './deliveryInfoSchema'
  import { TORT_TIP, RISK_FUND_LOCKED_TYPES } from './deliveryOptions'

  defineOptions({ name: 'DeliveryInfoForm' })

  const props = defineProps<{
    /** 交付业务类别：支撑型/自营型 | 紧密型 */
    category: string
    /** 交付信息数据 */
    modelValue: DeliveryFormData
    /** 合同所选客户（紧密型据其所属类别决定非国企组显隐，并从档案带出该组字段） */
    customer?: Customer | null
  }>()
  const emit = defineEmits<{ 'update:modelValue': [value: DeliveryFormData] }>()

  // 职务侵权三字段控件旁附释义提示（两类字段表都有）
  const tortSlots = ['tortAgreementMode', 'tortHandling', 'tortBearing']
  // 法务报审意见附件格式：PDF / Word
  const LEGAL_OPINION_ACCEPT = '.pdf,.doc,.docx'
  // 垫资确权材料格式：垫资函（PDF/Word）或邮件截图（JPG/JPEG/PNG）
  const ADVANCE_CONFIRM_ACCEPT = '.pdf,.doc,.docx,.png,.jpg,.jpeg'

  /** 非国企组标题节点的编码（编排里 nodeType=group，hiddenCodes 按 dictCode 过滤，故需专属编码） */
  const NON_SOE_GROUP = 'nonSoeGroup'
  /** 紧密型「非国企单位信息」组：编码与客户档案 non_soe_info 一致，选客户时整组带出 */
  const NON_SOE_CODES = [
    'establishDate',
    'taxClearanceStatus',
    'taxClearanceFiles',
    'taxClearanceReason',
    'soeProjectExperience',
    'soeProjectExample',
    'clientPartyAName'
  ]

  const isTight = computed(() => props.category === '紧密型')
  // 类别 → 编排位置子模块
  const subModule = computed(() => (isTight.value ? 'delivery_tight' : 'delivery_support'))

  /**
   * 父字段 → 子字段级联：父值不等于 when 时子字段被联动规则隐藏，这里同步清空，
   * 否则隐藏前填过的值会随提交落库。子字段自身也可能是父（垫资形式→确权方式），递归清
   */
  type CascadeRule = { when: string; children: string[] }
  const CASCADE: Record<string, CascadeRule[]> = {
    taxStandard: [{ when: '其他', children: ['taxStandardOther'] }],
    allowAdvance: [
      {
        when: '是',
        children: ['advanceForm', 'maxAdvanceAmount', 'advancePeriod', 'advanceInterest']
      }
    ],
    advanceForm: [{ when: '协议垫资', children: ['advanceConfirmFile'] }],
    disabilityFund: [{ when: '是', children: ['disabilityFundRule'] }],
    unionFee: [{ when: '是', children: ['unionFeeRule'] }],
    recruitFee: [{ when: '是', children: ['recruitFeeRule'] }],
    riskFundAccrue: [{ when: '是', children: ['riskFundMode', 'riskFundStandard'] }],
    hasReserve: [{ when: '是', children: ['reserveBase', 'reserveRatio'] }],
    // 一个父字段两个互斥分支：「是」传报审意见、「否」选免法审原因
    legalOpinion: [
      { when: '是', children: ['legalOpinionFile'] },
      { when: '否', children: ['legalExemptReason'] }
    ],
    taxClearanceStatus: [
      { when: '有', children: ['taxClearanceFiles'] },
      { when: '无', children: ['taxClearanceReason'] }
    ],
    soeProjectExperience: [{ when: '是', children: ['soeProjectExample'] }]
  }
  // 紧密型字段表未给这些字段写出现条件（常显），父字段变更时不清空
  const TIGHT_ALWAYS_SHOWN = ['disabilityFundRule']

  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  // 当前位置实际编排的编码：级联清空只写本位置有的键，避免往另一类别的数据里塞 null 键
  const loadedCodes = new Set<string>()
  // 页面级交互依赖的两个源字段镜像（运行时 model 非响应式暴露）
  const businessType = ref('')
  const riskFundMode = ref('')

  // 支撑型字段表要求：全风险/岗位外包/业务外包时风险金锁定为「是」（紧密型字段表无此规则）
  const riskFundLocked = computed(
    () => !isTight.value && RISK_FUND_LOCKED_TYPES.includes(businessType.value)
  )
  const riskFundUnit = computed(() =>
    riskFundMode.value === '人数' ? '元/人' : riskFundMode.value === '收入金额' ? '%' : ''
  )

  // 非国企组只对紧密型、且已选客户的所属类别不是国企时出现；未选客户时不出现（选了再带出）
  const showNonSoe = computed(() => isTight.value && isNonSoeCategory(props.customer?.category))
  const hiddenCodes = computed(() =>
    !isTight.value || showNonSoe.value ? [] : [NON_SOE_GROUP, ...NON_SOE_CODES]
  )

  /** 计提标准输入框只接受数字，空值交给 ElInputNumber 显示占位 */
  function toNumber(v: unknown): number | undefined {
    return typeof v === 'number' ? v : undefined
  }

  /** 非国企组只读文本：附件列文件名，空值显示「-」 */
  function nonSoeText(v: unknown): string {
    if (Array.isArray(v)) {
      return v.length ? (v as CustomerAttachment[]).map((f) => f.name).join('、') : '-'
    }
    return v === undefined || v === null || v === '' ? '-' : String(v)
  }

  /** 写入单个字段（仅限本位置编排的编码） */
  function put(code: string, value: unknown) {
    if (loadedCodes.has(code)) runtimeRef.value?.setField(code, value)
  }

  /** 运行时当前值（读值用 getValue：不受字段权限只读键剔除影响，setField 之后读到的即新值） */
  function cur(code: string): unknown {
    return runtimeRef.value?.getValue(code)
  }

  /** 按父字段当前值清空不该出现的子字段（递归处理多级） */
  function clearHiddenChildren(code: string) {
    const v = cur(code)
    for (const rule of CASCADE[code] || []) {
      if (v === rule.when) continue
      rule.children.forEach((child) => {
        if (!loadedCodes.has(child)) return
        if (isTight.value && TIGHT_ALWAYS_SHOWN.includes(child)) return
        put(child, null)
        clearHiddenChildren(child)
      })
    }
  }

  /** 页面级联动：锁定风险金、计提方式切换清空标准、父字段变更清空隐藏子字段 */
  function applyRules(code: string) {
    if (code === 'businessType') {
      businessType.value = (cur('businessType') as string) || ''
      if (riskFundLocked.value) put('riskFundAccrue', '是')
    } else if (code === 'riskFundMode') {
      // 人数与比例口径不同，切换计提方式后原标准值失去意义
      if (riskFundMode.value && riskFundMode.value !== cur('riskFundMode')) {
        put('riskFundStandard', null)
      }
    }
    clearHiddenChildren(code)
    // 级联可能清掉计提方式（不计提风险金时），镜像随之复位
    riskFundMode.value = (cur('riskFundMode') as string) || ''
  }

  /** 客户档案非国企字段 → 合同交付信息同名字段（附件空数组记 null，与插槽口径一致） */
  function nonSoeFromCustomer(c: Customer): DeliveryFormData {
    const files = c.taxClearanceFiles?.length ? c.taxClearanceFiles.map((f) => ({ ...f })) : null
    return {
      establishDate: c.establishDate || null,
      taxClearanceStatus: c.taxClearanceStatus || null,
      taxClearanceFiles: c.taxClearanceStatus === '有' ? files : null,
      taxClearanceReason: c.taxClearanceStatus === '无' ? c.taxClearanceReason || null : null,
      soeProjectExperience: c.soeProjectExperience || null,
      soeProjectExample: c.soeProjectExperience === '是' ? c.soeProjectExample || null : null,
      // 紧密型字段表里甲方客户名称常显，有档案值就带出
      clientPartyAName: c.clientPartyAName || null
    }
  }

  /**
   * 带出非国企组：整组以客户档案为准（只读，挂载与改选客户时都整组覆盖）；
   * 不该出现时一律清空，避免国企客户的合同带着隐藏的旧值提交
   */
  function applyCustomer() {
    if (!runtimeRef.value || !isTight.value) return
    const c = props.customer
    const src: DeliveryFormData = showNonSoe.value && c ? nonSoeFromCustomer(c) : {}
    for (const code of NON_SOE_CODES) put(code, src[code] ?? null)
  }

  // 运行时懒挂载：组件未就绪时暂存待回填数据，@loaded 后补写
  let pendingModel: DeliveryFormData | null = null

  /** 把父级数据回填进运行时表单 */
  function applyModel(data: DeliveryFormData) {
    runtimeRef.value?.setModel({ ...data })
    businessType.value = (data.businessType as string) || ''
    riskFundMode.value = (data.riskFundMode as string) || ''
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

  /** 把运行时当前值同步给父级（剔除组标题节点占位键） */
  function syncUp() {
    const { [NON_SOE_GROUP]: _group, ...data } = runtimeRef.value?.getModel() || {}
    emit('update:modelValue', data as DeliveryFormData)
  }

  function onLoaded(fields: { dictCode: string; dataKey?: string }[]) {
    loadedCodes.clear()
    // 按数据键登记：put/cur 传入的是交付记录的属性名，编码加实体前缀后仍能对上
    fields.forEach((f) => fieldKey(f) && loadedCodes.add(fieldKey(f)))
    loadedCodes.delete(NON_SOE_GROUP)
    applyModel(pendingModel ?? props.modelValue ?? {})
    pendingModel = null
    // 非国企组以客户档案为准：挂载时整组按当前档案覆盖（编辑回显的旧值也换成档案最新值）
    if (isTight.value) applyCustomer()
    // 回填后按业务类型补一次锁定（存量数据可能早于锁定口径）
    applyRules('businessType')
    // 默认值（支撑型三费默认「否」）与带出值只写进了运行时，需回传父级，否则提交时缺键
    syncUp()
  }

  /** 字段值变化：先执行页面级联动，再实时同步父级 v-model */
  function onFieldChange(dictCode: string) {
    applyRules(dictCode)
    syncUp()
  }

  // 改选客户或客户树晚于表单就绪：整组换成该客户的档案值（所属类别变国企则整组清空）
  watch(
    () => props.customer?.id,
    (id, prev) => {
      if (id === prev || !runtimeRef.value || !loadedCodes.size) return
      applyCustomer()
      syncUp()
    }
  )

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

  .unit-input {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
  }

  .unit-input__unit {
    flex-shrink: 0;
    color: var(--el-text-color-secondary);
  }

  .from-customer {
    display: inline-flex;
    gap: 8px;
    align-items: baseline;
    line-height: 1.5;
    word-break: break-all;
  }

  .from-customer__hint {
    flex-shrink: 0;
    font-size: var(--el-font-size-extra-small);
    color: var(--el-text-color-secondary);
  }

  .tip-label {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  .tip-label__icon {
    color: var(--el-text-color-secondary);
    cursor: help;
  }
</style>
