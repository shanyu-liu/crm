<!-- 经营费用报销「报销明细」多卡片子表：须置于父表单 ElForm 内，行内校验走父表单上下文。
     日常：预算科目/报销内容/发生日期/单据张数/专票/含税/进项增值税/不含税；
     公摊：项目名称/发生日期/单据张数/专票/含税/不含税（批量导入的行另显公摊部门与费用所属年份）。
     两者都有「是否长期摊销费用」，打开后必填摊销开始/结束月份 -->
<template>
  <div class="reimburse-items">
    <div v-for="(item, i) in items" :key="i" class="expense-card">
      <div class="expense-card__head">
        <span class="expense-card__title">明细 {{ i + 1 }}</span>
        <ElButton
          v-if="!readonly && items.length > 1"
          link
          type="danger"
          :icon="Delete"
          :aria-label="`删除明细 ${i + 1}`"
          @click="items.splice(i, 1)"
          >删除</ElButton
        >
      </div>
      <div class="expense-card__body">
        <ElRow :gutter="16">
          <!-- 首行：日常=预算科目，公摊=项目名称 -->
          <ElCol v-if="shared" :span="16">
            <ElFormItem
              label="项目名称"
              :prop="`items.${i}.biddingId`"
              :rules="reqChange('项目名称')"
            >
              <ElSelect
                v-model="item.biddingId"
                filterable
                placeholder="请选择项目名称"
                class="full"
              >
                <ElOption v-for="p in projects" :key="p.id" :label="p.name" :value="p.id" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol v-else :span="8">
            <ElFormItem
              label="预算科目"
              :prop="`items.${i}.subject`"
              :rules="reqChange('预算科目')"
            >
              <ElSelect v-model="item.subject" placeholder="请选择预算科目" class="full">
                <ElOption v-for="s in REIMBURSE_SUBJECTS" :key="s" :label="s" :value="s" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <!-- 预算系统未接入：余额 / 百分比按设计稿显示 0 -->
          <ElCol :span="8">
            <ElFormItem label="科目预算余额"><span class="amount-value">0</span></ElFormItem>
          </ElCol>
          <ElCol v-if="!shared" :span="8">
            <ElFormItem label="预算支出百分比(%)"
              ><span class="readonly-value">0%</span></ElFormItem
            >
          </ElCol>

          <template v-if="shared && item.shareDeptId">
            <ElCol :span="8">
              <ElFormItem label="公摊部门">
                <span class="readonly-value">{{ deptNameOf(item.shareDeptId) || '-' }}</span>
              </ElFormItem>
            </ElCol>
            <ElCol :span="16">
              <ElFormItem label="费用所属年份">
                <span class="readonly-value">{{ item.feeYear || '-' }}</span>
              </ElFormItem>
            </ElCol>
          </template>

          <ElCol v-if="!shared" :span="8">
            <ElFormItem label="报销内容" :prop="`items.${i}.content`" :rules="reqBlur('报销内容')">
              <ElInput v-model="item.content" maxlength="200" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem
              label="发生日期"
              :prop="`items.${i}.occurDate`"
              :rules="reqChange('发生日期')"
            >
              <ElDatePicker
                v-model="item.occurDate"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择日期"
                class="full"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="单据张数" :prop="`items.${i}.billCount`" :rules="countRule">
              <ElInputNumber
                v-model="item.billCount"
                :min="0"
                :precision="0"
                :controls="false"
                class="full"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="是否增值税专用发票">
              <ElSwitch
                v-model="item.isVatSpecial"
                inline-prompt
                active-text="是"
                inactive-text="否"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="单据总金额(含税)" :prop="`items.${i}.amount`" :rules="amountRule">
              <!-- 改含税金额后不含税回到按「含税 − 进项税」计算（导入值随之失效） -->
              <ElInputNumber
                v-model="item.amount"
                :min="0"
                :precision="2"
                :controls="false"
                class="full"
                @change="item.netAmount = null"
              />
            </ElFormItem>
          </ElCol>
          <!-- 进项增值税由所选发票带出（发票库未接入前恒为 0），不可手填 -->
          <ElCol v-if="!shared" :span="8">
            <ElFormItem label="进项增值税">
              <span class="amount-value">{{ formatAmount(item.tax) }}</span>
            </ElFormItem>
          </ElCol>
          <!-- 不含税为计算值，两类报销统一按只读金额展示 -->
          <ElCol :span="8">
            <ElFormItem label="单据总金额(不含税)">
              <span class="amount-value">{{ formatAmount(itemNetOf(item)) }}</span>
            </ElFormItem>
          </ElCol>

          <ElCol :span="8">
            <ElFormItem label="是否长期摊销费用">
              <ElSwitch
                v-model="item.isLongAmortize"
                inline-prompt
                active-text="是"
                inactive-text="否"
              />
            </ElFormItem>
          </ElCol>
          <template v-if="item.isLongAmortize">
            <ElCol :span="8">
              <ElFormItem
                label="摊销开始月份"
                :prop="`items.${i}.amortizeStart`"
                :rules="reqChange('摊销开始月份')"
              >
                <ElDatePicker
                  v-model="item.amortizeStart"
                  type="month"
                  value-format="YYYY-MM"
                  placeholder="请选择日期"
                  class="full"
                />
              </ElFormItem>
            </ElCol>
            <ElCol :span="8">
              <ElFormItem
                label="摊销结束月份"
                :prop="`items.${i}.amortizeEnd`"
                :rules="endRule(item)"
              >
                <ElDatePicker
                  v-model="item.amortizeEnd"
                  type="month"
                  value-format="YYYY-MM"
                  placeholder="请选择日期"
                  class="full"
                />
              </ElFormItem>
            </ElCol>
          </template>
        </ElRow>
      </div>
    </div>
    <button
      v-if="!readonly"
      type="button"
      class="expense-add"
      @click="items.push(emptyReimburseItem(defaultBiddingId))"
    >
      <ElIcon><Plus /></ElIcon>
      新增报销明细
    </button>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue'
  import { Delete, Plus } from '@element-plus/icons-vue'
  import { REIMBURSE_SUBJECTS, type ReimburseItem, type ReimburseType } from '@/api/biddingFee'
  import { emptyReimburseItem, itemNetOf } from './reimburseForm'
  import { formatAmount } from './transferForm'

  defineOptions({ name: 'ReimburseItems' })

  const props = defineProps<{
    type: ReimburseType
    /** 公摊明细「项目名称」可选项（招投标项目） */
    projects: { id: number; name: string }[]
    /** 公摊新增明细默认带出的项目 */
    defaultBiddingId: number | null
    deptNameOf: (id: number | null) => string
    /** 只读回显（审批单）：隐藏增删明细；控件禁用由父表单 disabled 下发 */
    readonly?: boolean
  }>()
  const items = defineModel<ReimburseItem[]>({ required: true })

  const shared = computed(() => props.type === '公摊报销')

  type Cb = (e?: Error) => void
  const reqChange = (label: string) => ({
    required: true,
    message: `请选择${label}`,
    trigger: 'change'
  })
  const reqBlur = (label: string) => ({
    required: true,
    message: `${label}不能为空`,
    trigger: 'blur'
  })
  const countRule = {
    required: true,
    validator: (_r: unknown, v: unknown, cb: Cb) =>
      Number(v) > 0 ? cb() : cb(new Error('单据张数须大于 0')),
    trigger: 'blur'
  }
  const amountRule = {
    required: true,
    validator: (_r: unknown, v: unknown, cb: Cb) =>
      Number(v) > 0 ? cb() : cb(new Error('金额须大于 0')),
    trigger: 'blur'
  }
  /** 结束月份必填且不早于开始月份 */
  function endRule(item: ReimburseItem) {
    return {
      required: true,
      validator: (_r: unknown, v: string, cb: Cb) => {
        if (!v) return cb(new Error('请选择摊销结束月份'))
        if (item.amortizeStart && v < item.amortizeStart)
          return cb(new Error('结束月份不能早于开始月份'))
        cb()
      },
      trigger: 'change'
    }
  }
</script>

<style lang="scss" scoped>
  // 与结转结算明细卡片（TransferSettleItems）共用
  @use './expenseItems';

  .full {
    width: 100%;
  }

  // ElDatePicker 自带固定宽度，须提高优先级才能撑满列宽
  :deep(.el-date-editor.full) {
    width: 100%;
  }
</style>
