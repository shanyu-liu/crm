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
      <ElFormItem label="负责人" required>
        <ElSelect
          v-model="ownerId"
          fit-input-width
          filterable
          placeholder="请选择负责人"
          style="width: 100%"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
        </ElSelect>
        <!-- 命中地域规则时提示：已按规则预填，仍可改成其他人 -->
        <p v-if="!isBatch && recommendedByRule" class="assign-tip">已按地域规则推荐，可修改</p>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="assigning" @click="handleAssign">确认分配</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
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
  }>()

  const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    /** 分配成功，父级据此清空勾选并刷新列表 */
    success: []
  }>()

  const ownerId = ref<number | undefined>(undefined)
  const assigning = ref(false)

  // 每次打开时同步父级算好的预填负责人（已分配回填 / 地域规则推荐 / 批量置空）
  watch(
    () => props.modelValue,
    (open) => {
      if (open) ownerId.value = props.defaultOwnerId
    }
  )

  /** 确认分配（单条/批量共用） */
  async function handleAssign() {
    if (!ownerId.value) {
      ElMessage.warning('请选择负责人')
      return
    }
    const owner = props.userOptions.find((u) => u.id === ownerId.value)
    try {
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
      ElMessage.error(error.message || '分配失败')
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
