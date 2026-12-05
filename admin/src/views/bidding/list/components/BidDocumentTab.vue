<!-- 标书管理标签页：标书上传与制作信息管理 -->
<template>
  <div class="bid-document-tab">
    <!-- 标书区块 -->
    <div class="block-header">
      <span class="block-title">标书（{{ makings.length }}）</span>
      <!-- 制作/审核埋点的 entityId 均为 biddingId，登记成 bidDoc 实体组合并为单个入口，
           抽屉内按时间合流、逐条标注来源 -->
      <span class="block-ops">
        <!-- 一个项目可以有多份标书（商务卷 / 技术卷分册）。作废项目为归档只读视图，直接收掉入口 -->
        <ElButton v-if="!readonly" link type="primary" @click="openMakingForm(null)"
          >新建标书</ElButton
        >
        <AuditLogButton entity-group="bidDoc" :entity-id="biddingId" />
      </span>
    </div>
    <ElEmpty v-if="!makings.length" description="暂无标书记录" :image-size="60" />
    <div v-for="m in makings" :key="m.id" class="doc-item">
      <div class="doc-head">
        <span class="doc-name">{{ m.docName }} V{{ m.version }}</span>
        <span class="doc-ops">
          <!-- 审核状态取自最新一轮审核记录（服务端按 makingId 反查派生），未提交过审核显示「未提交」 -->
          <ApprovalStatusBadge
            :status="m.reviewStatus || '未提交'"
            :label="`审核：${m.reviewStatus || '未提交'}`"
          />
          <!-- 是否作废：否 / 作废审批中 / 是，常驻展示 -->
          <VoidStatusTag :status="m.voidStatus" with-label />
          <!-- 提交审核：审核线无在途轮次才给入口（驳回/撤回后可重新提交）。
               服务端也会拦在途与作废中的重复提交 -->
          <ElButton
            v-if="canSubmitReview(m) && !readonly && !isVoidActive(m)"
            link
            type="primary"
            @click="openSubmitReview(m)"
            >{{ m.reviewStatus === '已驳回' ? '重新提交审核' : '提交审核' }}</ElButton
          >
          <!-- 作废项目为归档只读视图：收掉编辑/作废入口。标书不提供删除，统一作废审批 -->
          <template v-if="!readonly">
            <ElButton
              v-if="m.voidStatus === '作废审批中'"
              link
              type="primary"
              @click="openVoid(m, 'approve')"
              >审批作废</ElButton
            >
            <template v-else-if="m.voidStatus !== '已作废'">
              <!-- 审核在途不允许编辑（与服务端 updateMakingMock 同源），置灰并提示出路 -->
              <ElTooltip
                :disabled="!m.reviewLockReason"
                :content="m.reviewLockReason"
                placement="top"
              >
                <span>
                  <ElButton
                    link
                    type="primary"
                    :disabled="!!m.reviewLockReason"
                    @click="openMakingForm(m)"
                    >编辑</ElButton
                  >
                </span>
              </ElTooltip>
              <!-- 已有通过轮次 / 审核在途的标书不可作废：按服务端派生的
                   voidBlockReason 置灰，并把原因（含出路）挂在提示上，口径不在前端重写一份
                   （服务端作废申请/审批同源拦截）。
                   按钮包一层 span：禁用态的 ElButton 不再冒泡鼠标事件，提示会失效 -->
              <ElTooltip
                :disabled="!m.voidBlockReason"
                :content="m.voidBlockReason"
                placement="top"
              >
                <span>
                  <ElButton
                    link
                    type="danger"
                    :disabled="!!m.voidBlockReason"
                    @click="openVoid(m, 'apply')"
                    >作废</ElButton
                  >
                </span>
              </ElTooltip>
            </template>
          </template>
        </span>
      </div>
      <div class="section-title">标书制作信息</div>
      <DetailDescriptions :column="3" presentation="table" label-width="112px" size="small">
        <ElDescriptionsItem label="制作负责人">{{ m.owner || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="协同编辑人">{{
          (m.collaborators || []).join('、') || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="版本">V{{ m.version }}</ElDescriptionsItem>
        <ElDescriptionsItem label="开始时间">{{ m.startDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="计划完成">{{ m.planDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="实际完成">{{ m.actualDate || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="作废状态">{{ m.voidStatus || '正常' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="作废原因" :span="2">{{
          m.voidReason || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="格式校验"
          ><ElTag :type="checkTag(m.formatCheckStatus)" size="small" disable-transitions>{{
            m.formatCheckStatus || '未校验'
          }}</ElTag></ElDescriptionsItem
        >
        <ElDescriptionsItem label="必填项校验"
          ><ElTag :type="checkTag(m.requiredCheckStatus)" size="small" disable-transitions>{{
            m.requiredCheckStatus || '未校验'
          }}</ElTag></ElDescriptionsItem
        >
        <ElDescriptionsItem label="格式问题清单" :span="3"
          ><span class="multiline">{{ m.formatIssues || '-' }}</span></ElDescriptionsItem
        >
        <ElDescriptionsItem label="缺漏必填项" :span="3"
          ><span class="multiline">{{ m.missingList || '-' }}</span></ElDescriptionsItem
        >
        <ElDescriptionsItem label="审核意见总览" :span="3"
          ><span class="multiline">{{ m.reviewSummary || '-' }}</span></ElDescriptionsItem
        >
        <ElDescriptionsItem label="驳回原因" :span="3"
          ><span class="multiline reject-reason">{{
            m.rejectReason || '-'
          }}</span></ElDescriptionsItem
        >
        <ElDescriptionsItem label="最终审核人">{{ m.finalReviewer || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="审核完成时间">{{
          m.reviewActualDate || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="备注" :span="3"
          ><span class="multiline">{{ m.remark || '-' }}</span></ElDescriptionsItem
        >
        <ElDescriptionsItem label="创建人">{{ m.creatorName || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="创建时间">{{ m.createTime || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="更新时间">{{ m.updateTime || '-' }}</ElDescriptionsItem>
      </DetailDescriptions>
      <!-- 标书章节子表：列走配置驱动,首列行序号走引擎index -->
      <DynamicTable
        v-if="m.sections?.length"
        menu="bidding"
        sub-page="bidding_detail"
        sub-module="bid_doc_section_column"
        :data="m.sections as unknown as Record<string, unknown>[]"
        size="small"
        :stripe="false"
        class="sub-table"
      />
      <div v-if="reviewsFor(m).length" class="review-history">
        <div class="section-title">审核记录（{{ reviewsFor(m).length }}轮）</div>
        <ElCollapse class="review-collapse">
          <ElCollapseItem v-for="r in reviewsFor(m)" :key="r.id" :name="r.id">
            <template #title>
              <div class="review-round-head">
                <strong>第 V{{ r.reviewVersion }} 轮 · {{ r.reviewType || '审核' }}</strong>
                <ApprovalStatusBadge :status="r.reviewStatus" :label="r.reviewStatus || '-'" />
                <span v-if="r.isLatestRound" class="latest-label">最新一轮</span>
                <span class="review-summary"
                  >申请人：{{ r.applicant || '-' }} · 提交：{{ r.submitTime || '-' }}</span
                >
              </div>
            </template>
            <div class="review-round">
              <DetailDescriptions :column="3" presentation="table" label-width="112px" size="small">
                <ElDescriptionsItem label="申请人">{{ r.applicant || '-' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="提交时间">{{ r.submitTime || '-' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="计划完成">{{ r.planDate || '-' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="实际完成">{{ r.actualDate || '-' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="最终审核人">{{
                  r.finalReviewer || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="当前审核节点">{{
                  r.currentNode || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="当前审核人">{{
                  r.currentReviewer || '-'
                }}</ElDescriptionsItem>
                <ElDescriptionsItem label="重审次数">{{ r.reReviewCount ?? 0 }}</ElDescriptionsItem>
                <ElDescriptionsItem label="格式校验"
                  ><ElTag :type="checkTag(r.formatCheckStatus)" size="small" disable-transitions>{{
                    r.formatCheckStatus || '未校验'
                  }}</ElTag></ElDescriptionsItem
                >
                <ElDescriptionsItem label="必填项校验"
                  ><ElTag
                    :type="checkTag(r.requiredCheckStatus)"
                    size="small"
                    disable-transitions
                    >{{ r.requiredCheckStatus || '未校验' }}</ElTag
                  ></ElDescriptionsItem
                >
                <ElDescriptionsItem label="格式问题清单"
                  ><span class="multiline">{{ r.formatIssues || '-' }}</span></ElDescriptionsItem
                >
                <ElDescriptionsItem label="缺漏必填项"
                  ><span class="multiline">{{ r.missingList || '-' }}</span></ElDescriptionsItem
                >
                <ElDescriptionsItem label="审核意见总览" :span="3"
                  ><span class="multiline">{{ r.reviewSummary || '-' }}</span></ElDescriptionsItem
                >
                <ElDescriptionsItem label="驳回原因" :span="3"
                  ><span class="multiline reject-reason">{{
                    r.rejectReason || '-'
                  }}</span></ElDescriptionsItem
                >
                <ElDescriptionsItem label="创建人">{{ r.creatorName || '-' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="创建时间">{{ r.createTime || '-' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="更新时间">{{ r.updateTime || '-' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="备注" :span="3"
                  ><span class="multiline">{{ r.remark || '-' }}</span></ElDescriptionsItem
                >
              </DetailDescriptions>
              <div v-if="r.reviewFlow?.length" class="flow-table-wrap">
                <div class="subsection-title">审核流程节点</div>
                <ElTable :data="r.reviewFlow" size="small" border>
                  <ElTableColumn prop="nodeOrder" label="序号" width="70" />
                  <ElTableColumn prop="node" label="节点" min-width="120" />
                  <ElTableColumn prop="role" label="审核角色" min-width="120" />
                  <ElTableColumn prop="reviewer" label="审核人" min-width="100" />
                  <ElTableColumn prop="status" label="状态" width="100" />
                  <ElTableColumn label="审批意见" min-width="180"
                    ><template #default="{ row }"
                      ><span class="multiline">{{ row.comment || '-' }}</span></template
                    ></ElTableColumn
                  >
                  <ElTableColumn label="处理时间" min-width="155"
                    ><template #default="{ row }">{{
                      row.handledAt || '-'
                    }}</template></ElTableColumn
                  >
                </ElTable>
              </div>
              <div v-if="r.attachments?.length" class="attach-list">
                <span class="attach-label">审核附件：</span>
                <span v-for="(f, i) in r.attachments" :key="i" class="attach-item"
                  ><ElIcon><Document /></ElIcon
                  ><span class="attach-name">{{ f.name }}（{{ formatFileSize(f.size) }}）</span
                  ><ElButton
                    v-if="isPreviewable(f.name)"
                    link
                    type="primary"
                    @click="handlePreview(f.name)"
                    >预览</ElButton
                  ><ElButton link type="primary" @click="downloadFile(f.name)">下载</ElButton></span
                >
              </div>
            </div>
          </ElCollapseItem>
        </ElCollapse>
      </div>
      <!-- 标书附件列表 -->
      <div v-if="m.attachments?.length" class="attach-list">
        <span class="attach-label">附件：</span>
        <span v-for="(f, i) in m.attachments" :key="i" class="attach-item">
          <ElIcon><Document /></ElIcon>
          <span class="attach-name">{{ f.name }}（{{ formatFileSize(f.size) }}）</span>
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

    <SubmitReviewDrawer
      v-model:open="submitReviewVisible"
      :making="submitTarget"
      @success="loadMakings"
    />

    <!-- 标书作废申请/审批弹窗 -->
    <VoidApprovalDialog
      v-model="voidVisible"
      :mode="voidMode"
      target-type="making"
      :target-id="voidTarget?.id ?? null"
      :target-label="voidTarget ? `标书「${voidTarget.docName} V${voidTarget.version}」` : ''"
      :reason="voidTarget?.voidReason"
      @success="onVoidSuccess"
    />
  </div>
</template>

<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { ref, watch } from 'vue'
  import { Document } from '@element-plus/icons-vue'
  import {
    getMakingList,
    getDocReviewList,
    type BidDocMaking,
    type BidDocReview
  } from '@/api/bidDocument'
  import { fetchAllPages } from '@/utils/http/pagination'
  import BidDocMakingForm from './BidDocMakingForm.vue'
  import VoidApprovalDialog from './VoidApprovalDialog.vue'
  import VoidStatusTag from './VoidStatusTag.vue'
  import SubmitReviewDrawer from './SubmitReviewDrawer.vue'
  import FilePreviewDialog from '@/components/FilePreviewDialog/index.vue'
  import { downloadFile, isPreviewable } from '@/utils/fileAsset'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'

  defineOptions({ name: 'BidDocumentTab' })

  // readonly：只读模式（项目作废），收掉新建/编辑/作废/提交审核全部写入入口
  const props = withDefaults(
    defineProps<{
      biddingId: number | null
      presetBidding: { id: number; name: string } | null
      readonly?: boolean
    }>(),
    { readonly: false }
  )
  // 向父级上报标书条数，供详情抽屉 Tab 标题显示括号数字
  // void-changed：作废申请/审批后新增审批流程，通知父级刷新
  const emit = defineEmits<{ 'count-change': [count: number]; 'void-changed': [] }>()

  const makings = ref<BidDocMaking[]>([])
  const makingFormVisible = ref(false)
  const editMaking = ref<BidDocMaking | null>(null)
  const submitReviewVisible = ref(false)
  const submitTarget = ref<BidDocMaking | null>(null)
  /**
   * 可提交审核：审核这条线上没有在途轮次
   */
  function canSubmitReview(m: BidDocMaking) {
    const rs = m.reviewStatus || '未提交'
    return rs === '未提交' || rs === '已驳回' || rs === '已撤回'
  }
  function openSubmitReview(m: BidDocMaking) {
    submitTarget.value = m
    submitReviewVisible.value = true
  }

  // 附件预览
  const previewVisible = ref(false)
  const previewFile = ref<string | undefined>(undefined)
  function handlePreview(fileName?: string) {
    previewFile.value = fileName
    previewVisible.value = true
  }

  function checkTag(status: string): 'info' | 'success' | 'danger' {
    if (status === '通过') return 'success'
    if (status === '不通过') return 'danger'
    return 'info'
  }
  function reviewsFor(m: BidDocMaking) {
    return reviews.value
      .filter((review) => review.makingId === m.id)
      .sort((a, b) => b.reviewVersion - a.reviewVersion)
  }
  function formatFileSize(size?: number) {
    if (!size) return '大小未知'
    return size >= 1024 ? `${(size / 1024).toFixed(1)} MB` : `${size} KB`
  }

  async function loadMakings() {
    if (!props.biddingId) return
    try {
      const biddingId = props.biddingId
      const [makingList, reviewList] = await Promise.all([
        fetchAllPages((p) => getMakingList({ biddingId, ...p })),
        fetchAllPages((p) => getDocReviewList({ biddingId, ...p }))
      ])
      makings.value = makingList
      reviews.value = reviewList
    } catch {
      makings.value = []
      reviews.value = []
    }
  }

  // 审核轮次列表：每份标书展示全部审核记录，按版本倒序排列
  const reviews = ref<BidDocReview[]>([])
  function openMakingForm(row: BidDocMaking | null) {
    editMaking.value = row
    makingFormVisible.value = true
  }

  /** 作废审批中或已作废：收起编辑与提交审核 */
  function isVoidActive(m: BidDocMaking) {
    return m.voidStatus === '作废审批中' || m.voidStatus === '已作废'
  }

  // 作废申请/审批弹窗
  const voidVisible = ref(false)
  const voidMode = ref<'apply' | 'approve'>('apply')
  const voidTarget = ref<BidDocMaking | null>(null)
  function openVoid(m: BidDocMaking, mode: 'apply' | 'approve') {
    voidTarget.value = m
    voidMode.value = mode
    voidVisible.value = true
  }

  /** 作废申请/审批完成：刷新标书卡片，并通知父级刷新审批流程 */
  function onVoidSuccess() {
    loadMakings()
    emit('void-changed')
  }
  function reload() {
    loadMakings()
  }

  watch(
    () => props.biddingId,
    (val) => {
      if (val) reload()
    },
    { immediate: true }
  )

  // 列表条数变化时上报父级（Tab 标题括号数字）
  watch(
    () => makings.value.length,
    (count) => emit('count-change', count),
    { immediate: true }
  )

  defineExpose({ reload })
</script>

<style lang="scss" scoped>
  .bid-document-tab {
    .block-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;

      .block-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .block-ops {
        display: inline-flex;
        gap: 8px;
        align-items: center;
      }
    }
    .doc-item {
      padding: 12px;
      margin-bottom: 16px;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 6px;

      .doc-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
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
      // 审核结论小标题：与上方基本信息表拉开层次
      .conclusion-header {
        margin: 12px 0 8px;
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .section-title {
        margin: 8px 0;
        font-size: 13px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
      :deep(.detail-fields) {
        margin-bottom: 8px;
      }
      :deep(.el-descriptions__cell) {
        padding: 6px 10px !important;
        line-height: 20px;
      }
      :deep(.el-descriptions__label) {
        color: var(--el-text-color-secondary);
        white-space: nowrap;
      }
      :deep(.el-descriptions__content) {
        overflow-wrap: anywhere;
      }
      .review-history {
        margin-top: 8px;
      }
      .review-collapse {
        border-top: 0;
        border-bottom: 0;
      }
      :deep(.review-collapse .el-collapse-item__header) {
        min-height: 42px;
        height: auto;
        padding: 6px 10px;
        border: 1px solid var(--el-border-color-lighter);
        border-radius: 4px;
        line-height: 20px;
      }
      :deep(.review-collapse .el-collapse-item__wrap) {
        border-bottom: 0;
      }
      :deep(.review-collapse .el-collapse-item__content) {
        padding: 8px 0 0;
      }
      .review-round {
        padding: 10px;
        margin: 0 0 10px;
        border: 1px solid var(--el-border-color-lighter);
        border-radius: 6px;
        background: var(--el-bg-color);
      }
      .review-round-head {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
        width: 100%;
        padding-right: 8px;
      }
      .review-summary {
        margin-left: auto;
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
      .latest-label {
        font-size: 12px;
        color: var(--el-color-primary);
      }
      .subsection-title {
        margin: 8px 0;
        font-size: 12px;
        font-weight: 600;
        color: var(--el-text-color-secondary);
      }
      .flow-table-wrap {
        margin-top: 8px;
        overflow-x: auto;
      }
      .multiline {
        display: inline-block;
        max-width: 100%;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .reject-reason {
        color: var(--el-color-danger);
      }
      // 附件列表：图标 + 文件名 + 预览/下载
      .attach-list {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
        align-items: center;
        margin-top: 10px;
        font-size: 13px;

        .attach-label {
          color: var(--el-text-color-secondary);
        }

        .attach-item {
          display: inline-flex;
          gap: 4px;
          align-items: center;

          .attach-name {
            color: var(--el-text-color-regular);
          }
        }
      }
    }
  }
</style>
