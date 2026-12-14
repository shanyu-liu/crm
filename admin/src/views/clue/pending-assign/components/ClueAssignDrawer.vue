<!-- 线索分配负责人抽屉：单条/批量共用，提交成功后通知父级刷新列表 -->
<template>
  <ElDrawer
    :model-value="modelValue"
    :title="isBatch ? '批量分配负责人' : '分配负责人'"
    size="1600px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
  >
    <ElForm label-width="90px">
      <ElFormItem :label="isBatch ? '已选线索' : '所属客户'">
        <span class="assign-clue-name">{{
          isBatch ? `共 ${selectedIds.length} 条线索` : targetName
        }}</span>
      </ElFormItem>
      <!-- 调整负责人：展示原负责人，下拉中原负责人不可选 -->
      <ElFormItem v-if="!isBatch && currentOwnerId != null" label="原负责人">
        <span class="assign-clue-name">{{ currentOwnerName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="负责人" required>
        <ElSelect
          v-model="ownerId"
          fit-input-width
          filterable
          placeholder="请选择负责人"
          style="width: 100%"
        >
          <ElOption
            v-for="u in userOptions"
            :key="u.id"
            :label="u.id === currentOwnerId ? `${u.name}（原负责人）` : u.name"
            :value="u.id"
            :disabled="!isBatch && u.id === currentOwnerId"
          />
        </ElSelect>
        <!-- 命中地域规则时提示：已按规则预填，仍可改成其他人 -->
        <p v-if="!isBatch && recommendedByRule" class="assign-tip">已按地域规则推荐，可修改</p>
        <!-- 批量含已分配线索：提示这些线索的负责人会被改掉 -->
        <p v-if="isBatch && assignedCount" class="assign-tip">{{ batchTip }}</p>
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
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { assignClue, batchAssignClue } from '@/api/clue'
  import { showClueBatchResult } from '../../list/clueBatchResult'

  const props = defineProps<{
    /** 抽屉显示状态 */
    modelValue: boolean
    /** 是否批量分配 */
    isBatch: boolean
    /** 单条分配的目标线索 id（批量时为 null） */
    targetId: number | null
    /** 单条分配时展示的客户单位 */
    targetName?: string
    /** 批量分配的线索 id 列表 */
    selectedIds: number[]
    /** 负责人下拉选项 */
    userOptions: { id: number; name: string }[]
    /** 是否由地域规则推荐（决定是否展示提示文案） */
    recommendedByRule: boolean
    /** 打开时预填的负责人 id */
    defaultOwnerId?: number
    /** 单条调整负责人时的原负责人 id（待分配为空）：原负责人不可再选 */
    currentOwnerId?: number | null
    /** 原负责人姓名 */
    currentOwnerName?: string
    /** 批量分配中已分配（已有负责人）的条数，用于提示会改掉其负责人 */
    assignedCount?: number
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    /** 分配成功，父级据此清空勾选并刷新列表 */
    success: []
  }>()

  const ownerId = ref<number | undefined>(undefined)
  const assigning = ref(false)
  // 批量含已分配线索时的提示文案
  const batchTip = computed(
    () =>
      `已选线索中有 ${props.assignedCount} 条已分配，确认后其负责人将改为所选人员；负责人与所选人员相同的线索不做改动`
  )

  // 每次打开时同步父级算好的预填负责人（已分配回填 / 地域规则推荐 / 批量置空）
  watch(
    () => props.modelValue,
    (open) => {
      // 预填值恰为原负责人时不预填（原负责人不可选）
      if (open) {
        ownerId.value =
          !props.isBatch && props.defaultOwnerId === props.currentOwnerId
            ? undefined
            : props.defaultOwnerId
      }
    }
  )

  /** 确认分配（单条/批量共用） */
  async function handleAssign() {
    if (!ownerId.value) {
      ElMessage.warning('请选择负责人')
      return
    }
    if (!props.isBatch && ownerId.value === props.currentOwnerId) {
      ElMessage.warning('新负责人不能与原负责人相同')
      return
    }
    const owner = props.userOptions.find((u) => u.id === ownerId.value)
    try {
      // 批量含已分配线索：确认会改掉其负责人（取消即中止）
      if (props.isBatch && props.assignedCount) {
        await ElMessageBox.confirm(
          `已选 ${props.selectedIds.length} 条线索中有 ${props.assignedCount} 条已分配，确认后其负责人将改为「${owner?.name || '-'}」，负责人已是「${owner?.name || '-'}」的线索不做改动。是否继续？`,
          '批量分配确认',
          { type: 'warning', confirmButtonText: '确认分配', cancelButtonText: '取消' }
        )
      }
      assigning.value = true
      if (props.isBatch) {
        const { data } = await batchAssignClue(props.selectedIds, ownerId.value, owner?.name || '')
        // 逐条执行：部分失败时展示失败明细，成功的已生效不回滚
        showClueBatchResult(data, '分配')
      } else {
        if (props.targetId == null) return
        await assignClue(props.targetId, ownerId.value, owner?.name || '')
        ElMessage.success('分配成功')
      }
      emit('update:modelValue', false)
      emit('success')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '分配失败')
    } finally {
      assigning.value = false
    }
  }
</script>

<style lang="scss" scoped>
  .assign-clue-name {
    color: var(--el-text-color-primary);
    font-weight: 500;
  }

  // 地域规则推荐提示
  .assign-tip {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
</style>
