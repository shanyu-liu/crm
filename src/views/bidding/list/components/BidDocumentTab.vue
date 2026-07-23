<!-- 标书管理标签页：标书制作管理 + 标书审核管理两个独立子模块 -->
<template>
  <div class="bid-document-tab">
    <!-- 标书制作区块 -->
    <div class="block-header">
      <span class="block-title">标书制作（{{ makings.length }}）</span>
      <ElButton link type="primary" @click="openMakingForm(null)">新建制作</ElButton>
    </div>
    <ElEmpty v-if="!makings.length" description="暂无标书制作记录" :image-size="60" />
    <div v-for="m in makings" :key="m.id" class="doc-item">
      <div class="doc-head">
        <span class="doc-name">{{ m.docName }} V{{ m.version }}</span>
        <span class="doc-ops">
          <ElTag :type="makingStatusTag(m.makingStatus)" size="small" disable-transitions>{{
            m.makingStatus
          }}</ElTag>
          <ElTag :type="reviewStatusTag(m.reviewStatus)" size="small" disable-transitions>
            审核：{{ m.reviewStatus || '待审核' }}
          </ElTag>
          <ElButton link type="primary" @click="openMakingForm(m)">编辑</ElButton>
          <ElButton link type="danger" @click="removeMaking(m)">删除</ElButton>
        </span>
      </div>
      <ElDescriptions :column="2" border size="small">
        <ElDescriptionsItem label="制作负责人">{{ m.owner || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="协同编辑人">{{
          (m.collaborators || []).join('、') || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="格式校验">
          <ElTag :type="checkTag(m.formatCheckStatus)" size="small" disable-transitions>{{
            m.formatCheckStatus
          }}</ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="必填项校验">
          <ElTag :type="checkTag(m.requiredCheckStatus)" size="small" disable-transitions>{{
            m.requiredCheckStatus
          }}</ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="计划完成">{{ m.planDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="实际完成">{{ m.actualDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="缺漏清单" :span="2">{{ m.missingList || '-' }}</ElDescriptionsItem>
      </ElDescriptions>
      <ElTable v-if="m.sections?.length" :data="m.sections" border size="small" class="sub-table">
        <ElTableColumn type="index" label="序号" width="60" align="center" />
        <ElTableColumn prop="name" label="章节" min-width="160" />
        <ElTableColumn prop="owner" label="负责人" width="110" />
        <ElTableColumn prop="status" label="状态" width="100" align="center" />
      </ElTable>
      <!-- 标书附件列表 -->
      <div v-if="m.attachments?.length" class="attach-list">
        <span class="attach-label">附件：</span>
        <span v-for="(f, i) in m.attachments" :key="i" class="attach-item">
          <ElIcon><Document /></ElIcon>
          <span class="attach-name">{{ f.name }}</span>
          <ElButton v-if="isPreviewable(f.name)" link type="primary" @click="handlePreview(f.name)"
            >预览</ElButton
          >
          <ElButton link type="primary" @click="downloadFile(f.name)">下载</ElButton>
        </span>
      </div>
    </div>

    <!-- 标书审核区块 -->
    <div class="block-header review-block-header">
      <span class="block-title">标书审核（{{ reviews.length }}）</span>
      <ElButton link type="primary" @click="openReviewForm(null)">新建审核</ElButton>
    </div>
    <ElEmpty v-if="!reviews.length" description="暂无标书审核记录" :image-size="60" />
    <div v-for="r in reviews" :key="r.id" class="doc-item">
      <div class="doc-head">
        <span class="doc-name">审核 V{{ r.reviewVersion }}（{{ r.reviewType }}）</span>
        <span class="doc-ops">
          <ElTag :type="reviewStatusTag(r.reviewStatus)" size="small" disable-transitions>{{
            r.reviewStatus
          }}</ElTag>
          <ElButton link type="primary" @click="openReviewForm(r)">编辑</ElButton>
          <ElButton link type="danger" @click="removeReview(r)">删除</ElButton>
        </span>
      </div>
      <ElDescriptions :column="2" border size="small">
        <ElDescriptionsItem label="申请人">{{ r.applicant || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="最终审核人">{{ r.finalReviewer || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="重审次数">{{ r.reReviewCount ?? 0 }}</ElDescriptionsItem>
        <ElDescriptionsItem label="计划完成">{{ r.planDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="审核意见" :span="2">{{ r.reviewSummary || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem v-if="r.rejectReason" label="驳回原因" :span="2">{{
          r.rejectReason
        }}</ElDescriptionsItem>
      </ElDescriptions>
      <ElTable v-if="r.reviewFlow?.length" :data="r.reviewFlow" border size="small" class="sub-table">
        <ElTableColumn type="index" label="序号" width="60" align="center" />
        <ElTableColumn prop="node" label="审核节点" min-width="140" />
        <ElTableColumn prop="reviewer" label="审核人" width="110" />
        <ElTableColumn prop="status" label="节点状态" width="100" align="center" />
      </ElTable>
      <ElTable v-if="r.issues?.length" :data="r.issues" border size="small" class="sub-table">
        <ElTableColumn type="index" label="序号" width="60" align="center" />
        <ElTableColumn prop="content" label="问题描述" min-width="180" show-overflow-tooltip />
        <ElTableColumn prop="level" label="级别" width="80" align="center" />
        <ElTableColumn prop="owner" label="整改责任人" width="110" />
        <ElTableColumn prop="status" label="整改状态" width="100" align="center" />
      </ElTable>
      <!-- 审核附件列表 -->
      <div v-if="r.attachments?.length" class="attach-list">
        <span class="attach-label">附件：</span>
        <span v-for="(f, i) in r.attachments" :key="i" class="attach-item">
          <ElIcon><Document /></ElIcon>
          <span class="attach-name">{{ f.name }}</span>
          <ElButton v-if="isPreviewable(f.name)" link type="primary" @click="handlePreview(f.name)"
            >预览</ElButton
          >
          <ElButton link type="primary" @click="downloadFile(f.name)">下载</ElButton>
        </span>
      </div>
    </div>

    <!-- 附件预览弹窗 -->
    <FilePreviewDialog v-model="previewVisible" :file-name="previewFile" />

    <BidDocMakingForm
      v-model:open="makingFormVisible"
      :bidding-id="biddingId"
      :preset-bidding="presetBidding"
      :edit-data="editMaking"
      @success="loadMakings"
    />
    <BidDocReviewForm
      v-model:open="reviewFormVisible"
      :bidding-id="biddingId"
      :preset-bidding="presetBidding"
      :edit-data="editReview"
      @success="loadReviews"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Document } from '@element-plus/icons-vue'
  import {
    getMakingList,
    deleteMaking,
    getDocReviewList,
    deleteDocReview,
    type BidDocMaking,
    type BidDocReview
  } from '@/api/bidDocument'
  import BidDocMakingForm from './BidDocMakingForm.vue'
  import BidDocReviewForm from './BidDocReviewForm.vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'

  defineOptions({ name: 'BidDocumentTab' })

  const props = defineProps<{
    biddingId: number | null
    presetBidding: { id: number; name: string } | null
  }>()

  const makings = ref<BidDocMaking[]>([])
  const reviews = ref<BidDocReview[]>([])
  const makingFormVisible = ref(false)
  const reviewFormVisible = ref(false)
  const editMaking = ref<BidDocMaking | null>(null)
  const editReview = ref<BidDocReview | null>(null)

  // 附件预览
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)
  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  function makingStatusTag(status: string): 'info' | 'warning' | 'primary' | 'success' {
    if (status === '制作中') return 'primary'
    if (status === '待审核') return 'warning'
    if (status === '已完成') return 'success'
    return 'info'
  }
  function reviewStatusTag(status: string): 'info' | 'warning' | 'primary' | 'success' | 'danger' {
    if (status === '审核中') return 'primary'
    if (status === '已通过') return 'success'
    if (status === '已驳回') return 'danger'
    return 'warning'
  }
  function checkTag(status: string): 'info' | 'success' | 'danger' {
    if (status === '通过') return 'success'
    if (status === '不通过') return 'danger'
    return 'info'
  }

  async function loadMakings() {
    if (!props.biddingId) return
    try {
      const { data } = await getMakingList({ biddingId: props.biddingId, page: 1, pageSize: 100 })
      makings.value = data?.list || []
    } catch {
      makings.value = []
    }
  }

  async function loadReviews() {
    if (!props.biddingId) return
    try {
      const { data } = await getDocReviewList({
        biddingId: props.biddingId,
        page: 1,
        pageSize: 100
      })
      reviews.value = data?.list || []
    } catch {
      reviews.value = []
    }
  }

  function openMakingForm(row: BidDocMaking | null) {
    editMaking.value = row
    makingFormVisible.value = true
  }
  function openReviewForm(row: BidDocReview | null) {
    editReview.value = row
    reviewFormVisible.value = true
  }

  async function removeMaking(row: BidDocMaking) {
    try {
      await ElMessageBox.confirm(`确认删除标书制作「${row.docName}」？`, '提示', { type: 'warning' })
      await deleteMaking(row.id)
      ElMessage.success('已删除')
      loadMakings()
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }
  async function removeReview(row: BidDocReview) {
    try {
      await ElMessageBox.confirm('确认删除该标书审核记录？', '提示', { type: 'warning' })
      await deleteDocReview(row.id)
      ElMessage.success('已删除')
      loadReviews()
    } catch (error: any) {
      if (error !== 'cancel' && error?.message) ElMessage.error(error.message)
    }
  }

  function reload() {
    loadMakings()
    loadReviews()
  }

  watch(
    () => props.biddingId,
    (val) => {
      if (val) reload()
    },
    { immediate: true }
  )

  defineExpose({ reload })
</script>

<style lang="scss" scoped>
  .bid-document-tab {
    .block-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      &.review-block-header {
        margin-top: 24px;
      }
      .block-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }
    .doc-item {
      margin-bottom: 16px;
      padding: 12px;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 6px;
      .doc-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
        .doc-name {
          font-weight: 600;
        }
        .doc-ops {
          display: inline-flex;
          gap: 8px;
          align-items: center;
        }
      }
      .sub-table {
        margin-top: 10px;
      }
      // 附件列表：图标 + 文件名 + 预览/下载
      .attach-list {
        margin-top: 10px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        font-size: 13px;

        .attach-label {
          color: var(--el-text-color-secondary);
        }
        .attach-item {
          display: inline-flex;
          align-items: center;
          gap: 4px;

          .attach-name {
            color: var(--el-text-color-regular);
          }
        }
      }
    }
  }
</style>
