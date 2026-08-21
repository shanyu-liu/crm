<!-- 调整投标状态弹窗：仅流程态项目可用，在流程态之间切换目标状态 -->
<template>
  <ElDrawer
    :model-value="open"
    title="调整投标状态"
    size="960px"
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
        <ElSelect fit-input-width filterable v-model="targetStatus" placeholder="请选择目标状态" style="width: 100%">
          <ElOption
            v-for="s in PROCESS_STATUS_OPTIONS"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </ElSelect>
      </ElFormItem>
    </ElForm>
    <div class="status-tip">进入开标结果态（已中标/已废标/已流标）请前往详情「开标结果」登记</div>
    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="statusLoading" @click="handleAdjustStatus">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { updateBidding, type Bidding } from '@/api/bidding'
  import { statusTagMap, PROCESS_STATUS_OPTIONS, type BiddingStatus } from '../constants'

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

  // 弹窗打开时，将目标状态初始化为项目当前状态
  watch(
    () => props.open,
    (val) => {
      if (val) targetStatus.value = props.bidding?.status as BiddingStatus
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
