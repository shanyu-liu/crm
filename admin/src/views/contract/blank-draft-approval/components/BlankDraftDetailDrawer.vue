<!-- 无合同报备详情抽屉：只读展示申请信息与审批流程；报备页直接传整行，工作台按 id 取数 -->
<template>
  <ElDrawer
    :model-value="open"
    title="无合同报备详情"
    size="1600px"
    class="crm-detail-drawer"
    @update:model-value="(v: boolean) => emit('update:open', v)"
  >
    <div v-if="detail" class="detail-wrap detail-split">
      <section class="detail-split__info">
        <DetailSection title="基本信息">
          <ElDescriptions :column="3" border>
            <ElDescriptionsItem label="申请编号">{{ detail.code || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="申请内容">{{
              detail.applyContent || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="申请事项">{{ detail.applyItem || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="审批状态"
              ><ApprovalStatusBadge :status="detail.status"
            /></ElDescriptionsItem>
            <ElDescriptionsItem label="申请人">{{ detail.applicant || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="申请时间">{{ detail.applyTime || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="合同预计签订时间">{{
              detail.expectedSignDate || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="未签合同原因">{{
              detail.unsignedReason || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="业务内容">{{
              detail.businessContent || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="我方签约主体">{{
              detail.ourSignSubject || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="贵司签约主体">{{
              detail.partnerSignSubject || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="开票内容">{{
              detail.invoiceContent || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="开票税率">{{
              detail.invoiceTaxRate || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="税金及管理费标准">{{
              detail.taxMgmtFeeStandard || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="结算模式">{{ detail.settleMode || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="是否垫资">{{
              detail.needAdvance || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="垫资备注">{{
              detail.advanceRemark || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="审批人">{{ detail.approver || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="处理人">{{ detail.handlerName || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="处理时间">{{ detail.handleTime || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="审批意见" :span="3">{{
              detail.approveComment || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="详细说明" :span="3">{{
              detail.detail || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="图片" :span="3">{{
              fileNames(detail.images)
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="附件" :span="3">{{
              fileNames(detail.attachments)
            }}</ElDescriptionsItem>
          </ElDescriptions>
        </DetailSection>
      </section>
      <ElTabs v-model="activeTab" class="detail-split__tabs">
        <ElTabPane :label="`审批流程 (${approvalCount})`" name="approval">
          <!-- 审批只在工作台审批中心处理，详情仅查看审批流程 -->
          <ApprovalFlow
            entity-type="blankDraftApproval"
            :entity-id="detail.id"
            hide-handle
            @count-change="approvalCount = $event"
          />
        </ElTabPane>
      </ElTabs>
    </div>
    <ElSkeleton v-else-if="loading" :rows="8" animated />
    <ElEmpty v-else-if="loadFailed" description="获取无合同报备详情失败，请关闭后重试" />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import {
    getBlankDraftApprovalDetail,
    type BlankDraftApproval,
    type BlankDraftFile
  } from '@/api/blankDraftApproval'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'

  defineOptions({ name: 'BlankDraftDetailDrawer' })

  const props = defineProps<{
    open: boolean
    /** 报备审批 id：工作台入口只有 id，打开时按 id 取详情 */
    approvalId?: number | null
    /** 已有整行数据时直接展示（报备页列表入口），优先于 approvalId */
    record?: BlankDraftApproval | null
  }>()

  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const detail = ref<BlankDraftApproval | null>(null)
  const loading = ref(false)
  // 取数失败态：详情为空时给出界面兜底，避免只剩一个空抽屉
  const loadFailed = ref(false)
  const activeTab = ref('approval')
  const approvalCount = ref(0)
  // 丢弃过期响应：快速切换待办时只认最后一次请求
  let requestSeq = 0

  /** 按 id 拉取报备审批详情 */
  async function loadDetail(id: number) {
    const seq = ++requestSeq
    loading.value = true
    loadFailed.value = false
    try {
      const { data } = await getBlankDraftApprovalDetail(id)
      if (seq === requestSeq) detail.value = data
    } catch (error: unknown) {
      if (seq === requestSeq) {
        loadFailed.value = true
        ElMessage.error(
          error instanceof Error && error.message ? error.message : '获取无合同报备详情失败'
        )
      }
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  // 每次打开重置页签与数据：有整行直接用，否则按 id 取数
  watch(
    () => [props.open, props.approvalId, props.record] as const,
    ([open, id, record]) => {
      if (!open) {
        // 关闭即作废在途请求，避免关闭后才失败还弹提示
        requestSeq++
        loading.value = false
        return
      }
      activeTab.value = 'approval'
      approvalCount.value = 0
      loadFailed.value = false
      if (record) {
        requestSeq++
        loading.value = false
        detail.value = record
      } else if (id) {
        detail.value = null
        loadDetail(Number(id))
      }
    },
    { immediate: true }
  )

  function fileNames(files?: BlankDraftFile[]) {
    return files?.length ? files.map((file) => file.name).join('、') : '-'
  }
</script>
