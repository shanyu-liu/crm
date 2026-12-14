<!-- 商机分配负责人抽屉：单条/批量共用，提交成功后通知父级清空勾选并刷新列表 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    :title="isBatch ? '批量分配负责人' : '分配负责人'"
    size="1600px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <ElForm label-width="90px">
      <ElFormItem :label="isBatch ? '已选商机' : '商机名称'">
        <span class="assign-oppo-name">{{
          isBatch ? `共 ${selectedRows.length} 条商机` : target?.name
        }}</span>
      </ElFormItem>
      <!-- 单条调整已分配商机：只读显示原负责人 -->
      <ElFormItem v-if="!isBatch && target?.ownerId != null" label="原负责人">
        <span>{{ target?.ownerName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="负责人" required>
        <ElSelect
          fit-input-width
          v-model="ownerId"
          filterable
          placeholder="请选择负责人"
          style="width: 100%"
        >
          <ElOption
            v-for="u in candidateOptions"
            :key="u.id"
            :label="personOptionLabel(u)"
            :value="u.id"
          />
        </ElSelect>
        <!-- 批量含已分配商机：提示这些商机的负责人会被改掉 -->
        <p v-if="isBatch && assignedCount" class="assign-tip">
          {{ opportunityBatchAssignTip(assignedCount) }}
        </p>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="assigning" @click="handleAssign">确认分配</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { manualAssign, batchAssign, type Opportunity } from '@/api/opportunity'
  import { personOptionLabel } from '@/utils/importPerson'
  import {
    showOpportunityBatchAssignResult,
    confirmOpportunityBatchAssign,
    opportunityBatchAssignTip
  } from '../assignBatchResult'

  const props = defineProps<{
    /** 抽屉显示状态 */
    modelValue: boolean
    /** 是否批量分配 */
    isBatch: boolean
    /** 单条分配的目标商机（批量时为 null） */
    target: Opportunity | null
    /** 批量分配的已选商机 */
    selectedRows: Opportunity[]
    /** 负责人下拉选项（仅启用人员；code 为工号，用于同名区分） */
    userOptions: { id: number; name: string; code?: string }[]
    /** 打开时预填的负责人 id（单条调整已分配商机时不预填，由父级传 undefined） */
    defaultOwnerId?: number
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    /** 分配已提交，父级据此清空勾选并刷新列表 */
    success: []
  }>()

  const ownerId = ref<number | undefined>(undefined)
  const assigning = ref(false)
  // 批量勾选中已分配（已有负责人）的条数，用于提示并二次确认会改掉其负责人
  const assignedCount = computed(
    () => props.selectedRows.filter((r) => r.assignStatus === 2).length
  )

  // 负责人候选：单条调整已分配商机时排除当前负责人；批量不排除
  const candidateOptions = computed(() => {
    const currentOwnerId = !props.isBatch ? props.target?.ownerId : undefined
    if (currentOwnerId == null) return props.userOptions
    return props.userOptions.filter((u) => u.id !== currentOwnerId)
  })

  // 每次打开时同步父级给的预填负责人
  watch(
    () => props.modelValue,
    (open) => {
      if (open) ownerId.value = props.defaultOwnerId
    }
  )

  /** 确认分配（单条/批量共用） */
  async function handleAssign() {
    // 二次确认或提交进行中，不重复触发
    if (assigning.value) return
    const selectedOwnerId = ownerId.value
    if (!selectedOwnerId) {
      ElMessage.warning('请选择负责人')
      return
    }
    const ownerName = props.userOptions.find((u) => u.id === selectedOwnerId)?.name || ''
    assigning.value = true
    try {
      // 批量含已分配商机：确认会改掉其负责人（取消即中止），口径同线索批量分配
      if (props.isBatch && assignedCount.value) {
        await confirmOpportunityBatchAssign(
          props.selectedRows.length,
          assignedCount.value,
          ownerName || '-'
        )
      }
      if (props.isBatch) {
        const ids = props.selectedRows.map((r) => r.id)
        // 逐条执行：部分失败时展示失败明细，成功的已生效不回滚
        const { data } = await batchAssign(ids, selectedOwnerId, ownerName)
        showOpportunityBatchAssignResult(data)
      } else {
        if (!props.target) return
        await manualAssign(props.target.id, selectedOwnerId, ownerName)
        ElMessage.success('分配成功')
      }
      emit('update:modelValue', false)
      emit('success')
    } catch (error: any) {
      // 二次确认点取消/关闭时静默中止，不当作失败，保留所选内容
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '分配失败')
    } finally {
      assigning.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .assign-oppo-name {
    color: var(--el-text-color-primary);
    font-weight: 500;
  }

  // 批量含已分配商机的说明文字，与线索分配窗口一致
  .assign-tip {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
</style>
