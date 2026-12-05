<!-- 字段概览条：反映当前筛选结果的四项统计，其中两项可点击作为快捷筛选开关 -->
<template>
  <div class="summary-bar">
    <div class="summary-item">
      <span class="summary-value">{{ summary.fieldCount }}</span>
      <span class="summary-label">业务字段</span>
    </div>
    <ElDivider direction="vertical" />
    <div class="summary-item">
      <span class="summary-value">{{ summary.positionCount }}</span>
      <span class="summary-label">处位置出现</span>
    </div>
    <ElDivider direction="vertical" />
    <button
      type="button"
      class="summary-item is-clickable"
      :class="{ active: multiActive }"
      :aria-pressed="multiActive"
      @click="emit('toggle-multi')"
    >
      <span class="summary-value">{{ summary.multiPositionCount }}</span>
      <span class="summary-label">多位置使用</span>
    </button>
    <ElDivider direction="vertical" />
    <button
      type="button"
      class="summary-item is-clickable"
      :class="{ active: crossActive }"
      :aria-pressed="crossActive"
      @click="emit('toggle-cross')"
    >
      <span class="summary-value">{{ summary.crossMenuCount }}</span>
      <span class="summary-label">跨模块复用</span>
    </button>

    <!-- 指标口径提示：数字取当前筛选结果，点了快捷筛选后其余指标是筛选集内的再统计 -->
    <ElTooltip content="以上数字均为当前筛选结果内的统计，清空筛选后可见全量口径" placement="top">
      <ElIcon class="summary-help"><QuestionFilled /></ElIcon>
    </ElTooltip>

    <!-- 右侧：已选导航标签 + 页面级入口。两者同属「当前上下文」，与表格内的行级操作分层 -->
    <div class="summary-tail">
      <span v-if="navLabel" class="location-chip">
        {{ navLabel }}
        <ElIcon class="chip-close" @click="emit('clear-nav')"><Close /></ElIcon>
      </span>
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
  import { Close, QuestionFilled } from '@element-plus/icons-vue'
  import type { DictFieldGroupSummary } from '@/api/dictionary'

  defineProps<{
    /** 当前筛选结果的统计摘要 */
    summary: DictFieldGroupSummary
    /** 「只看多位置」是否已开启 */
    multiActive: boolean
    /** 「只看跨模块」是否已开启 */
    crossActive: boolean
    /** 左侧导航已选项的显示名（位置面包屑或字段名），为空则不显示标签 */
    navLabel?: string
  }>()

  const emit = defineEmits<{
    /** 切换「只看多位置使用」 */
    'toggle-multi': []
    /** 切换「只看跨模块复用」 */
    'toggle-cross': []
    /** 清空左侧导航选择 */
    'clear-nav': []
  }>()
</script>

<style lang="scss" scoped>
  .summary-bar {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 12px 20px;
    background: var(--el-bg-color);
    border-radius: 12px;

    .summary-item {
      display: flex;
      align-items: baseline;
      gap: 6px;
      padding: 2px 10px;
      border: none;
      background: transparent;
      border-radius: 6px;
      font: inherit;

      .summary-value {
        font-size: 20px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .summary-label {
        font-size: 13px;
        color: var(--el-text-color-secondary);
      }
    }

    .is-clickable {
      cursor: pointer;
      transition: background-color 0.2s;

      &:hover {
        background: var(--el-fill-color-light);
      }

      &.active {
        background: var(--el-color-primary-light-9);

        .summary-value,
        .summary-label {
          color: var(--el-color-primary);
        }
      }
    }

    .summary-help {
      margin-left: 4px;
      color: var(--el-text-color-placeholder);
      font-size: 14px;
      cursor: help;
    }

    // 尾部整体推到右端，内部标签与按钮组保持一致间距
    .summary-tail {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    // 已选导航标签：点叉清空
    .location-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      font-size: 13px;
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
      border-radius: 4px;

      .chip-close {
        cursor: pointer;
        font-size: 12px;
      }
    }
  }
</style>
