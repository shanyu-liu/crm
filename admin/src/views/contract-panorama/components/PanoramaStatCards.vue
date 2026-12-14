<!-- 合同全景统计卡：合同（关联合同数/签约总额）+ 交付（项目数/在岗人数/项目金额），均为关联组合计口径 -->
<template>
  <div class="statistic-grid">
    <div class="statistic-item">
      <span class="statistic-group">合同</span>
      <ElStatistic title="关联合同数" :value="stats.contractCount" suffix="份" />
      <span class="statistic-description">含最上层合同及全部下级</span>
    </div>
    <div class="statistic-item">
      <span class="statistic-group">合同</span>
      <ElStatistic title="签约总额" :value="stats.totalAmount" suffix="元" :precision="2" />
      <span class="statistic-description">仅统计已生效合同</span>
    </div>
    <div class="statistic-item">
      <span class="statistic-group delivery-group">交付</span>
      <ElStatistic title="交付项目数" :value="stats.deliveryProjectCount" suffix="个" />
      <span class="statistic-description">{{ statusSummary }}</span>
    </div>
    <div class="statistic-item">
      <span class="statistic-group delivery-group">交付</span>
      <ElStatistic title="在岗服务人数" :value="stats.serviceHeadcount" suffix="人" />
      <span class="statistic-description">仅统计进行中项目</span>
    </div>
    <div class="statistic-item">
      <span class="statistic-group delivery-group">交付</span>
      <ElStatistic
        title="交付项目金额合计"
        :value="stats.deliveryAmount"
        suffix="元"
        :precision="2"
      />
      <span class="statistic-description">{{ amountRatio }}</span>
    </div>
  </div>
</template>
<script setup lang="ts">
  import { computed } from 'vue'
  import type { PanoramaStats } from '@/api/contract'

  const props = defineProps<{ stats: PanoramaStats }>()

  // 交付项目状态分布
  const statusSummary = computed(() => {
    const count = props.stats.deliveryStatusCount || {}
    return ['进行中', '已完成', '已暂停'].map((s) => `${s} ${count[s] || 0}`).join(' · ')
  })

  // 项目金额占签约总额比例：分子只取已生效合同下的项目金额，与签约总额同口径
  const amountRatio = computed(() => {
    const { totalAmount, deliveryAmount, effectiveDeliveryAmount } = props.stats
    if (!totalAmount) return '各交付项目分摊金额之和'
    const numerator = effectiveDeliveryAmount ?? deliveryAmount
    return `占签约总额 ${((numerator / totalAmount) * 100).toFixed(1)}%`
  })
</script>
<style scoped lang="scss">
  .statistic-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 12px;
  }

  .statistic-item {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 16px 18px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;

    :deep(.el-statistic__head) {
      margin-bottom: 6px;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }

    :deep(.el-statistic__content) {
      font-size: 22px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .statistic-group {
    align-self: flex-start;
    padding: 2px 8px;
    margin-bottom: 10px;
    font-size: 12px;
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 10px;
  }

  .delivery-group {
    color: var(--el-color-success);
    background: var(--el-color-success-light-9);
  }

  .statistic-description {
    margin-top: 8px;
    overflow: hidden;
    font-size: 12px;
    color: var(--el-text-color-placeholder);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (width <= 1400px) {
    .statistic-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (width <= 768px) {
    .statistic-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
