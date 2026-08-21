<!-- 工作台聚焦条：横向 5 张指标卡，聚合跨业务域「火情」，点击联动待办筛选 -->
<template>
  <div class="focus-bar" role="list" aria-label="今日聚焦">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      role="listitem"
      class="focus-item"
      :class="[`f-${item.key}`, { active: active === item.key }]"
      @click="emit('select', item.key)"
    >
      <span class="focus-ic"><ElIcon><component :is="item.icon" /></ElIcon></span>
      <span class="focus-text">
        <span class="focus-num">{{ item.value }}</span>
        <span class="focus-label">{{ item.label }}</span>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
  // 聚焦条：纯展示 + 选中态受控，指标数据与选中项由父级传入
  import { computed, type Component } from 'vue'
  import { AlarmClock, Bell, Calendar, Checked, Tickets } from '@element-plus/icons-vue'

  /** 聚焦项标识 */
  export type FocusKey = 'todo' | 'overdue' | 'approval' | 'warn' | 'today'

  /** 各聚焦指标计数 */
  export interface FocusStat {
    /** 今日待处理 */
    todo: number
    /** 已逾期 */
    overdue: number
    /** 待我审批 */
    approval: number
    /** 到期预警 */
    warn: number
    /** 今日日程 */
    today: number
  }

  const props = defineProps<{
    /** 各指标计数 */
    stat: FocusStat
    /** 当前激活的聚焦项，null 表示无 */
    active: FocusKey | null
  }>()

  const emit = defineEmits<{
    select: [key: FocusKey]
  }>()

  // 指标卡定义（顺序即展示顺序）
  const DEFS: Array<{ key: FocusKey; label: string; icon: Component }> = [
    { key: 'todo', label: '今日待处理', icon: Tickets },
    { key: 'overdue', label: '已逾期', icon: AlarmClock },
    { key: 'approval', label: '待我审批', icon: Checked },
    { key: 'warn', label: '到期预警', icon: Bell },
    { key: 'today', label: '今日日程', icon: Calendar }
  ]

  const items = computed(() =>
    DEFS.map((def) => ({ ...def, value: props.stat[def.key] }))
  )
</script>

<style lang="scss" scoped>
  .focus-bar {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 12px;

    .focus-item {
      position: relative;
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 16px 18px;
      overflow: hidden;
      text-align: left;
      cursor: pointer;
      background: var(--el-bg-color);
      border: 0;
      border-radius: 10px;
      box-shadow: 0 1px 3px rgb(0 0 0 / 6%);
      // 仅动画合成器友好属性
      transition: transform 0.15s, box-shadow 0.15s;

      // 左侧色条
      &::before {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: 4px;
        content: '';
      }

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 16px rgb(0 0 0 / 8%);
      }

      &.active {
        box-shadow: inset 0 0 0 2px var(--el-color-primary);
      }
    }

    .focus-ic {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      font-size: 20px;
      border-radius: 10px;

      .el-icon {
        font-size: 20px;
      }
    }

    .focus-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .focus-num {
      font-size: 24px;
      font-weight: 700;
      line-height: 1.1;
    }

    .focus-label {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    // 各指标主题色：色条 + 图标底色
    .f-todo::before {
      background: var(--el-color-primary);
    }

    .f-todo .focus-ic {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }

    .f-overdue::before {
      background: var(--el-color-danger);
    }

    .f-overdue .focus-ic {
      color: var(--el-color-danger);
      background: var(--el-color-danger-light-9);
    }

    .f-overdue .focus-num {
      color: var(--el-color-danger);
    }

    .f-approval::before {
      background: var(--el-color-warning);
    }

    .f-approval .focus-ic {
      color: var(--el-color-warning);
      background: var(--el-color-warning-light-9);
    }

    .f-warn::before {
      background: var(--el-color-warning);
    }

    .f-warn .focus-ic {
      color: var(--el-color-warning);
      background: var(--el-color-warning-light-9);
    }

    .f-today::before {
      background: var(--el-color-success);
    }

    .f-today .focus-ic {
      color: var(--el-color-success);
      background: var(--el-color-success-light-9);
    }
  }

  // 窄屏堆叠为两行
  @media (max-width: 992px) {
    .focus-bar {
      grid-template-columns: repeat(2, 1fr);
    }
  }
</style>
