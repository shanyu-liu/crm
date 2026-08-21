<!-- 开标复盘标签页：开标质疑登记/回复 + 投标复盘记录，数据均按当前项目过滤 -->
<template>
  <div class="review-tab">
    <!-- 开标质疑区块 -->
    <div class="block-header">
      <span class="block-title">开标质疑</span>
      <!-- 右侧操作区：父组件通过 header-extra 插槽注入「操作日志」，与登记质疑按钮同行横排 -->
      <div class="header-actions">
        <slot name="header-extra" />
        <ElButton link type="primary" @click="openChallengeForm">登记质疑</ElButton>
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
      :action-width="90"
      empty-text="暂无质疑记录"
      class="challenge-table"
    >
      <template #col:status="{ row }">
        <ElTag :type="challengeStatusTag(row.status as string)" size="small" disable-transitions>{{
          row.status
        }}</ElTag>
      </template>
      <template #actions="{ row }">
        <ElButton
          v-if="row.status !== '已关闭'"
          link
          type="primary"
          @click="openReply(row as OpenChallenge)"
        >
          登记回复
        </ElButton>
      </template>
    </DynamicTable>
    <!-- 投标复盘区块 -->
    <div class="block-header review-block-header">
      <span class="block-title">复盘记录</span>
      <ElButton link type="primary" @click="openReviewForm(null)">新建复盘</ElButton>
    </div>
    <ElEmpty v-if="!reviews.length" description="暂无复盘记录" :image-size="60" />
    <div v-for="rv in reviews" :key="rv.id" class="review-item">
      <div class="review-head">
        <span class="review-name">{{ rv.name }}</span>
        <span class="review-ops">
          <ElTag :type="reviewStatusTag(rv.status)" size="small" disable-transitions>{{
            rv.status
          }}</ElTag>
          <ElButton link type="primary" @click="openReviewForm(rv)">编辑</ElButton>
          <ElButton link type="danger" @click="removeReview(rv)">删除</ElButton>
        </span>
      </div>
      <ElDescriptions :column="2" border size="small">
        <ElDescriptionsItem label="复盘类型">{{ rv.reviewType || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="复盘负责人">{{ rv.owner || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="评审人">{{ rv.reviewer || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="最后更新时间">{{ rv.updateTime || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="核心原因" :span="2">{{
          rv.coreReason || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="评审意见" :span="2">{{
          rv.reviewComment || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="经验沉淀" :span="2">{{
          rv.experience || '-'
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="复盘附件" :span="2">
          <template v-if="rv.attachments && rv.attachments.length">
            <span v-for="(f, i) in rv.attachments" :key="i" class="attach-name">{{ f.name }}</span>
          </template>
          <template v-else>-</template>
        </ElDescriptionsItem>
      </ElDescriptions>
      <!-- 改进措施表：首列行序号走引擎index,status条件色+空值兜底走插槽 -->
      <DynamicTable
        v-if="rv.improvements.length"
        menu="bidding"
        sub-page="bidding_detail"
        sub-module="improvement_column"
        :data="rv.improvements as unknown as Record<string, unknown>[]"
        size="small"
        :stripe="false"
        class="improve-table"
      >
        <template #col:status="{ row }">
          <ElTag :type="improvementStatusTag(row.status as string)" size="small" disable-transitions>{{
            row.status || '未开始'
          }}</ElTag>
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
    <ReplyDialog
      v-model:open="replyVisible"
      :challenge="currentChallenge"
      @success="loadChallenges"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    getReviewList,
    deleteReview,
    getChallengeList,
    type BiddingReview,
    type OpenChallenge
  } from '@/api/biddingReview'
  import ReviewForm from './ReviewForm.vue'
  import ChallengeForm from './ChallengeForm.vue'
  import ReplyDialog from './ReplyDialog.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'ReviewTab' })

  const props = defineProps<{
    biddingId: number | null
    presetBidding: { id: number; name: string } | null
  }>()
  // 向父级上报（质疑 + 复盘）合计条数，供详情抽屉 Tab 标题显示括号数字
  const emit = defineEmits<{ 'count-change': [count: number] }>()

  const challenges = ref<OpenChallenge[]>([])
  const challengeVisible = ref(false)
  const replyVisible = ref(false)
  const currentChallenge = ref<OpenChallenge | null>(null)
  const reviews = ref<BiddingReview[]>([])
  const reviewVisible = ref(false)
  const currentReview = ref<BiddingReview | null>(null)

  // 复盘状态标签色
  function reviewStatusTag(status: string): 'warning' | 'primary' | 'success' {
    if (status === '复盘中') return 'primary'
    if (status === '已完成') return 'success'
    return 'warning'
  }

  // 改进措施完成状态标签色
  function improvementStatusTag(status: string): 'info' | 'primary' | 'success' {
    if (status === '进行中') return 'primary'
    if (status === '已完成') return 'success'
    return 'info'
  }

  // 质疑审核状态标签色
  function challengeStatusTag(status: string): 'warning' | 'success' | 'info' {
    if (status === '已回复') return 'success'
    if (status === '已关闭') return 'info'
    return 'warning'
  }
  // 加载本项目开标质疑记录
  async function loadChallenges() {
    if (!props.biddingId) return
    try {
      const { data } = await getChallengeList({
        biddingId: props.biddingId,
        page: 1,
        pageSize: 100
      })
      challenges.value = data?.list || []
    } catch {
      challenges.value = []
    }
  }

  // 加载本项目复盘记录
  async function loadReviews() {
    if (!props.biddingId) return
    try {
      const { data } = await getReviewList({ biddingId: props.biddingId, page: 1, pageSize: 100 })
      reviews.value = data?.list || []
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

  // 打开复盘表单（新建传 null，编辑传记录）
  function openReviewForm(row: BiddingReview | null) {
    currentReview.value = row
    reviewVisible.value = true
  }

  // 删除复盘记录，删除前二次确认
  async function removeReview(row: BiddingReview) {
    try {
      await ElMessageBox.confirm(`确定删除复盘「${row.name}」吗？`, '提示', { type: 'warning' })
      await deleteReview(row.id)
      ElMessage.success('删除成功')
      loadReviews()
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close' && error?.message) ElMessage.error(error.message)
    }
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
      justify-content: space-between;
      align-items: center;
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

    // 开标质疑表格与下方复盘区块留间距
    .challenge-table {
      margin-bottom: 8px;
    }

    // 附件文件名：多个横向排列，逗号自然分隔靠间距
    .attach-name {
      & + .attach-name {
        margin-left: 12px;
      }
    }

    // 投标复盘区块头部与上方质疑区块留间距
    .review-block-header {
      margin-top: 24px;
    }

    // 复盘记录条目：多条复盘之间留间距
    .review-item {
      & + .review-item {
        margin-top: 16px;
        padding-top: 16px;
        border-top: 1px solid var(--el-border-color-lighter);
      }

      .review-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;

        .review-name {
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .review-ops {
          display: flex;
          align-items: center;
          gap: 8px;
        }
      }

      .improve-table {
        margin-top: 12px;
      }
    }
  }
</style>
