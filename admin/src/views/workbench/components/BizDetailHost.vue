<!-- 工作台业务详情宿主：按业务对象类型直接弹出各模块现成的详情抽屉（不跳页）。
     审批 / 待办 / 日历的「查看详情」统一经此打开；同一时刻只挂载当前类型的抽屉。 -->
<template>
  <CustomerDetailDrawer
    v-if="current?.type === 'customer'"
    v-model:open="visible"
    :customer-id="current.id"
    :initial-tab="current.tab"
    workbench-readonly
    @refresh="emit('refresh')"
  />
  <ContractDetail
    v-else-if="current?.type === 'contract'"
    v-model:open="visible"
    :contract-id="current.id"
    :initial-tab="current.tab"
    workbench-readonly
    @refresh="emit('refresh')"
  />
  <BiddingDetail
    v-else-if="current?.type === 'bidding'"
    v-model:open="visible"
    :bidding-id="current.id"
    :initial-tab="current.tab"
    workbench-readonly
    @refresh="emit('refresh')"
  />
  <FeeDetailDrawer
    v-else-if="current?.type === 'biddingFee'"
    v-model:open="visible"
    :fee-id="current.id"
    :initial-tab="current.tab"
    @changed="emit('refresh')"
  />
  <OpportunityDetail
    v-else-if="current?.type === 'opportunity'"
    v-model:open="visible"
    :opportunity-id="current.id"
    :initial-tab="current.tab"
    readonly
    @refresh="emit('refresh')"
  />
  <CreditLicenseDetailDrawer
    v-else-if="current?.type === 'creditLicense'"
    v-model:open="visible"
    :license-id="current.id"
  />
  <ClueDetailDrawer
    v-else-if="current?.type === 'clue'"
    v-model:open="visible"
    :clue-id="current.id"
    :initial-tab="current.tab"
    workbench-readonly
    @converted="emit('refresh')"
  />
  <VisitDetailDrawer
    v-else-if="current?.type === 'visit'"
    v-model:open="visible"
    :record="visitRecord"
    context="workbench"
    @success="emit('refresh')"
  />
  <BlankDraftDetailDrawer
    v-else-if="current?.type === 'blankDraft'"
    v-model:open="visible"
    :approval-id="current.id"
  />
</template>
<script setup lang="ts">
  import { nextTick, ref } from 'vue'
  import type { BizTarget } from '@/api/approvalCenter'
  import CustomerDetailDrawer from '@/views/customer/archive/components/CustomerDetailDrawer.vue'
  import ContractDetail from '@/views/contract/list/components/ContractDetail.vue'
  import BiddingDetail from '@/views/bidding/list/components/BiddingDetail.vue'
  import FeeDetailDrawer from '@/views/bidding/fee/components/FeeDetailDrawer.vue'
  import OpportunityDetail from '@/views/opportunity/list/components/OpportunityDetail.vue'
  import CreditLicenseDetailDrawer from '@/views/bidding/credit/components/CreditLicenseDetailDrawer.vue'
  import ClueDetailDrawer from '@/views/clue/list/components/ClueDetailDrawer.vue'
  import VisitDetailDrawer from '@/views/visit/components/VisitDetailDrawer.vue'
  import BlankDraftDetailDrawer from '@/views/contract/blank-draft-approval/components/BlankDraftDetailDrawer.vue'
  import { getVisitDetail, type Visit } from '@/api/visit'

  defineOptions({ name: 'BizDetailHost' })

  type DetailTarget = BizTarget & { tab?: string }

  /** 详情里发生了业务变更（编辑/审批等），父级据此刷新工作台数据 */
  const emit = defineEmits<{ refresh: [] }>()

  const current = ref<DetailTarget | null>(null)
  const visible = ref(false)
  const visitRecord = ref<Visit | null>(null)

  /** 打开业务详情：先挂载目标抽屉再置可见，保证抽屉按新 id 走一次打开加载 */
  // 口径：本人待审、发起或负责（待办）的单据由工作台只读打开，这里不按各模块 *:list:detail 收紧；
  // 与当前单据无直接关系的目标（如判重命中的其他商机）由发起入口自行按目标模块权限收紧
  async function open(target: BizTarget, tab?: string) {
    visible.value = false
    current.value = { ...target, tab: tab ?? target.tab }
    if (target.type === 'visit') {
      const { data } = await getVisitDetail(target.id)
      visitRecord.value = data
    }
    await nextTick()
    visible.value = true
  }

  defineExpose({ open })
</script>
