<!-- 数据概览挂件：我的商机 / 进行中招投标 / 本月合同 / 待办总数，各自派生计数，可点击跳转 -->
<template>
  <div class="stats-widget annot-workbench-index-field-stats-widget">
    <button
      v-for="metric in metrics"
      :key="metric.key"
      type="button"
      class="stat-cell"
      @click="goPath(metric.path)"
    >
      <span class="stat-value" :class="{ loading: metric.value === null }">
        {{ metric.value === null ? '—' : metric.value }}
      </span>
      <span class="stat-label">{{ metric.label }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
  // 统计卡：四项指标并行加载，失败以占位兜底互不影响
  import { computed, onMounted, reactive } from 'vue'
  import { useRouter } from 'vue-router'
  import { useUserStore } from '@/store/modules/user'
  import { getOpportunityList } from '@/api/opportunity'
  import { getBiddingList } from '@/api/bidding'
  import { getContractList } from '@/api/contract'
  import { getReminderList } from '@/api/reminder'

  const router = useRouter()
  const userStore = useUserStore()

  // null 表示尚未加载或加载失败，模板显示占位
  const counts = reactive<{
    opportunity: number | null
    bidding: number | null
    contract: number | null
    todo: number | null
  }>({
    opportunity: null,
    bidding: null,
    contract: null,
    todo: null
  })

  const metrics = computed(() => [
    { key: 'opportunity', label: '我的商机', value: counts.opportunity, path: '/opportunity/list' },
    { key: 'bidding', label: '进行中招投标', value: counts.bidding, path: '/bidding/list' },
    { key: 'contract', label: '本月合同', value: counts.contract, path: '/contract/list' },
    { key: 'todo', label: '待办总数', value: counts.todo, path: '/workbench/index' }
  ])

  // 我的商机：按当前用户 ownerId 过滤，取分页总数
  async function loadOpportunity() {
    try {
      const ownerId = userStore.getUserInfo?.id
      const { data } = await getOpportunityList({ ownerId, pageSize: 1 })
      counts.opportunity = data?.pagination?.total ?? 0
    } catch {
      counts.opportunity = null
    }
  }

  // 进行中招投标：尚未出结果（未进入已中标/已废标/已流标终态）视为进行中
  async function loadBidding() {
    try {
      const { data } = await getBiddingList({ pageSize: 999 })
      const finished = ['已中标', '已废标', '已流标']
      counts.bidding = (data?.list || []).filter((item) => !finished.includes(item.status)).length
    } catch {
      counts.bidding = null
    }
  }

  // 本月合同：签订日期落在当前自然月
  async function loadContract() {
    try {
      const { data } = await getContractList({ pageSize: 999 })
      const monthKey = currentMonthKey()
      counts.contract = (data?.list || []).filter((item) =>
        (item.signDate || '').startsWith(monthKey)
      ).length
    } catch {
      counts.contract = null
    }
  }

  // 待办总数：待处理状态
  async function loadTodo() {
    try {
      const { data } = await getReminderList({ status: 1 })
      counts.todo = (data || []).length
    } catch {
      counts.todo = null
    }
  }

  onMounted(() => {
    loadOpportunity()
    loadBidding()
    loadContract()
    loadTodo()
  })

  function goPath(path: string) {
    if (path) router.push(path)
  }

  // 当前年月 YYYY-MM
  function currentMonthKey() {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  }
</script>

<style lang="scss" scoped>
  .stats-widget {
    display: grid;
    // 四指标等分，细分隔线区隔（项目统计区约定，非独立色块卡）
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1px;
    height: 100%;
    overflow: hidden;
    background: var(--el-border-color-lighter);
    border-radius: 8px;

    .stat-cell {
      display: flex;
      flex-direction: column;
      gap: 6px;
      align-items: center;
      justify-content: center;
      padding: 8px;
      cursor: pointer;
      background: var(--el-fill-color-blank);
      border: 0;

      &:hover {
        background: var(--el-fill-color-light);
      }

      .stat-value {
        font-size: 26px;
        font-weight: 600;
        line-height: 1.1;
        color: var(--el-text-color-primary);

        &.loading {
          color: var(--el-text-color-placeholder);
        }
      }

      .stat-label {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    // 窄屏两列
    @media (max-width: 768px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
