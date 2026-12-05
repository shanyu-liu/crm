<!-- 投标费用收款账号清单子表（费用申请表单 / 费用详情 / 审批详情共用）；
     须置于父表单 ElForm 内，行内校验走父表单上下文 -->
<template>
  <div class="fee-account-table">
    <ElTable :data="modelValue" border empty-text="暂无账号">
      <ElTableColumn label="帐户" min-width="180">
        <template #default="{ row, $index }">
          <ElFormItem
            :prop="`accounts.${$index}.accountName`"
            :rules="rulesOf('accountName')"
            label-width="0"
            class="cell-form-item"
          >
            <ElInput
              v-model="row.accountName"
              :disabled="readonly"
              placeholder="帐户"
              aria-label="帐户"
            />
          </ElFormItem>
        </template>
      </ElTableColumn>
      <ElTableColumn label="总行" min-width="170">
        <template #default="{ row, $index }">
          <ElFormItem
            :prop="`accounts.${$index}.bankName`"
            :rules="rulesOf('bankName')"
            label-width="0"
            class="cell-form-item"
          >
            <ElSelect
              v-model="row.bankName"
              :disabled="readonly"
              filterable
              clearable
              placeholder="请选择"
              aria-label="总行"
              @change="row.branchName = ''"
            >
              <ElOption v-for="b in BANK_OPTIONS" :key="b" :label="b" :value="b" />
            </ElSelect>
          </ElFormItem>
        </template>
      </ElTableColumn>
      <ElTableColumn label="开户行" min-width="200">
        <template #default="{ row, $index }">
          <ElFormItem
            :prop="`accounts.${$index}.branchName`"
            :rules="rulesOf('branchName')"
            label-width="0"
            class="cell-form-item"
          >
            <!-- 开户行随总行给出常用分行，也可直接输入支行全称 -->
            <ElSelect
              v-model="row.branchName"
              :disabled="readonly"
              filterable
              allow-create
              default-first-option
              clearable
              placeholder="请选择或输入"
              aria-label="开户行"
            >
              <ElOption v-for="b in branchesOf(row.bankName)" :key="b" :label="b" :value="b" />
            </ElSelect>
          </ElFormItem>
        </template>
      </ElTableColumn>
      <ElTableColumn label="银行账号" min-width="200">
        <template #default="{ row, $index }">
          <ElFormItem
            :prop="`accounts.${$index}.accountNo`"
            :rules="rulesOf('accountNo')"
            label-width="0"
            class="cell-form-item"
          >
            <ElInput
              v-model="row.accountNo"
              :disabled="readonly"
              maxlength="32"
              placeholder="银行账号"
              aria-label="银行账号"
            />
          </ElFormItem>
        </template>
      </ElTableColumn>
      <ElTableColumn label="金额" min-width="150">
        <template #default="{ row, $index }">
          <ElFormItem
            :prop="`accounts.${$index}.amount`"
            :rules="rulesOf('amount')"
            label-width="0"
            class="cell-form-item"
          >
            <ElInputNumber
              v-model="row.amount"
              :disabled="readonly"
              :min="0"
              :precision="2"
              :controls="false"
              aria-label="金额"
              class="full-width"
            />
          </ElFormItem>
        </template>
      </ElTableColumn>
      <ElTableColumn label="收款对象" min-width="150">
        <template #default="{ row, $index }">
          <ElFormItem
            :prop="`accounts.${$index}.payeeType`"
            :rules="rulesOf('payeeType')"
            label-width="0"
            class="cell-form-item"
          >
            <ElSelect
              v-model="row.payeeType"
              :disabled="readonly"
              placeholder="请选择"
              aria-label="收款对象"
            >
              <ElOption v-for="p in payeeOptions" :key="p" :label="p" :value="p" />
            </ElSelect>
          </ElFormItem>
        </template>
      </ElTableColumn>
      <!-- 扩展列（投标费用申请启用）：是否基本户（默认是）/ 打款备注 -->
      <ElTableColumn v-if="extraColumns" label="是否基本户" width="120">
        <template #default="{ row }">
          <ElSelect v-model="row.isBasicAccount" :disabled="readonly">
            <ElOption v-for="o in BASIC_ACCOUNT_OPTIONS" :key="o" :label="o" :value="o" />
          </ElSelect>
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="extraColumns" label="打款备注" min-width="180">
        <template #default="{ row }">
          <ElInput
            v-model="row.payRemark"
            :disabled="readonly"
            maxlength="100"
            placeholder="打款备注"
          />
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="!readonly" label="操作" width="80" align="left">
        <template #default="{ $index }">
          <ElButton link type="danger" @click="removeRow($index)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    <ElButton v-if="!readonly" class="add-row" :icon="Plus" text type="primary" @click="addRow"
      >新增账号</ElButton
    >
  </div>
</template>

<script setup lang="ts">
  import { Plus } from '@element-plus/icons-vue'
  import { FEE_PAYEE_TYPE_OPTIONS, type PaymentAccount } from '@/api/biddingFee'
  import { BANK_OPTIONS, emptyAccount, isBlankAccount } from './accountTableOptions'

  defineOptions({ name: 'FeeAccountTable' })

  const props = withDefaults(
    defineProps<{
      modelValue: PaymentAccount[]
      readonly?: boolean
      /** 收款对象选项 */
      payeeOptions?: string[]
      /** 显示扩展列「是否基本户 / 打款备注」 */
      extraColumns?: boolean
    }>(),
    {
      readonly: false,
      payeeOptions: () => FEE_PAYEE_TYPE_OPTIONS,
      extraColumns: false
    }
  )

  /** 扩展列所在行：收款账号 + 是否基本户 / 打款备注 */
  type ExtRow = PaymentAccount & { isBasicAccount?: string; payRemark?: string }
  const BASIC_ACCOUNT_OPTIONS = ['是', '否']
  const emit = defineEmits<{ 'update:modelValue': [value: PaymentAccount[]] }>()

  // 账号清单六列均必填；金额默认 0，须大于 0 才算填写
  // 整行空白不在行内报错：投标费用默认带一条空白行、提交时剔除，否则失焦即提前标红；
  // 「至少一条 / 空白行」由父组件提交时兜底
  type Callback = (e?: Error) => void
  const rowRule = (message: string, filled: (v: unknown) => boolean, trigger = 'blur') => [
    {
      trigger,
      validator: (rule: { field?: string }, value: unknown, callback: Callback) => {
        // prop 形如 accounts.0.accountName，取下标定位所在行
        const index = Number(String(rule.field ?? '').split('.')[1])
        if (filled(value) || isBlankAccount(props.modelValue[index])) callback()
        else callback(new Error(message))
      }
    }
  ]
  const hasText = (v: unknown) => String(v ?? '').trim() !== ''
  const ROW_RULES = {
    accountName: rowRule('帐户不能为空', hasText),
    bankName: rowRule('总行不能为空', hasText, 'change'),
    branchName: rowRule('开户行不能为空', hasText, 'change'),
    accountNo: rowRule('银行账号不能为空', hasText),
    amount: rowRule('金额须大于 0', (v) => Number(v) > 0),
    payeeType: rowRule('收款对象不能为空', hasText, 'change')
  }
  type RowField = keyof typeof ROW_RULES
  /** 只读回显不挂规则：避免被外层表单（如有）的 validate 误收 */
  const rulesOf = (field: RowField) => (props.readonly ? undefined : ROW_RULES[field])

  /** 常用分行：按总行拼接，非穷举 */
  const BRANCH_CITIES = ['北京分行营业部', '上海分行营业部', '杭州分行营业部', '广州分行营业部']
  function branchesOf(bank: string) {
    return bank ? BRANCH_CITIES.map((c) => `${bank}${c}`) : []
  }

  function addRow() {
    // 扩展列启用时新行带默认值：是否基本户默认「是」
    const row: ExtRow = props.extraColumns
      ? { ...emptyAccount(), isBasicAccount: '是', payRemark: '' }
      : emptyAccount()
    emit('update:modelValue', [...props.modelValue, row])
  }
  function removeRow(index: number) {
    emit(
      'update:modelValue',
      props.modelValue.filter((_, i) => i !== index)
    )
  }
</script>

<style lang="scss" scoped>
  .fee-account-table {
    width: 100%;

    .full-width {
      width: 100%;
    }

    /* 行内校验项：去掉表单项默认下边距，错误提示留在单元格内 */
    .cell-form-item {
      margin-bottom: 0;

      /* 报错默认绝对定位会溢出单元格、压到下一行；改为文档流撑开行高 */
      :deep(.el-form-item__error) {
        position: static;
        padding-top: 2px;
      }
    }

    .add-row {
      width: 100%;
      margin-top: 8px;
    }
  }
</style>
