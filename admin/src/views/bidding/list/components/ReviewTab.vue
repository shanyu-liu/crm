<!-- 开标复盘标签页：开标质疑登记/回复 + 投标复盘记录，数据均按当前项目过滤 -->
<template>
  <div class="review-tab">
    <!-- 开标质疑区块 -->
    <div class="block-header">
      <span class="block-title">开标质疑</span>
      <!-- 右侧操作区：父组件通过 header-extra 插槽注入「操作日志」，排在登记质疑按钮之后 -->
      <div class="header-actions">
        <!-- 作废项目为归档只读视图：收掉登记质疑入口 -->
        <ElButton v-if="!readonly" link type="primary" @click="openChallengeForm"
          >登记质疑</ElButton
        >
        <slot name="header-extra" />
      </div>
    </div>
    <!-- 开标质疑表：列走配置驱动,replyDeadline空值走引擎兜底,status条件色/操作走插槽 -->
    <DynamicTable
      menu="bidding"
      sub-page="bidding_detail"
      sub-module="challenge_column"
      :data="challenges as unknown as Record<string, unknown>[]"
      size="small"
      :stripe="false"
      :action-width="150"
      row-key="id"
      :default-expand-all="true"
      empty-text="暂无质疑记录"
      class="challenge-table"
    >
      <template #col:status="{ row }">
        <ElTag :type="challengeStatusTag(row.status as string)" size="small" disable-transitions>{{
          challengeStatusText(row.status as string)
        }}</ElTag>
      </template>
      <template #col:voidStatus="{ row }">
        <VoidStatusTag :status="row.voidStatus as string" />
      </template>
      <!-- 展开行：回复子表（序号走引擎index，回复内容/回复状态虚拟列走插槽），与拜访待办展开行同写法 -->
      <template #expand="{ row }">
        <div class="expand-wrap">
          <DynamicTable
            menu="bidding"
            sub-page="bidding_detail"
            sub-module="challenge_reply_column"
            :data="challengeReplyRows(row as unknown as OpenChallenge)"
            size="small"
            :stripe="false"
          >
            <!-- 回复内容：已回复/已关闭显示回复文本（空值「-」），待审核显示红色「未回复」 -->
            <template #col:replyContent="{ row: reply }">
              <p v-if="reply.replied || reply.closed" class="reply-text">
                {{ reply.replyContent || '-' }}
              </p>
              <span v-else class="reply-empty">未回复</span>
            </template>
            <template #col:replyStatus="{ row: reply }">
              <ElTag v-if="reply.closed" type="info" size="small" disable-transitions>
                已关闭
              </ElTag>
              <ElTag
                v-else
                :type="reply.replied ? 'success' : 'danger'"
                size="small"
                disable-transitions
              >
                {{ reply.replied ? '已回复' : '未回复' }}
              </ElTag>
            </template>
          </DynamicTable>
        </div>
      </template>
      <!-- 质疑只允许登记回复，不提供作废入口；工作台详情下也可登记回复 -->
      <template #actions="{ row }">
        <template v-if="!readonly || allowHandle">
          <ElButton
            v-if="row.status !== '已关闭'"
            link
            type="primary"
            @click="openReply(row as OpenChallenge)"
          >
            登记回复
          </ElButton>
        </template>
      </template>
    </DynamicTable>
    <!-- 投标复盘区块 -->
    <div class="block-header review-block-header">
      <span class="block-title">复盘记录</span>
      <ElButton v-if="!readonly" link type="primary" @click="openReviewForm(null)"
        >新建复盘</ElButton
      >
    </div>
    <ElEmpty v-if="!reviews.length" description="暂无复盘记录" :image-size="60" />
    <div v-for="rv in reviews" :key="rv.id" class="review-item">
      <div class="review-head">
        <span class="review-name">{{ rv.name }}</span>
        <span class="review-ops">
          <VoidStatusTag :status="rv.voidStatus" with-label />
          <!-- 复盘不提供删除，统一作废审批；作废审批中只留审批入口，已作废只读留痕 -->
          <template v-if="!readonly">
            <ElButton
              v-if="rv.voidStatus === '作废审批中'"
              link
              type="primary"
              @click="openVoid('review', rv, 'approve')"
              >审批作废</ElButton
            >
            <template v-else-if="rv.voidStatus !== '已作废'">
              <ElButton link type="primary" @click="openReviewForm(rv)">编辑</ElButton>
              <ElButton link type="danger" @click="openVoid('review', rv, 'apply')">作废</ElButton>
            </template>
          </template>
        </span>
      </div>
      <DetailDescriptions :column="3" presentation="table" size="small">
        <ElDescriptionsItem label="复盘类型">{{ rv.reviewType || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="复盘负责人">{{ rv.owner || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="评审人">{{ rv.reviewer || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="创建人">{{ rv.creatorName || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="创建时间">{{ rv.createTime || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="最后更新时间">{{ rv.updateTime || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="核心原因" :span="3">{{
          rv.coreReason || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="评审意见" :span="3">{{
          rv.reviewComment || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="经验沉淀" :span="3">{{
          rv.experience || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="复盘附件" :span="3">
          <AttachmentListView :model-value="rv.attachments" />
        </ElDescriptionsItem>
      </DetailDescriptions>
      <!-- 改进措施表：首列行序号走引擎index -->
      <DynamicTable
        v-if="rv.improvements.length"
        menu="bidding"
        sub-page="bidding_detail"
        sub-module="improvement_column"
        :data="rv.improvements as unknown as Record<string, unknown>[]"
        size="small"
        :stripe="false"
        :action-width="170"
        row-key="id"
        :default-expand-all="true"
        class="improve-table"
      >
        <template #col:voidStatus="{ row }">
          <VoidStatusTag :status="row.voidStatus as string" />
        </template>
        <!-- 展开行：完成情况子表（序号走引擎index，完成情况/完成状态虚拟列走插槽），与质疑回复展开行同写法 -->
        <template #expand="{ row }">
          <div class="expand-wrap">
            <DynamicTable
              menu="bidding"
              sub-page="bidding_detail"
              sub-module="improvement_done_column"
              :data="improvementDoneRows(row as unknown as ImprovementItem)"
              size="small"
              :stripe="false"
            >
              <!-- 完成情况：已登记显示说明与附件，未登记显示占位 -->
              <template #col:completionNote="{ row: done }">
                <div v-if="done.completed" class="improve-done">
                  <p class="reply-text">{{ done.completionNote || '-' }}</p>
                  <AttachmentListView
                    v-if="(done.completionAttachments as unknown[] | undefined)?.length"
                    :model-value="done.completionAttachments"
                  />
                </div>
                <span v-else class="reply-empty">未登记</span>
              </template>
              <!-- 完成时间：仅已完成且有时间时显示 -->
              <template #col:completedTime="{ row: done }">{{
                done.completed && done.completedTime ? done.completedTime : '-'
              }}</template>
              <template #col:completed="{ row: done }">
                <!-- 已作废且未完成的措施不可登记，显示灰色「已作废」而非「未完成」 -->
                <ElTag
                  v-if="!done.completed && done.voidStatus === '已作废'"
                  type="info"
                  size="small"
                  disable-transitions
                >
                  已作废
                </ElTag>
                <ElTag
                  v-else
                  :type="done.completed ? 'success' : 'warning'"
                  size="small"
                  disable-transitions
                >
                  {{ done.completed ? '已完成' : '未完成' }}
                </ElTag>
              </template>
            </DynamicTable>
          </div>
        </template>
        <template #actions="{ row }">
          <!-- 工作台待办入口：未登记完成且未作废的措施可登记完成情况 -->
          <ElButton
            v-if="allowHandle && canRegisterDone(row as ImprovementItem)"
            link
            type="primary"
            @click="openComplete(row as ImprovementItem)"
          >
            登记完成情况
          </ElButton>
          <template v-if="!readonly">
            <ElButton
              v-if="row.voidStatus === '作废审批中'"
              link
              type="primary"
              @click="openVoid('improvement', row as Record<string, unknown>, 'approve')"
              >审批作废</ElButton
            >
            <ElButton
              v-else-if="row.voidStatus !== '已作废'"
              link
              type="danger"
              @click="openVoid('improvement', row as Record<string, unknown>, 'apply')"
              >作废</ElButton
            >
          </template>
        </template>
      </DynamicTable>
    </div>

    <!-- 复盘表单弹窗：锁定当前项目 -->
    <ReviewForm
      v-model:open="reviewVisible"
      :edit-data="currentReview"
      :preset-bidding="presetBidding"
      @success="loadReviews"
    />
    <!-- 开标质疑登记弹窗：锁定当前项目 -->
    <ChallengeForm
      v-model:open="challengeVisible"
      :preset-bidding="presetBidding"
      @success="loadChallenges"
    />
    <!-- 质疑回复登记弹窗 -->
    <ReplyDialog v-model:open="replyVisible" :challenge="currentChallenge" @success="onReplied" />
    <!-- 改进措施完成情况登记弹窗 -->
    <ImprovementCompleteDialog
      v-model:open="completeVisible"
      :improvement="currentImprovement"
      @success="onCompleted"
    />

    <!-- 质疑 / 复盘作废申请/审批弹窗 -->
    <VoidApprovalDialog
      v-model="voidVisible"
      :mode="voidMode"
      :target-type="voidType"
      :target-id="voidTargetId"
      :target-label="voidLabel"
      :reason="voidReason"
      @success="onVoidSuccess"
    />
  </div>
</template>

<script setup lang="ts">
  import DetailDescriptions from '@/components/business/DetailDescriptions/index.vue'
  import { ref, watch } from 'vue'
  import {
    getReviewList,
    getChallengeList,
    type BiddingReview,
    type ImprovementItem,
    type OpenChallenge
  } from '@/api/biddingReview'
  import { fetchAllPages } from '@/utils/http/pagination'
  import ReviewForm from './ReviewForm.vue'
  import ChallengeForm from './ChallengeForm.vue'
  import ReplyDialog from './ReplyDialog.vue'
  import ImprovementCompleteDialog from './ImprovementCompleteDialog.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import VoidApprovalDialog from './VoidApprovalDialog.vue'
  import VoidStatusTag from './VoidStatusTag.vue'

  defineOptions({ name: 'ReviewTab' })

  // readonly：只读模式（项目作废），收掉质疑/复盘的全部写入入口
  const props = withDefaults(
    defineProps<{
      biddingId: number | null
      presetBidding: { id: number; name: string } | null
      readonly?: boolean
      /** 工作台待办入口：只读下仍放开「登记回复 / 登记完成情况」 */
      allowHandle?: boolean
    }>(),
    { readonly: false, allowHandle: false }
  )
  // 向父级上报（质疑 + 复盘）合计条数，供详情抽屉 Tab 标题显示括号数字
  // void-changed：作废申请/审批后新增审批流程，通知父级刷新
  // handled：质疑回复 / 措施完成登记后，通知父级刷新（联动工作台待办）
  const emit = defineEmits<{
    'count-change': [count: number]
    'void-changed': []
    handled: []
  }>()

  const challenges = ref<OpenChallenge[]>([])
  const challengeVisible = ref(false)
  const replyVisible = ref(false)
  const currentChallenge = ref<OpenChallenge | null>(null)
  const completeVisible = ref(false)
  const currentImprovement = ref<ImprovementItem | null>(null)
  const reviews = ref<BiddingReview[]>([])
  const reviewVisible = ref(false)
  const currentReview = ref<BiddingReview | null>(null)

  // 回复状态文案：待审核即尚未登记回复，显示「未回复」
  function challengeStatusText(status: string): string {
    return status === '待审核' ? '未回复' : status
  }
  // 回复状态标签色
  function challengeStatusTag(status: string): 'warning' | 'success' | 'info' {
    if (status === '已回复') return 'success'
    if (status === '已关闭') return 'info'
    return 'warning'
  }
  // 质疑展开行子表数据：每条质疑对应一行回复；仅「已回复」算已回复，「已关闭」单独标识，待审核视为未回复
  function challengeReplyRows(row: OpenChallenge): Record<string, unknown>[] {
    return [
      {
        id: row.id,
        replied: row.status === '已回复',
        closed: row.status === '已关闭',
        replyContent: row.replyContent,
        replyTime: row.replyTime
      }
    ]
  }
  // 改进措施展开行子表数据：每条措施对应一行完成情况
  function improvementDoneRows(row: ImprovementItem): Record<string, unknown>[] {
    return [
      {
        id: row.id,
        completed: row.completed,
        completionNote: row.completionNote,
        completedTime: row.completedTime,
        completionAttachments: row.completionAttachments,
        voidStatus: row.voidStatus
      }
    ]
  }
  // 加载本项目开标质疑记录
  async function loadChallenges() {
    if (!props.biddingId) return
    try {
      const biddingId = props.biddingId
      challenges.value = await fetchAllPages((p) => getChallengeList({ biddingId, ...p }))
    } catch {
      challenges.value = []
    }
  }

  // 加载本项目复盘记录
  async function loadReviews() {
    if (!props.biddingId) return
    try {
      const biddingId = props.biddingId
      reviews.value = await fetchAllPages((p) => getReviewList({ biddingId, ...p }))
    } catch {
      reviews.value = []
    }
  }

  // 打开质疑登记表单
  function openChallengeForm() {
    challengeVisible.value = true
  }

  // 打开质疑回复登记
  function openReply(row: OpenChallenge) {
    currentChallenge.value = row
    replyVisible.value = true
  }

  // 质疑回复登记成功：刷新质疑列表并通知父级
  function onReplied() {
    loadChallenges()
    emit('handled')
  }

  // 措施可登记完成情况：未作废且未登记完成
  function canRegisterDone(row: ImprovementItem) {
    return row.voidStatus !== '已作废' && !row.completed
  }

  // 打开改进措施完成情况登记
  function openComplete(row: ImprovementItem) {
    currentImprovement.value = row
    completeVisible.value = true
  }

  // 完成情况登记成功：刷新复盘列表并通知父级
  function onCompleted() {
    loadReviews()
    emit('handled')
  }

  // 打开复盘表单（新建传 null，编辑传记录）
  function openReviewForm(row: BiddingReview | null) {
    currentReview.value = row
    reviewVisible.value = true
  }

  // 质疑 / 复盘作废申请/审批弹窗（两类共用一个弹窗）
  const voidVisible = ref(false)
  const voidMode = ref<'apply' | 'approve'>('apply')
  const voidType = ref<'challenge' | 'review' | 'improvement'>('review')
  const voidTargetId = ref<number | null>(null)
  const voidLabel = ref('')
  const voidReason = ref('')
  function openVoid(
    type: 'challenge' | 'review' | 'improvement',
    row: Record<string, unknown> | BiddingReview,
    mode: 'apply' | 'approve'
  ) {
    const r = row as Record<string, unknown>
    const text = String(r.content || '')
    voidType.value = type
    voidTargetId.value = r.id as number
    voidLabel.value =
      type === 'review'
        ? `复盘「${r.name}」`
        : type === 'improvement'
          ? `改进措施「${r.action}」`
          : `质疑「${text.length > 20 ? `${text.slice(0, 20)}…` : text}」`
    voidReason.value = (r.voidReason as string) || ''
    voidMode.value = mode
    voidVisible.value = true
  }

  /** 作废申请/审批完成：刷新对应列表，并通知父级刷新审批流程 */
  function onVoidSuccess() {
    if (voidType.value === 'challenge') loadChallenges()
    else loadReviews()
    emit('void-changed')
  }

  // biddingId 变化时（切换项目/打开详情）重新拉取质疑与复盘数据
  watch(
    () => props.biddingId,
    (id) => {
      if (id) {
        loadChallenges()
        loadReviews()
      } else {
        challenges.value = []
        reviews.value = []
      }
    },
    { immediate: true }
  )

  // 质疑或复盘条数变化时上报父级（Tab 标题括号数字，取两者之和）
  watch(
    () => challenges.value.length + reviews.value.length,
    (count) => emit('count-change', count),
    { immediate: true }
  )

  // 暴露刷新方法，供父组件在重新加载详情时主动同步
  defineExpose({ reload })

  function reload() {
    loadChallenges()
    loadReviews()
  }
</script>

<style lang="scss" scoped>
  .review-tab {
    // 区块头部：标题 + 右侧操作按钮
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

      // 右侧操作按钮横排容器
      .header-actions {
        display: flex;
        align-items: center;
      }
    }

    // 回复内容 / 完成情况单元格：长文本换行，空值用占位色
    .reply-text {
      margin: 0;
      line-height: 1.5;
      word-break: break-all;
    }

    .reply-empty {
      color: var(--el-text-color-placeholder);
    }

    // 完成情况：与拜访待办「反馈结果」一致，文本与附件纵向排列，间距 6px，不额外居中
    .improve-done {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    // 展开行内嵌子表容器：与拜访待办展开行同内边距
    .expand-wrap {
      padding: 12px 16px;
    }

    // 开标质疑表格与下方复盘区块留间距
    .challenge-table {
      margin-bottom: 8px;
    }

    // 投标复盘区块头部与上方质疑区块留间距
    .review-block-header {
      margin-top: 24px;
    }

    // 复盘记录条目：多条复盘之间留间距
    .review-item {
      padding: 12px;
      border: 1px solid var(--el-border-color-lighter);
      border-radius: 6px;

      & + .review-item {
        margin-top: 16px;
      }

      .review-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;

        .review-name {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .review-ops {
          display: flex;
          gap: 8px;
          align-items: center;
        }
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
        color: var(--el-text-color-primary);
        overflow-wrap: anywhere;
      }

      .improve-table {
        margin-top: 12px;
      }
    }
  }
</style>
