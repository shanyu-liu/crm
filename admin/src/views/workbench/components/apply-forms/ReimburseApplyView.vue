<!-- 经营费用报销审批单的发起表单只读回显：与 ReimburseFormDrawer 同分区、同字段、同标签、同顺序
     （基本信息 / 冲销明细 / 收款人明细 / 报销明细 / 其他），整表 disabled；下拉值按 id 反查的名称回显 -->
<template>
  <ElForm :model="e" disabled label-width="150px" class="reimburse-apply-view">
    <section class="form-section">
      <h3 class="section-title">基本信息</h3>
      <ElRow :gutter="16">
        <ElCol :span="8">
          <ElFormItem label="部门" required>
            <span class="readonly-value">{{ e.deptName || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="报销人" required>
            <span class="readonly-value">{{ e.reimburserName || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol v-if="shared" :span="8">
          <ElFormItem label="预算科目" required>
            <span class="readonly-value">{{ e.subject || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="出款单位" required>
            <span class="readonly-value">{{ e.payerUnit || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol v-if="shared" :span="8">
          <ElFormItem label="报销内容" required>
            <span class="readonly-value">{{ e.content || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol v-else :span="8">
          <ElFormItem label="项目名称" required>
            <span class="readonly-value">{{ e.biddingName || '-' }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol v-if="shared" :span="8">
          <ElFormItem label="是否合并发票明细">
            <ElSwitch
              :model-value="!!e.mergeInvoice"
              inline-prompt
              active-text="是"
              inactive-text="否"
            />
          </ElFormItem>
        </ElCol>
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
      </ElRow>
    </section>

    <section class="form-section">
      <h3 class="section-title">冲销明细</h3>
      <ElRow :gutter="16">
        <ElCol :span="8">
          <ElFormItem label="是否冲销">
            <ElSwitch :model-value="true" inline-prompt active-text="是" inactive-text="否" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="冲销类型" required>
            <span class="readonly-value">{{ labels.offsetType }}</span>
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="冲销账目" required>
            <span class="readonly-value">{{ labels.offsetAccount }}</span>
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElTable :data="[fee]" border class="detail-table">
        <ElTableColumn label="冲销单据ID" align="center" min-width="160">
          <template #default>{{ fee.code || '-' }}</template>
        </ElTableColumn>
        <ElTableColumn label="可冲销金额" align="right" min-width="160">
          <template #default>{{ formatAmount(max) }}</template>
        </ElTableColumn>
        <ElTableColumn label="冲销金额" align="right" min-width="200">
          <template #default>{{ formatAmount(offset) }}</template>
        </ElTableColumn>
        <ElTableColumn label="冲销剩余金额" align="right" min-width="160">
          <template #default>{{ formatAmount(max - offset) }}</template>
        </ElTableColumn>
      </ElTable>
    </section>
    <section class="form-section">
      <h3 class="section-title">收款人明细</h3>
      <ElTable :data="e.accounts || []" border class="detail-table">
        <ElTableColumn prop="accountName" label="收款人" align="center" min-width="140" />
        <ElTableColumn prop="bankName" label="总行" align="center" min-width="140" />
        <ElTableColumn prop="branchName" label="开户行" align="center" min-width="140" />
        <ElTableColumn prop="accountNo" label="银行账号" align="center" min-width="140" />
        <ElTableColumn prop="accountName" label="户名" align="center" min-width="140" />
        <ElTableColumn label="金额" align="right" min-width="100">
          <template #default="{ row }">{{ formatAmount(row.amount) }}</template>
        </ElTableColumn>
        <ElTableColumn prop="payeeType" label="收款对象" align="center" min-width="100" />
      </ElTable>
    </section>

    <section class="form-section">
      <h3 class="section-title">报销明细</h3>
      <div class="summary-bar">
        <span
          >合计金额（含税）<b>{{ formatAmount(total) }}</b></span
        >
        <span
          >冲销金额<b>{{ formatAmount(offset) }}</b></span
        >
        <!-- 与发起抽屉同：合计与冲销金额的差额提示 -->
        <span v-if="gap === 0" class="summary-bar__status summary-bar__status--ok"
          >合计与冲销金额一致</span
        >
        <span v-else class="summary-bar__status summary-bar__status--warn"
          >{{ gap > 0 ? '还差' : '超出' }} {{ formatAmount(Math.abs(gap)) }} 元</span
        >
      </div>
      <ReimburseItems
        :model-value="e.items || []"
        :type="type"
        :projects="projects"
        :default-bidding-id="null"
        :dept-name-of="deptNameOf"
        readonly
      />
    </section>

    <section class="form-section">
      <h3 class="section-title">其他</h3>
      <ElFormItem label="备注">
        <span class="readonly-value">{{ e.remark || '-' }}</span>
      </ElFormItem>
      <ElFormItem>
        <template #label>
          <LabelTip label="附件1" tip="仅可上传智慧报销中无法识别的电子发票" />
        </template>
        <AttachmentListView :model-value="e.attachments" />
      </ElFormItem>
      <ElFormItem label="附件2（其他）">
        <AttachmentListView :model-value="e.otherAttachments" />
      </ElFormItem>
    </section>
  </ElForm>
</template>
<script setup lang="ts">
  // 报销表单只读：expense 为申请时提交的表单，名称由 mock 按 id 读取时反查补齐
  import { computed } from 'vue'
  import type { BiddingFee, ReimburseType } from '@/api/biddingFee'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import LabelTip from '@/views/bidding/fee/components/TransferLabelTip.vue'
  import ReimburseItems from '@/views/bidding/fee/components/ReimburseItems.vue'
  import { itemsTotal, offsetLabels } from '@/views/bidding/fee/components/reimburseForm'
  import { formatAmount } from '@/views/bidding/fee/components/transferForm'

  defineOptions({ name: 'ReimburseApplyView' })

  const props = defineProps<{
    /** 报销申请单（含 expense 表单、repayableSnapshot 申请时可冲销金额） */
    record: Record<string, any>
    /** 所属费用 */
    fee: Record<string, any>
  }>()

  const TIP_ELECTRONIC =
    '整单发票均为电子发票时，选择为“是”；整单发票中有纸质发票和其他单据类型时，选择为“否”。'

  const e = computed<Record<string, any>>(() => props.record.expense || {})
  const type = computed<ReimburseType>(
    () => (e.value.reimburseType || props.record.reimburseType || '日常报销') as ReimburseType
  )
  const shared = computed(() => type.value === '公摊报销')
  const labels = computed(() => offsetLabels(type.value, props.fee as BiddingFee))
  // 可冲销金额取申请时快照，存量记录无快照时回落冲销金额本身
  const offset = computed(() => Number(e.value.offsetAmount) || 0)
  const max = computed(() => Number(props.record.repayableSnapshot ?? offset.value) || 0)
  const total = computed(() => itemsTotal(e.value.items || []))
  /** 冲销金额 − 含税合计（>0 还差，<0 超出），按分取整，与发起抽屉同口径 */
  const gap = computed(() => Math.round((offset.value - total.value) * 100) / 100)

  // 明细「项目名称」下拉：只需能回显已选项目，按明细反查的名称构造选项
  const projects = computed(() =>
    (e.value.items || [])
      .filter((it: any) => it.biddingId != null)
      .map((it: any) => ({ id: it.biddingId, name: it.biddingName || `项目#${it.biddingId}` }))
  )

  /** 公摊部门名称：取 mock 反查补齐的 shareDeptName */
  function deptNameOf(id: number | null) {
    return (e.value.items || []).find((it: any) => it.shareDeptId === id)?.shareDeptName || ''
  }
</script>
<style lang="scss" scoped>
  @use '@/views/bidding/fee/components/expenseForm';
</style>
