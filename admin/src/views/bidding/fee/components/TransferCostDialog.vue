<!-- 费用转项目成本（招标文件费须中标 / 履约保证金 / 招标代理费）：先「请选择项目类型」五张卡片，
     选定后关闭弹窗、打开对应结转表单抽屉：公司承担（支撑型/紧密型）→ 其他支出，不占现金流额度；
     客户承担（支撑型）/ 下游承担（紧密型）/ 自营型 → 通用结算支出，占用交付立项现金流额度。
     提交后金额进入「确认流程中」，审批通过才计入已转金额 -->
<template>
  <ElDialog
    :model-value="open"
    title="请选择项目类型"
    width="760px"
    class="transfer-type-dialog"
    @update:model-value="emit('update:open', $event)"
  >
    <div v-if="fee" class="type-summary">
      <span>{{ fee.feeType }}</span>
      <span class="type-summary__divider" aria-hidden="true" />
      <span
        >本次可结转 <b>{{ formatAmount(max) }}</b> 元</span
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
        :aria-label="`${t.label}，${t.desc}`"
        @click="pick(t.value)"
      >
        <span class="type-card__icon" aria-hidden="true"
          ><ElIcon><component :is="t.icon" /></ElIcon
        ></span>
        <span class="type-card__text">
          <span class="type-card__title">
            {{ t.label }}
            <ElTooltip v-if="t.tip" :content="t.tip" placement="top">
              <ElIcon class="type-card__tip" tabindex="0" :aria-label="t.tip" @click.stop
                ><QuestionFilled
              /></ElIcon>
            </ElTooltip>
          </span>
          <span class="type-card__desc">{{ t.desc }}</span>
        </span>
        <ElIcon class="type-card__arrow" aria-hidden="true"><ArrowRight /></ElIcon>
      </button>
    </div>
  </ElDialog>

  <TransferExpenseDrawer
    v-model:open="drawerVisible"
    :fee="fee"
    :project-type="projectType"
    @success="emit('success')"
  />
</template>

<script setup lang="ts">
  import { ref, computed, markRaw } from 'vue'
  import {
    ArrowRight,
    OfficeBuilding,
    QuestionFilled,
    Shop,
    Connection,
    Share,
    User
  } from '@element-plus/icons-vue'
  import {
    repayableOf,
    TRANSFER_FORM_KIND,
    TRANSFER_PROJECT_TYPES,
    type BiddingFee
  } from '@/api/biddingFee'
  import TransferExpenseDrawer from './TransferExpenseDrawer.vue'
  import { formatAmount } from './transferForm'

  defineOptions({ name: 'TransferCostDialog' })

  const props = defineProps<{ open: boolean; fee: BiddingFee | null }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const ICONS: Record<string, any> = {
    '支撑型项目（公司承担）': markRaw(OfficeBuilding),
    '支撑型项目（客户承担）': markRaw(User),
    自营型项目: markRaw(Shop),
    '紧密型项目（公司承担）': markRaw(Connection),
    '紧密型项目（下游承担）': markRaw(Share)
  }
  const TYPE_CARDS = TRANSFER_PROJECT_TYPES.map((t) => {
    const other = TRANSFER_FORM_KIND[t.value] === 'other'
    return {
      ...t,
      icon: ICONS[t.value],
      tone: other ? 'blue' : 'green',
      desc: other ? '填写「其他支出」单，不占现金流额度' : '填写「通用结算支出」单，占用现金流额度'
    }
  })

  const max = computed(() => (props.fee ? Math.max(0, repayableOf(props.fee)) : 0))

  const drawerVisible = ref(false)
  const projectType = ref('')

  function pick(value: string) {
    projectType.value = value
    emit('update:open', false)
    drawerVisible.value = true
  }
</script>

<style lang="scss" scoped>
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
      display: inline-flex;
      gap: 6px;
      align-items: center;
      color: var(--el-text-color-primary);
      font-size: 15px;
      font-weight: 600;
    }

    &__tip {
      color: var(--el-text-color-placeholder);
      font-size: 15px;
      cursor: help;

      &:hover,
      &:focus-visible {
        color: var(--tone);
      }
    }

    &__desc {
      color: var(--el-text-color-secondary);
      font-size: 12px;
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
