<!-- 费用结转（转项目成本）审批单的发起表单只读回显：与 TransferExpenseDrawer 同分区、同字段、同标签、同顺序
     （其他支出 / 通用结算支出两种版式：基本信息 / 账号或出款清单 / 结算明细 / 其他），整表 disabled -->
<template>
  <p class="transfer-apply-title">
    {{ isOther ? '其他支出' : '通用结算支出' }}（{{ projectType }}）
  </p>
  <ElForm :model="e" disabled label-width="150px" class="transfer-apply-view">
    <section class="form-section">
      <h3 class="section-title">基本信息</h3>
      <ElRow :gutter="16">
        <template v-if="isOther">
          <ElCol :span="8">
            <ElFormItem label="结算类型" required>
              <span class="readonly-value">{{ fee.feeType || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="支付方式"><span class="readonly-value">票据并支付</span></ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="付款内容" required>
              <span class="readonly-value">{{ e.payContent || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="出款单位" required>
              <span class="readonly-value">{{ fee.payerUnit || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="申请部门" required>
              <span class="readonly-value">{{ e.applyDeptName || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="申请人">
              <span class="readonly-value">{{ record.applicant || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="付款金额" required>
              <span class="amount-value">{{ formatAmount(payAmount) }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="出款日期" required>
              <span class="readonly-value">{{ e.payDate || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="数据类型" required>
              <span class="readonly-value">投标费用</span>
            </ElFormItem>
          </ElCol>
        </template>
        <template v-else>
          <ElCol :span="8">
            <ElFormItem label="出款单位" required>
              <span class="readonly-value">{{ fee.payerUnit || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="申请部门" required>
              <span class="readonly-value">{{ e.applyDeptName || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="结算类型" required>
              <span class="readonly-value">其他费用</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="支付方式" required>
              <span class="readonly-value">收票、付款</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="付款方式" required>
              <span class="readonly-value">{{ e.payMethod || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="出款期限" required>
              <span class="readonly-value">{{ e.payDate || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="承诺提供发票时间">
              <span class="readonly-value">{{ e.promisedInvoiceDate || '-' }}</span>
            </ElFormItem>
          </ElCol>
        </template>
        <ElCol :span="8">
          <ElFormItem label="行业线" required>
            <span class="readonly-value">{{ fee.industryLine || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <template v-if="!isOther">
          <ElCol :span="8">
            <ElFormItem label="发起人">
              <span class="readonly-value">{{ record.applicant || '-' }}</span>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="是否招标费用">
              <ElRadioGroup :model-value="true">
                <ElRadio :value="true">是</ElRadio>
                <ElRadio :value="false">否</ElRadio>
              </ElRadioGroup>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="是否跨核算主体出款">
              <ElRadioGroup :model-value="false">
                <ElRadio :value="true">是</ElRadio>
                <ElRadio :value="false">否</ElRadio>
              </ElRadioGroup>
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="是否共管账户">
              <ElRadioGroup :model-value="!!e.isCoManagedAccount">
                <ElRadio :value="true">是</ElRadio>
                <ElRadio :value="false">否</ElRadio>
              </ElRadioGroup>
            </ElFormItem>
          </ElCol>
          <ElCol v-if="isCustomerBorne" :span="8">
            <ElFormItem label="是否延迟支付">
              <ElSwitch
                :model-value="!!e.isDelayPay"
                inline-prompt
                active-text="是"
                inactive-text="否"
              />
            </ElFormItem>
          </ElCol>
        </template>
        <ElCol :span="8">
          <ElFormItem>
            <template #label>
              <LabelTip label="是否全部为电票" :tip="TIP_ELECTRONIC" />
            </template>
            <ElSwitch
              :model-value="!!e.allElectronicInvoice"
              inline-prompt
              active-text="是"
              inactive-text="否"
            />
          </ElFormItem>
        </ElCol>
        <template v-if="!isOther">
          <ElCol v-if="isCustomerBorne" :span="8">
            <ElFormItem>
              <template #label>
                <LabelTip label="是否其他出款" tip="非HRD人员收款勾选“是其他出款”，填写支付信息" />
              </template>
              <ElSwitch
                :model-value="!!e.isOtherPayout"
                inline-prompt
                active-text="是"
                inactive-text="否"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :span="24">
            <ElFormItem label="支出合同">
              <span class="readonly-value">{{ contractText }}</span>
            </ElFormItem>
          </ElCol>
        </template>
      </ElRow>
    </section>
    <section class="form-section">
      <h3 class="section-title">
        {{ isOther ? '账号清单' : '出款清单' }}
        <span v-if="!isOther" class="section-sub">(总计: {{ formatAmount(accountTotal) }})</span>
      </h3>
      <ElTable :data="e.accounts || []" border class="detail-table">
        <ElTableColumn prop="accountName" label="帐户" align="center" min-width="160" />
        <ElTableColumn prop="bankName" label="总行" align="center" min-width="160" />
        <ElTableColumn prop="branchName" label="开户行" align="center" min-width="160" />
        <ElTableColumn prop="accountNo" label="银行账号" align="center" min-width="160" />
        <ElTableColumn label="金额" align="right" min-width="160">
          <template #default="{ row }">{{ formatAmount(row.amount) }}</template>
        </ElTableColumn>
        <ElTableColumn prop="payeeType" label="收款对象" align="center" min-width="140" />
      </ElTable>
    </section>

    <section class="form-section">
      <h3 class="section-title">结算明细</h3>
      <div class="summary-bar">
        <span v-if="isOther"
          >结转金额(含税)合计<b>{{ formatAmount(payAmount) }}</b></span
        >
        <template v-else>
          <span
            >收票(含税)合计<b>{{ formatAmount(payAmount) }}</b></span
          >
          <span
            >付款(含税)合计<b>{{ formatAmount(payAmount) }}</b></span
          >
        </template>
        <!-- 与发起抽屉同：超出可结转额度时改为警示文案 -->
        <span
          class="summary-bar__status"
          :class="payAmount > max ? 'summary-bar__status--warn' : ''"
          >{{
            payAmount > max
              ? `超出可结转 ${formatAmount(payAmount - max)} 元`
              : `本次可结转 ${formatAmount(max)} 元`
          }}</span
        >
      </div>
      <TransferSettleItems
        :model-value="e.items || []"
        :kind="kind"
        :category="category"
        :projects="projects"
        :show-ratio="projectType === '自营型项目'"
        readonly
      />
    </section>

    <section class="form-section">
      <h3 class="section-title">{{ isOther ? '其他信息' : '其他' }}</h3>
      <ElFormItem label="备注">
        <span class="readonly-value">{{ e.remark || '-' }}</span>
      </ElFormItem>
      <ElFormItem>
        <template #label>
          <LabelTip label="附件1" tip="仅可上传智慧报销中无法识别的电子发票" />
        </template>
        <AttachmentListView :model-value="e.attachments" />
      </ElFormItem>
      <ElFormItem label="附件2(其他)">
        <AttachmentListView :model-value="e.otherAttachments" />
      </ElFormItem>
    </section>
  </ElForm>
</template>
<script setup lang="ts">
  // 结转表单只读：expense 为申请时提交的表单；结算明细项目信息按交付项目实时取（同发起抽屉）
  import { computed, onMounted, ref } from 'vue'
  import {
    getTransferProjects,
    TRANSFER_DELIVERY_CATEGORY,
    TRANSFER_FORM_KIND,
    type TransferProjectOption
  } from '@/api/biddingFee'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import LabelTip from '@/views/bidding/fee/components/TransferLabelTip.vue'
  import TransferSettleItems from '@/views/bidding/fee/components/TransferSettleItems.vue'
  import { formatAmount } from '@/views/bidding/fee/components/transferForm'

  defineOptions({ name: 'TransferApplyView' })

  const props = defineProps<{
    /** 结转申请单（含 expense 表单、projectType、repayableSnapshot 申请时可结转金额） */
    record: Record<string, any>
    /** 所属费用 */
    fee: Record<string, any>
  }>()

  const TIP_ELECTRONIC =
    '整单发票均为电子发票时，选择为“是”；整单发票中有纸质发票和其他单据类型时，选择为“否”。'

  const e = computed<Record<string, any>>(() => props.record.expense || {})
  const projectType = computed(() => String(props.record.projectType || ''))
  const kind = computed(() => TRANSFER_FORM_KIND[projectType.value] || 'other')
  const isOther = computed(() => kind.value === 'other')
  const isCustomerBorne = computed(() => projectType.value === '支撑型项目（客户承担）')
  const category = computed(() => TRANSFER_DELIVERY_CATEGORY[projectType.value] || '')

  const payAmount = computed(() => Number(props.record.amount) || 0)
  const accountTotal = computed(() =>
    (e.value.accounts || []).reduce((s: number, a: any) => s + (Number(a.amount) || 0), 0)
  )
  // 可结转金额取申请时快照，存量记录无快照时回落结转金额本身
  const max = computed(() => Number(props.record.repayableSnapshot ?? payAmount.value) || 0)

  const contractText = computed(() => {
    const list: { code: string; name: string }[] = e.value.contracts || []
    return list.length ? list.map((c) => `${c.code} ${c.name}`.trim()).join('、') : '-'
  })

  // 结算明细「项目名称 / 项目部 / 客户单位 / 现金流剩余额度」与发起抽屉同源取交付项目；
  // 先用明细自带的项目名称兜底（列表未返回 / 请求失败 / 项目已不在列表时不显示裸 id），再合并列表
  const remoteProjects = ref<TransferProjectOption[]>([])
  const projects = computed<TransferProjectOption[]>(() => {
    const fallback = (e.value.items || [])
      .filter(
        (it: any) =>
          it.projectId != null && !remoteProjects.value.some((p) => p.id === it.projectId)
      )
      .map((it: any) => ({
        id: it.projectId,
        name: it.projectName || `项目#${it.projectId}`
      })) as TransferProjectOption[]
    return [...remoteProjects.value, ...fallback]
  })
  onMounted(async () => {
    try {
      const { data } = await getTransferProjects({ deliveryCategory: category.value })
      remoteProjects.value = data || []
    } catch {
      remoteProjects.value = []
    }
  })
</script>
<style lang="scss" scoped>
  @use '@/views/bidding/fee/components/expenseForm';

  /* 版式标题：对应发起抽屉标题「其他支出 / 通用结算支出（项目类型）」 */
  .transfer-apply-title {
    margin: 0 0 12px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
