<!-- 经营费用报销（招标文件费，不限投标结果）：先「请选择报销类型」日常报销 / 公摊报销，
     选定后关闭弹窗、打开对应申请抽屉（ReimburseFormDrawer）。卡片样式对齐转项目成本的类型选择弹窗 -->
<template>
  <ElDialog
    :model-value="open"
    title="请选择报销类型"
    width="680px"
    append-to-body
    @update:model-value="emit('update:open', $event)"
    @closed="!drawerVisible && emit('closed')"
  >
    <div class="type-summary">
      <span>招标文件费「{{ fee.code }}」</span>
      <span class="type-summary__divider" aria-hidden="true" />
      <span
        >可冲销金额 <b>{{ formatAmount(max) }}</b> 元</span
      >
    </div>
    <div class="type-grid" role="list">
      <button
        v-for="t in TYPE_CARDS"
        :key="t.value"
        type="button"
        class="type-card"
        :class="`type-card--${t.tone}`"
        role="listitem"
        :aria-label="`${t.value}，${t.desc}`"
        @click="pick(t.value)"
      >
        <span class="type-card__icon" aria-hidden="true"
          ><ElIcon><component :is="t.icon" /></ElIcon
        ></span>
        <span class="type-card__text">
          <span class="type-card__title">{{ t.value }}</span>
          <span class="type-card__desc">{{ t.desc }}</span>
        </span>
        <ElIcon class="type-card__arrow" aria-hidden="true"><ArrowRight /></ElIcon>
      </button>
    </div>
  </ElDialog>

  <ReimburseFormDrawer
    v-if="type"
    v-model:open="drawerVisible"
    :fee="fee"
    :type="type"
    @success="emit('success')"
  />
</template>

<script setup lang="ts">
  import { computed, markRaw, ref, watch } from 'vue'
  import { ArrowRight, Share, Tickets } from '@element-plus/icons-vue'
  import { repayableOf, type BiddingFee, type ReimburseType } from '@/api/biddingFee'
  import ReimburseFormDrawer from './ReimburseFormDrawer.vue'
  import { formatAmount } from './transferForm'

  defineOptions({ name: 'ReimburseDialog' })

  const props = defineProps<{ open: boolean; fee: BiddingFee }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: []; closed: [] }>()

  // 描述按两张申请表单的实际差异写
  const TYPE_CARDS: { value: ReimburseType; desc: string; icon: any; tone: string }[] = [
    {
      value: '日常报销',
      desc: '每条明细单独选预算科目、填报销内容',
      icon: markRaw(Tickets),
      tone: 'blue'
    },
    {
      value: '公摊报销',
      desc: '统一预算科目，明细按项目填写，支持批量导入',
      icon: markRaw(Share),
      tone: 'green'
    }
  ]

  const max = computed(() => Math.max(0, repayableOf(props.fee)))

  const type = ref<ReimburseType | null>(null)
  const drawerVisible = ref(false)

  function pick(t: ReimburseType) {
    type.value = t
    drawerVisible.value = true
    emit('update:open', false)
  }

  // 抽屉关闭后通知父级卸载（父级按需挂载本组件）
  watch(drawerVisible, (v) => {
    if (!v) emit('closed')
  })
</script>

<style lang="scss" scoped>
  // 对齐 TransferCostDialog 的类型选择卡片
  .type-summary {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: 16px;
    padding: 10px 14px;
    color: var(--el-text-color-regular);
    font-size: 13px;
    background: var(--el-fill-color-lighter);
    border-radius: 6px;

    b {
      color: var(--el-color-primary);
      font-size: 15px;
    }

    &__divider {
      width: 1px;
      height: 12px;
      background: var(--el-border-color);
    }
  }

  .type-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
  }

  .type-card {
    --tone: var(--el-color-primary);
    --tone-bg: var(--el-color-primary-light-9);

    display: flex;
    gap: 14px;
    align-items: center;
    min-height: 92px;
    padding: 16px 18px;
    text-align: left;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 10px;
    cursor: pointer;
    transition:
      border-color 0.2s,
      box-shadow 0.2s,
      transform 0.2s;

    &--green {
      --tone: var(--el-color-success);
      --tone-bg: var(--el-color-success-light-9);
    }

    &:hover,
    &:focus-visible {
      border-color: var(--tone);
      outline: none;
      box-shadow: 0 6px 18px rgb(0 0 0 / 8%);
      transform: translateY(-2px);

      .type-card__arrow {
        color: var(--tone);
        transform: translateX(3px);
      }
    }

    &__icon {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 46px;
      height: 46px;
      color: var(--tone);
      font-size: 22px;
      background: var(--tone-bg);
      border-radius: 12px;
    }

    &__text {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    &__title {
      color: var(--el-text-color-primary);
      font-size: 15px;
      font-weight: 600;
    }

    &__desc {
      color: var(--el-text-color-secondary);
      font-size: 12px;
      line-height: 1.5;
    }

    &__arrow {
      flex: none;
      color: var(--el-text-color-placeholder);
      transition:
        color 0.2s,
        transform 0.2s;
    }
  }
</style>
