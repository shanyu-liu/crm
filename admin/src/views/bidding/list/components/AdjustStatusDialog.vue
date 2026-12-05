<!-- 调整投标状态弹窗：仅流程态项目可用，在流程态之间切换目标状态 -->
<template>
  <ElDrawer
    :model-value="open"
    title="调整投标状态"
    size="1600px"
    @update:model-value="emit('update:open', $event)"
    @closed="resetStatus"
  >
    <ElForm label-width="90px">
      <ElFormItem label="项目名称">
        <span class="status-project-name">{{ bidding?.name }}</span>
      </ElFormItem>
      <ElFormItem label="当前状态">
        <ElTag
          :type="statusTagMap[bidding?.status || '']?.tagType"
          size="small"
          disable-transitions
        >
          {{ statusTagMap[bidding?.status || '']?.label || bidding?.status }}
        </ElTag>
      </ElFormItem>
      <ElFormItem label="目标状态">
        <ElSelect
          fit-input-width
          filterable
          v-model="targetStatus"
          placeholder="请选择目标状态"
          style="width: 100%"
        >
          <ElOption v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
        </ElSelect>
      </ElFormItem>
    </ElForm>
    <!-- 派生态下可选项已收窄为走出派生区间的出口，提示改写为对应说明 -->
    <div v-if="isDerivedStatus" class="status-tip">
      当前状态由标书审核进展自动同步，仅可推进到不再受审核数据影响的下一步；如需继续审核请前往「标书审核」
    </div>
    <div v-else class="status-tip">
      进入开标结果态（已中标/已废标/已流标）请前往详情「开标结果」登记
    </div>
    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="statusLoading" @click="handleAdjustStatus">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { updateBidding, type Bidding } from '@/api/bidding'
  import {
    statusTagMap,
    DOC_REVIEW_DERIVED_STATUSES,
    getAdjustableStatusOptions,
    type BiddingStatus
  } from '../constants'

  defineOptions({ name: 'AdjustStatusDialog' })

  const props = defineProps<{
    /** 弹窗显隐 */
    open: boolean
    /** 待调整状态的招投标项目 */
    bidding: Bidding | null
  }>()

  const emit = defineEmits<{
    (e: 'update:open', value: boolean): void
    /** 状态调整成功，通知父组件刷新 */
    (e: 'success'): void
  }>()

  const statusLoading = ref(false)
  const targetStatus = ref<BiddingStatus | undefined>(undefined)

  // 当前是否处在标书审核派生态：决定可选项范围与提示文案
  const isDerivedStatus = computed(() =>
    DOC_REVIEW_DERIVED_STATUSES.includes(props.bidding?.status as BiddingStatus)
  )
  // 可选目标状态：派生态收窄为出口（标书定稿→已投标/项目作废），其余为全部流程态
  const statusOptions = computed(() => getAdjustableStatusOptions(props.bidding?.status))

  // 弹窗打开时初始化目标状态
  watch(
    () => props.open,
    (val) => {
      if (!val) return
      // 派生态下当前状态不在可选项内，置空让用户显式选出口，避免「与当前一致」的空提交
      targetStatus.value = isDerivedStatus.value
        ? undefined
        : (props.bidding?.status as BiddingStatus)
    }
  )

  /** 提交状态调整：校验目标状态非空且与当前不同后更新 */
  async function handleAdjustStatus() {
    if (!props.bidding || !targetStatus.value) {
      ElMessage.warning('请选择目标状态')
      return
    }
    if (targetStatus.value === props.bidding.status) {
      ElMessage.info('目标状态与当前状态一致，无需调整')
      return
    }
    try {
      statusLoading.value = true
      await updateBidding({ id: props.bidding.id, status: targetStatus.value })
      ElMessage.success('状态调整成功')
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      ElMessage.error(error.message || '状态调整失败')
    } finally {
      statusLoading.value = false
    }
  }

  /** 弹窗关闭后清空目标状态，避免脏状态残留 */
  function resetStatus() {
    targetStatus.value = undefined
  }
</script>

<style lang="scss" scoped>
  // 调整状态弹窗内的项目名与提示文案
  .status-project-name {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  .status-tip {
    margin-top: 4px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    line-height: 1.5;
  }
</style>
