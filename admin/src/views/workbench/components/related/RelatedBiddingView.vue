<!-- 审批单关联业务信息 · 招投标侧：被审标书制作记录、标书历次审核轮次、被申请作废的子记录
     （招标文件 / 标书 / 开标结果 / 竞对 / 质疑 / 复盘；费用作废由 RelatedInfoView 复用费用表单回显） -->
<template>
  <!-- 标书制作记录（含标书附件）：标书审核与标书作废共用 -->
  <template v-if="kind === 'bidDocMaking' || kind === 'voidMaking'">
    <DetailDescriptions :column="3" class="detail-desc-uniform">
      <ElDescriptionsItem label="标书名称">{{ e.docName || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="版本号">V{{ e.version ?? 1 }}</ElDescriptionsItem>
      <ElDescriptionsItem label="制作负责人">{{ e.owner || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="协同编辑人">{{ joinText(e.collaborators) }}</ElDescriptionsItem>
      <ElDescriptionsItem label="审核状态">{{ e.reviewStatus || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="开始时间">{{ e.startDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="计划完成">{{ e.planDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="实际完成">{{ e.actualDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="作废状态">{{ e.voidStatus || '正常' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="更新时间">{{ e.updateTime || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="备注" :span="3">{{ e.remark || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="标书附件" :span="3">
        <AttachmentListView :model-value="makingFiles" />
      </ElDescriptionsItem>
    </DetailDescriptions>
    <h4 class="apply-sub-title">章节结构（{{ sections.length }}）</h4>
    <ElTable :data="sections" border empty-text="暂无章节">
      <ElTableColumn label="章节名称" prop="name" min-width="200" align="center" />
      <ElTableColumn label="负责人" prop="owner" min-width="120" align="center" />
      <ElTableColumn label="完成状态" prop="status" min-width="120" align="center" />
    </ElTable>
  </template>

  <!-- 标书历次审核轮次：本轮标「本次」，便于对照往轮结论 -->
  <ElTable v-else-if="kind === 'bidDocRounds'" :data="rows" border empty-text="暂无审核轮次">
    <ElTableColumn label="轮次" min-width="90" align="center">
      <template #default="{ row }">
        V{{ row.reviewVersion }}
        <ElTag v-if="row.isCurrent" size="small" disable-transitions>本次</ElTag>
      </template>
    </ElTableColumn>
    <ElTableColumn label="审核类型" prop="reviewType" min-width="110" align="center" />
    <ElTableColumn label="审核状态" prop="reviewStatus" min-width="100" align="center" />
    <ElTableColumn label="提交时间" prop="submitTime" min-width="160" align="center" />
    <ElTableColumn label="完成时间" prop="actualDate" min-width="120" align="center" />
    <ElTableColumn label="格式校验" prop="formatCheckStatus" min-width="100" align="center" />
    <ElTableColumn label="必填项校验" prop="requiredCheckStatus" min-width="100" align="center" />
    <ElTableColumn label="审核意见" min-width="200" align="center" show-overflow-tooltip>
      <template #default="{ row }">{{ row.reviewSummary || row.rejectReason || '-' }}</template>
    </ElTableColumn>
    <ElTableColumn label="审核附件" min-width="220">
      <template #default="{ row }"><AttachmentListView :model-value="row.attachments" /></template>
    </ElTableColumn>
  </ElTable>

  <DetailDescriptions v-else-if="kind === 'voidDocument'" :column="3" class="detail-desc-uniform">
    <ElDescriptionsItem label="文件类型">{{ e.docType || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="上传人">{{ e.uploader || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="上传时间">{{ e.uploadTime || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="投标截止时间">{{ e.bidDeadline || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="公告发布时间">{{ e.announceTime || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="文件说明" :span="3">{{ e.description || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="文件" :span="3">
      <AttachmentListView :model-value="documentFiles" />
    </ElDescriptionsItem>
  </DetailDescriptions>
  <!-- 开标结果挂在项目上：entity 为项目详情，结果明细取 openResult -->
  <DetailDescriptions v-else-if="kind === 'voidResult'" :column="3" class="detail-desc-uniform">
    <ElDescriptionsItem label="开标结果">{{ e.status || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="中标标段">{{ r.winSection || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="开标时间">{{ e.openTime || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="我司投标报价">{{ wan(r.ourQuote) }}</ElDescriptionsItem>
    <ElDescriptionsItem label="我司最终得分">{{ r.score || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="中标单位">{{ r.winnerUnit || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="中标金额">{{ wan(r.winAmount) }}</ElDescriptionsItem>
    <ElDescriptionsItem label="实际中标金额">{{ wan(r.actualWinAmount) }}</ElDescriptionsItem>
    <ElDescriptionsItem label="项目开始时间">{{ r.projectStartTime || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="项目结束时间">{{ r.projectEndTime || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="废标/未中标原因" :span="3">{{
      r.failReason || '-'
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="公示链接" :span="3">{{
      joinText(r.publishLinks)
    }}</ElDescriptionsItem>
    <ElDescriptionsItem label="开标一览表" :span="3">
      <AttachmentListView :model-value="r.openSummaryAttachments" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="附件" :span="3">
      <AttachmentListView :model-value="r.resultAttachments" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="公示附件" :span="3">
      <AttachmentListView :model-value="r.publishAttachments" />
    </ElDescriptionsItem>
    <ElDescriptionsItem label="备注" :span="3">{{ r.remark || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <DetailDescriptions v-else-if="kind === 'voidCompetitor'" :column="3" class="detail-desc-uniform">
    <ElDescriptionsItem label="竞对单位">{{ e.company || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="报价">{{ wan(e.quote) }}</ElDescriptionsItem>
    <ElDescriptionsItem label="得分">{{ e.score ?? '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="排名">{{ e.rank ?? '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="是否中标">{{ e.isWin ? '是' : '否' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="备注">{{ e.remark || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <DetailDescriptions v-else-if="kind === 'voidChallenge'" :column="3" class="detail-desc-uniform">
    <ElDescriptionsItem label="提交时间">{{ e.submitTime || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="回复截止">{{ e.replyDeadline || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="审核状态">{{ e.status || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="审核人">{{ e.reviewer || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="质疑内容" :span="2">{{ e.content || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="回复内容" :span="3">{{ e.replyContent || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="质疑附件" :span="3">
      <AttachmentListView :model-value="e.attachments" />
    </ElDescriptionsItem>
  </DetailDescriptions>

  <DetailDescriptions
    v-else-if="kind === 'voidImprovement'"
    :column="3"
    class="detail-desc-uniform"
  >
    <ElDescriptionsItem label="改进措施" :span="3">{{ e.action || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="负责人">{{ e.owner || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="计划完成">{{ e.deadline || '-' }}</ElDescriptionsItem>
    <ElDescriptionsItem label="所属复盘">{{ e.reviewName || '-' }}</ElDescriptionsItem>
  </DetailDescriptions>

  <template v-else-if="kind === 'voidReview'">
    <DetailDescriptions :column="3" class="detail-desc-uniform">
      <ElDescriptionsItem label="复盘名称">{{ e.name || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="复盘类型">{{ e.reviewType || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="复盘负责人">{{ e.owner || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="复盘参与人">{{ joinText(e.participants) }}</ElDescriptionsItem>
      <ElDescriptionsItem label="评审人">{{ e.reviewer || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="开始时间">{{ e.startDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="实际结束">{{ e.actualEndDate || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="项目基本情况" :span="3">{{
        e.projectSummary || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="核心原因" :span="3">{{ e.coreReason || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="优势分析" :span="3">{{ e.advantage || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="问题与不足" :span="3">{{ e.weakness || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="经验沉淀" :span="3">{{ e.experience || '-' }}</ElDescriptionsItem>
      <ElDescriptionsItem label="评审意见" :span="3">{{
        e.reviewComment || '-'
      }}</ElDescriptionsItem>
      <ElDescriptionsItem label="复盘附件" :span="3">
        <AttachmentListView :model-value="e.attachments" />
      </ElDescriptionsItem>
    </DetailDescriptions>
    <h4 class="apply-sub-title">改进措施（{{ improvements.length }}）</h4>
    <ElTable :data="improvements" border empty-text="暂无改进措施">
      <ElTableColumn label="改进措施" prop="action" min-width="240" align="center" />
      <ElTableColumn label="负责人" prop="owner" min-width="120" align="center" />
      <ElTableColumn label="完成期限" prop="deadline" min-width="120" align="center" />
    </ElTable>
  </template>
</template>
<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  // 招投标侧关联记录只读回显：字段与顺序对齐各子记录的录入表单
  import { computed } from 'vue'
  import type { ApprovalRelatedKind } from '@/api/approvalCenter'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'

  defineOptions({ name: 'RelatedBiddingView' })

  const props = defineProps<{ kind: ApprovalRelatedKind; entity: Record<string, any> }>()

  const e = computed(() => props.entity)
  const r = computed<Record<string, any>>(() => props.entity.openResult || {})
  const rows = computed(() => (Array.isArray(props.entity.list) ? props.entity.list : []))
  const sections = computed(() => listOf(props.entity.sections))
  const improvements = computed(() => listOf(props.entity.improvements))

  // 标书附件：新数据用 attachments，旧数据只有 fileName（兼容回落）
  const makingFiles = computed(() => {
    const list = listOf(props.entity.attachments)
    if (list.length || !props.entity.fileName) return list
    return [{ name: props.entity.fileName, size: 0 }]
  })

  // 招标文件为单文件记录：fileName/fileSize 转附件列表结构
  const documentFiles = computed(() =>
    props.entity.fileName
      ? [{ name: props.entity.fileName, size: Number(props.entity.fileSize) || 0 }]
      : []
  )

  /** 非数组按空数组处理 */
  function listOf(v: unknown): any[] {
    return Array.isArray(v) ? v : []
  }

  /** 数组以「、」拼接，空为「-」 */
  function joinText(v: unknown) {
    const list = listOf(v).filter(Boolean)
    return list.length ? list.join('、') : '-'
  }

  /** 万元金额 */
  function wan(v: unknown) {
    return v == null || v === '' ? '-' : `${v} 万元`
  }
</script>
