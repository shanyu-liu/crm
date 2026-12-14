<!-- 归档记录详情抽屉：只读展示归档申请、归档结果与作废/恢复信息，头部提供该归档记录自身的操作日志 -->
<template>
  <ElDrawer
    :model-value="open"
    title="归档记录详情"
    size="1600px"
    class="crm-detail-drawer"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:open', v)"
  >
    <div v-if="detail" class="detail-wrap">
      <!-- 申请信息：状态标签与列表同口径（见 ../constants.ts） -->
      <DetailSection title="申请信息">
        <template #tag>
          <ElTag :type="archiveStatusTagType(detail.status)" size="small" disable-transitions>{{
            detail.status
          }}</ElTag>
          <ElTag
            :type="detail.voidStatus === '已作废' ? 'danger' : 'success'"
            size="small"
            disable-transitions
            >{{ detail.voidStatus === '已作废' ? '已作废' : '有效' }}</ElTag
          >
        </template>
        <template #actions>
          <AuditLogButton entity-type="contractArchive" :entity-id="detail.id" />
        </template>
        <ElDescriptions :column="3" border>
          <ElDescriptionsItem label="合同编号">{{ detail.contractCode || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="合同名称">{{ detail.contractName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="所属客户">{{ detail.customerName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户编号">{{ detail.customerCode || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="归档类型">{{ detail.archiveType || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="档案管理员">{{ detail.archivist || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="纸质份数">{{ detail.paperCount ?? '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="申请人">{{ detail.applicant || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="申请时间">{{ detail.applyTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="审批状态" :span="3">{{
            detail.status || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="归档说明" :span="3">{{
            detail.applyNote || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem v-if="detail.archiveType === '扫描件'" label="扫描件附件" :span="3">{{
            detail.attachments?.length ? detail.attachments.join('、') : '-'
          }}</ElDescriptionsItem>
        </ElDescriptions>
      </DetailSection>
      <!-- 归档结果：档案编号、接收份数等在审批通过后才产生，审批前显示占位 -->
      <DetailSection title="归档结果">
        <ElDescriptions :column="3" border>
          <ElDescriptionsItem label="档案编号">{{ detail.archiveNo || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="实际接收份数">{{
            detail.receivedCount ?? '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="存放位置">{{ detail.location || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="归档时间">{{ detail.archiveTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="归档备注" :span="2">{{
            detail.archiveNote || '-'
          }}</ElDescriptionsItem>
        </ElDescriptions>
      </DetailSection>
      <DetailSection title="作废与恢复">
        <ElDescriptions :column="3" border>
          <ElDescriptionsItem label="作废审批状态">{{
            detail.voidApprovalStatus || '无'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="作废时间">{{ detail.voidedAt || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="恢复有效审批状态">{{
            detail.restoreStatus || '无'
          }}</ElDescriptionsItem>
        </ElDescriptions>
      </DetailSection>
    </div>
    <ElSkeleton v-else-if="loading" :rows="8" animated />
    <ElEmpty v-else-if="loadFailed" description="获取归档记录详情失败，请关闭后重试" />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getArchiveDetail, type ArchiveRecord } from '@/api/contractFlow'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import { archiveStatusTagType } from '../constants'

  defineOptions({ name: 'ArchiveDetailDrawer' })

  const props = defineProps<{
    open: boolean
    /** 归档记录 id：打开时按 id 取详情，保证看到的是最新状态 */
    archiveId?: number | null
  }>()

  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const detail = ref<ArchiveRecord | null>(null)
  const loading = ref(false)
  // 取数失败态：详情为空时给出界面兜底，避免只剩一个空抽屉
  const loadFailed = ref(false)
  // 丢弃过期响应：快速切换记录时只认最后一次请求
  let requestSeq = 0

  /** 按 id 拉取归档记录详情 */
  async function loadDetail(id: number) {
    const seq = ++requestSeq
    loading.value = true
    loadFailed.value = false
    try {
      const { data } = await getArchiveDetail(id)
      if (seq !== requestSeq) return
      // 成功但无数据时按失败兜底，避免抽屉空白
      if (data) detail.value = data
      else loadFailed.value = true
    } catch (error: unknown) {
      if (seq === requestSeq) {
        loadFailed.value = true
        ElMessage.error(
          error instanceof Error && error.message ? error.message : '获取归档记录详情失败'
        )
      }
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  // 每次打开按 id 重新取数；关闭即作废在途请求，避免关闭后才失败还弹提示
  watch(
    () => [props.open, props.archiveId] as const,
    ([open, id]) => {
      if (!open) {
        requestSeq++
        loading.value = false
        return
      }
      detail.value = null
      loadFailed.value = false
      // 先作废在途请求：id 变空时旧响应不得回写
      requestSeq++
      loading.value = false
      if (id) loadDetail(Number(id))
    },
    { immediate: true }
  )
</script>
