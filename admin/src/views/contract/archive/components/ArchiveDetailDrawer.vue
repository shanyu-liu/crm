<!-- 归档记录详情抽屉：只读展示归档信息（提交即归档，不走审批），原件展示登记字段、扫描件展示附件；头部提供该归档记录自身的操作日志 -->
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
      <DetailSection title="归档信息">
        <template #actions>
          <!-- 与列表行内「操作日志」同一权限判断，无权限时不显示 -->
          <AuditLogButton
            v-if="hasAuth('contract:archive:audit-log')"
            entity-type="contractArchive"
            :entity-id="detail.id"
          />
        </template>
        <ElDescriptions :column="3" border>
          <ElDescriptionsItem label="合同编号">{{ detail.contractCode || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="合同名称">{{ detail.contractName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="所属客户">{{ detail.customerName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户编号">{{ detail.customerCode || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="归档类型">{{ detail.archiveType || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="归档人">{{ detail.archivistName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="归档时间">{{ detail.archiveTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="操作人">{{ detail.applicant || '-' }}</ElDescriptionsItem>
        </ElDescriptions>
      </DetailSection>
      <!-- 原件登记：仅原件记录展示；归档编号只有原件有，扫描件没有该字段 -->
      <DetailSection v-if="detail.archiveType === '原件'" title="原件信息">
        <ElDescriptions :column="3" border>
          <ElDescriptionsItem label="归档编号">{{ detail.archiveNo || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="存放位置">{{ detail.location || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="原件数量">{{ detail.paperCount ?? '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="是否复印件">{{ detail.copyFlag || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem v-if="detail.copyFlag === '否'" label="未复印原因" :span="3">{{
            detail.copyReason || '-'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="备注" :span="3">{{ detail.remark || '-' }}</ElDescriptionsItem>
        </ElDescriptions>
      </DetailSection>
      <!-- 扫描件附件：可预览、下载（归档人对名下合同同样可查看下载） -->
      <DetailSection v-else title="扫描件附件">
        <AttachmentListView :model-value="attachmentItems" />
      </DetailSection>
    </div>
    <ElSkeleton v-else-if="loading" :rows="8" animated />
    <ElEmpty v-else-if="loadFailed" description="获取归档记录详情失败，请关闭后重试" />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { getArchiveDetail, type ArchiveRecord } from '@/api/contractFlow'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'ArchiveDetailDrawer' })

  // 按钮权限：头部「操作日志」与列表行内同口径
  const { hasAuth } = useAuth()

  const props = defineProps<{
    open: boolean
    /** 归档记录 id：打开时按 id 取详情，保证看到的是最新状态 */
    archiveId?: number | null
  }>()

  const emit = defineEmits<{ 'update:open': [value: boolean] }>()

  const detail = ref<ArchiveRecord | null>(null)
  // 归档记录的附件是文件名数组，转成附件组件所需的 { name } 结构
  const attachmentItems = computed(() =>
    (detail.value?.attachments || []).filter(Boolean).map((name) => ({ name }))
  )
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
