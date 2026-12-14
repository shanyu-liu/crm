<!-- 证照借阅申请详情抽屉：申请内容 + 审批结果 + 借阅文件（可预览；借阅期内的本人记录可下载） -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="open"
    title="借阅申请详情"
    size="1600px"
    @update:model-value="$emit('update:open', $event)"
  >
    <template v-if="borrow">
      <!-- 申请内容：与借阅申请弹窗同字段同顺序 -->
      <DetailSection title="申请内容">
        <DetailDescriptions :column="3" class="detail-desc-uniform">
          <ElDescriptionsItem label="借阅类型">{{
            borrow.targetTypeName || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="借阅对象">{{ borrow.licenseName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="对象编号">{{ borrow.licenseNo || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="申请人">{{ borrow.applicant || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="申请时间">{{ borrow.applyTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="使用时间">{{
            borrow.startDate ? `${borrow.startDate} 至 ${borrow.endDate || '-'}` : '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="借阅用途" :span="3">{{
            borrow.purpose || '-'
          }}</ElDescriptionsItem>
        </DetailDescriptions>
      </DetailSection>
      <DetailSection title="审批结果">
        <DetailDescriptions :column="3" class="detail-desc-uniform">
          <ElDescriptionsItem label="状态">{{ borrow.status }}</ElDescriptionsItem>
          <ElDescriptionsItem label="审批人">{{ borrow.approver || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="审批时间">{{ borrow.approveTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem v-if="borrow.status === '已驳回'" label="驳回理由" :span="3">{{
            borrow.approveRemark || '-'
          }}</ElDescriptionsItem>
          <!-- 已撤回：审批人/时间为撤回人与撤回时间，撤回原因单独成行 -->
          <ElDescriptionsItem v-if="borrow.status === '已撤回'" label="撤回原因" :span="3">{{
            borrow.approveRemark || '-'
          }}</ElDescriptionsItem>
        </DetailDescriptions>
      </DetailSection>
      <!-- 借阅文件：预览不受限；仅本条借阅可下载时放开下载，否则下载置灰并提示原因 -->
      <DetailSection title="借阅文件">
        <ElEmpty v-if="!files.length" :image-size="60" description="借阅对象已删除，无文件可下载" />
        <AttachmentListView
          v-else
          :model-value="files"
          :download-disabled-reason="borrow.canDownload ? '' : DENIED_TIP"
        />
      </DetailSection>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { computed } from 'vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import type { MaterialBorrow } from '@/api/biddingMaterial'

  const props = defineProps<{ open: boolean; borrow: MaterialBorrow | null }>()
  defineEmits<{ (e: 'update:open', v: boolean): void }>()

  const DENIED_TIP = '需本人借阅审批通过且在借阅期内方可下载（借阅审批在工作台处理）'

  const files = computed(() => (props.borrow?.files || []).map((name) => ({ name })))
</script>
