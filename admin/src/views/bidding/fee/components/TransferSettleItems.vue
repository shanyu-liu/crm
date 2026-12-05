<!-- 结转结算明细：多卡片子表（一卡一个结算所属项目），须置于父表单 ElForm 内，行内校验走父表单上下文。
     kind=other（其他支出）：项目名称/专票/抵扣成本/金额(含税)/税金/不含税/实际收票/实际付款；
     kind=general（通用结算支出）：另带项目预算剩余、项目部、客户单位、结算内容，showRatio 再加预算剩余占比 -->
<template>
  <div class="settle-items">
    <div v-for="(item, i) in items" :key="i" class="expense-card">
      <div class="expense-card__head">
        <span class="expense-card__title">{{
          kind === 'other' ? `明细 ${i + 1}` : `结算所属项目 ${i + 1}`
        }}</span>
        <ElButton
          v-if="!readonly && items.length > 1"
          link
          type="danger"
          :icon="Delete"
          :aria-label="`删除第 ${i + 1} 条`"
          @click="items.splice(i, 1)"
          >删除</ElButton
        >
      </div>
      <div class="expense-card__body">
        <ElRow :gutter="16">
          <ElCol :span="kind === 'other' ? 16 : 8">
            <ElFormItem
              :prop="`items.${i}.projectId`"
              :rules="{ required: true, message: '请选择项目名称', trigger: 'change' }"
            >
              <template #label>
                <LabelTip label="项目名称" :tip="`仅可选择交付类别为「${category}」的交付项目`" />
              </template>
              <ElSelect
                v-model="item.projectId"
                filterable
                clearable
                placeholder="请选择项目"
                class="full-width"
              >
                <ElOption v-for="p in projects" :key="p.id" :label="p.name" :value="p.id" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <template v-if="kind === 'general'">
            <ElCol :span="8">
              <ElFormItem label="项目收票预算剩余"><span class="amount-value">-</span></ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem label="项目付款预算剩余"><span class="amount-value">-</span></ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem label="项目部名称">
                <span class="readonly-value">{{ projectOf(item)?.unitName || '-' }}</span>
              </ElFormItem>
            </ElCol>
            <template v-if="showRatio">
              <ElCol :span="8">
                <ElFormItem>
                  <template #label>
                    <LabelTip label="项目收票预算剩余占比" tip="项目收票预算剩余 ÷ 项目收票预算" />
                  </template>
                  -
                </ElFormItem>
              </ElCol>
              <ElCol :span="8">
                <ElFormItem>
                  <template #label>
                    <LabelTip label="项目付款预算剩余占比" tip="项目付款预算剩余 ÷ 项目付款预算" />
                  </template>
                  -
                </ElFormItem>
              </ElCol>
            </template>
            <!-- 有占比时客户单位与结算内容同排，避免客户单位独占一整行 -->
            <ElCol :span="showRatio ? 8 : 16">
              <ElFormItem label="项目所属客户单位">
                <span class="readonly-value">{{ projectOf(item)?.customerName || '-' }}</span>
              </ElFormItem>
            </ElCol>
            <ElCol :span="16">
              <ElFormItem
                label="结算内容"
                :prop="`items.${i}.content`"
                :rules="{ required: true, message: '结算内容不能为空', trigger: 'blur' }"
              >
                <ElInput v-model="item.content" maxlength="200" placeholder="请输入结算内容" />
              </ElFormItem>
            </ElCol>
          </template>
          <ElCol :span="8">
            <ElFormItem label="是否为增值税专用发票" :label-width="LONG_LABEL_WIDTH">
              <ElSwitch
                v-model="item.isVatSpecial"
                inline-prompt
                active-text="是"
                inactive-text="否"
                @change="onVatSpecialChange(item, i)"
              />
            </ElFormItem>
          </ElCol>
          <!-- 其他支出：「是否抵扣项目成本」紧跟专票；通用结算支出放到金额行之后 -->
          <ElCol v-if="kind === 'other'" :span="8">
            <ElFormItem label="是否抵扣项目成本">
              <ElSwitch
                v-model="item.deductCost"
                inline-prompt
                active-text="是"
                inactive-text="否"
              />
            </ElFormItem>
          </ElCol>
          <!-- 通用结算支出占用交付立项现金流额度：同一项目多张卡片合并计算 -->
          <template v-else>
            <ElCol :span="8">
              <ElFormItem>
                <template #label>
                  <LabelTip
                    label="现金流剩余额度"
                    tip="交付立项现金流额度 − 审批中及已通过的结转占用；同一项目多条明细合计不得超出"
                  />
                </template>
                <span class="amount-value" :class="{ 'quota-over': overQuota(item) }">{{
                  projectOf(item) ? formatAmount(projectOf(item)!.cashRemaining) : '-'
                }}</span>
              </ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <!-- 专票才有进项税率；非专票留空占位保持栅格对齐 -->
              <ElFormItem
                v-if="item.isVatSpecial"
                label="进项增值税税率"
                :prop="`items.${i}.taxRate`"
                :rules="{ required: true, message: '请选择进项增值税税率', trigger: 'change' }"
              >
                <ElSelect v-model="item.taxRate" placeholder="请选择" class="full-width">
                  <ElOption v-for="r in INPUT_TAX_RATES" :key="r" :label="r" :value="r" />
                </ElSelect>
              </ElFormItem>
            </ElCol>
          </template>
          <ElCol :span="8">
            <ElFormItem
              :label="kind === 'other' ? '金额(含税)' : '结算金额(含税)'"
              :prop="`items.${i}.amount`"
              :rules="amountRule"
            >
              <ElInputNumber
                v-model="item.amount"
                :min="0"
                :precision="2"
                :controls="false"
                class="full-width"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <!-- 专票：税金可填（通用结算支出必填）；非专票恒为 0 不可填 -->
            <ElFormItem
              :label="kind === 'other' ? '税金' : '进项增值税'"
              :prop="`items.${i}.tax`"
              :rules="item.isVatSpecial ? taxRule(item) : undefined"
            >
              <ElInputNumber
                v-if="item.isVatSpecial"
                v-model="item.tax"
                :min="0"
                :precision="2"
                :controls="false"
                class="full-width"
              />
              <span v-else class="amount-value">{{ formatAmount(0) }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem :label="kind === 'other' ? '金额(不含税)' : '结算金额(不含税)'">
              <span class="amount-value">{{ formatAmount(netOf(item)) }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol v-if="kind === 'general'" :span="8">
            <ElFormItem label="增值税是否抵扣项目成本" :label-width="LONG_LABEL_WIDTH">
              <ElSwitch
                v-model="item.deductCost"
                inline-prompt
                active-text="是"
                inactive-text="否"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="本次项目实际收票">
              <span class="amount-value">{{ formatAmount(item.amount) }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="本次项目实际付款">
              <span class="amount-value">{{ formatAmount(item.amount) }}</span>
            </ElFormItem>
          </ElCol>
        </ElRow>
      </div>
    </div>
    <button
      v-if="!readonly"
      type="button"
      class="expense-add"
      @click="items.push(emptySettleItem())"
    >
      <ElIcon><Plus /></ElIcon>
      {{ kind === 'other' ? '新增明细' : '新增结算所属项目' }}
    </button>
  </div>
</template>

<script setup lang="ts">
  import { Delete, Plus } from '@element-plus/icons-vue'
  import type {
    TransferFormKind,
    TransferProjectOption,
    TransferSettleItem
  } from '@/api/biddingFee'
  import LabelTip from './TransferLabelTip.vue'
  import { inject } from 'vue'
  import { formContextKey } from 'element-plus'
  import { emptySettleItem, formatAmount, INPUT_TAX_RATES, netOf } from './transferForm'

  defineOptions({ name: 'TransferSettleItems' })

  // 10 字标签在父表单 150px 下会折行，单独放宽（开关控件本身很窄，不挤占内容区）
  const LONG_LABEL_WIDTH = '180px'

  const props = defineProps<{
    kind: TransferFormKind
    /** 可选交付类别，用于项目名称提示 */
    category: string
    projects: TransferProjectOption[]
    /** 是否展示预算剩余占比（自营型） */
    showRatio?: boolean
    readonly?: boolean
  }>()
  const items = defineModel<TransferSettleItem[]>({ required: true })

  const projectOf = (item: TransferSettleItem) =>
    props.projects.find((p) => p.id === item.projectId)

  /** 同一项目全部明细的结算金额合计（额度按项目占用） */
  function projectSum(projectId: number | null) {
    return items.value
      .filter((it) => it.projectId === projectId)
      .reduce((s, it) => s + (Number(it.amount) || 0), 0)
  }
  /** 通用结算支出：该项目明细合计超出现金流剩余额度 */
  function overQuota(item: TransferSettleItem) {
    const p = projectOf(item)
    return props.kind === 'general' && !!p && projectSum(p.id) > p.cashRemaining
  }

  // 父表单上下文：关闭专票时清掉税金的残留校验提示
  const formContext = inject(formContextKey, undefined)

  /** 切换专票：关闭时税率与税金归零 */
  function onVatSpecialChange(item: TransferSettleItem, i: number) {
    if (item.isVatSpecial) return
    item.taxRate = ''
    item.tax = 0
    formContext?.clearValidate([`items.${i}.tax`])
  }

  /** 专票税金：通用结算支出必填；均不得超过含税金额 */
  function taxRule(item: TransferSettleItem) {
    return {
      required: props.kind === 'general',
      validator: (_r: unknown, v: unknown, cb: (e?: Error) => void) => {
        // 默认值为 0，必填须按 > 0 判断，否则不填也能通过
        if (props.kind === 'general' && !(Number(v) > 0)) {
          return cb(new Error('请输入进项增值税'))
        }
        return Number(v) > (Number(item.amount) || 0) ? cb(new Error('税金不能超过含税金额')) : cb()
      },
      trigger: 'blur'
    }
  }

  const amountRule = {
    validator: (_r: unknown, v: unknown, cb: (e?: Error) => void) =>
      Number(v) > 0 ? cb() : cb(new Error('金额须大于 0')),
    trigger: 'blur'
  }
</script>

<style lang="scss" scoped>
  // 与报销明细卡片（ReimburseItems）共用
  @use './expenseItems';

  .quota-over {
    font-weight: 600;
    color: var(--el-color-danger);
  }
</style>
