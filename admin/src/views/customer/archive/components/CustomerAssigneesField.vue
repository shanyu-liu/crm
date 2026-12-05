<!-- 客户「协同归属」录入：每行选「人员 / 部门」再选具体对象，可增删多行。
     同一对象不可重复添加，主客户经理不在人员候选里（由父组件传 excludeUserId） -->
<template>
  <div class="assignees-field">
    <div v-for="(item, i) in modelValue" :key="i" class="assignees-field__row">
      <ElSelect
        :model-value="item.type"
        class="assignees-field__type"
        :disabled="item.isExpectedOwner"
        @update:model-value="onTypeChange(i, $event)"
      >
        <ElOption label="人员" value="user" />
        <ElOption label="部门" value="dept" />
      </ElSelect>
      <ElSelect
        v-if="item.type === 'user'"
        :model-value="item.id || undefined"
        class="assignees-field__target"
        placeholder="请选择人员"
        filterable
        :disabled="item.isExpectedOwner"
        @update:model-value="onTargetChange(i, $event)"
      >
        <ElOption
          v-for="u in userOptions"
          :key="u.id"
          :label="u.name"
          :value="u.id"
          :disabled="isTaken('user', u.id, i) || 'inactive' in u"
        />
      </ElSelect>
      <ElTreeSelect
        v-else
        :model-value="item.id || undefined"
        class="assignees-field__target"
        :data="deptTree"
        :props="{ label: 'name', children: 'children', disabled: deptDisabled(i) }"
        node-key="id"
        placeholder="请选择部门（含下级部门）"
        filterable
        check-strictly
        :disabled="item.isExpectedOwner"
        :render-after-expand="false"
        @update:model-value="onTargetChange(i, $event)"
      />
      <ElTag v-if="item.isExpectedOwner" type="warning" size="small">本应归属人</ElTag>
      <ElButton v-if="!item.isExpectedOwner" link type="danger" @click="remove(i)">删除</ElButton>
    </div>
    <ElButton link type="primary" :icon="Plus" @click="add">添加人员或部门</ElButton>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch, onMounted } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import {
    getManagerOptions,
    getCustomerDeptTree,
    type CustomerAssignee,
    type ManagerOption
  } from '@/api/customer'
  import { fetchAllPages } from '@/utils/http/pagination'
  import type { TreeOption } from '@/components/DynamicForm/DynamicFieldControl.vue'
  import type { TreeNodeData } from 'element-plus/es/components/tree/src/tree.type'

  defineOptions({ name: 'CustomerAssigneesField' })

  const props = defineProps<{
    modelValue: CustomerAssignee[]
    /** 主客户经理，不可再作为协同人员 */
    excludeUserId?: number | null
  }>()
  const emit = defineEmits<{ (e: 'update:modelValue', v: CustomerAssignee[]): void }>()

  // 全部人员（协同人员可跨部门，不按所属部门过滤）与部门树
  const users = ref<ManagerOption[]>([])
  const deptTree = ref<TreeOption[]>([])
  onMounted(async () => {
    try {
      const [list, deptRes] = await Promise.all([
        fetchAllPages((p) => getManagerOptions(undefined, p)),
        getCustomerDeptTree()
      ])
      users.value = list
      deptTree.value = deptRes.data || []
    } catch {
      ElMessage.warning('协同归属候选加载失败')
    }
  })

  // 已在名单里的人员（含后来停用的）：保留在候选里才能正常回显姓名
  const selectedUserIds = computed(
    () => new Set(props.modelValue.filter((a) => a.type === 'user').map((a) => a.id))
  )
  // 人员候选：去掉主客户经理；停用人员只保留已选中的（不能新加，见服务端 assertAssigneesExist）
  const userOptions = computed(() =>
    users.value
      .filter((u) => u.id !== props.excludeUserId)
      .filter((u) => u.status !== 0 || selectedUserIds.value.has(u.id))
      .map((u) => (u.status === 0 ? { ...u, name: `${u.name}（已停用）`, inactive: true } : u))
  )

  // 主客户经理换成某个协同人员时把他移出（不能既是主客户经理又是协同人员）
  watch(
    () => props.excludeUserId,
    (uid) => {
      const isOwner = (a: CustomerAssignee) => a.type === 'user' && a.id === uid
      if (uid != null && props.modelValue.some(isOwner)) {
        emit(
          'update:modelValue',
          props.modelValue.filter((a) => !isOwner(a))
        )
      }
    }
  )

  /** 该对象是否已被其他行选中 */
  function isTaken(type: CustomerAssignee['type'], id: number, selfIndex: number) {
    return props.modelValue.some((a, i) => i !== selfIndex && a.type === type && a.id === id)
  }

  /** 部门树节点禁用判定：已被其他行选中的部门 */
  function deptDisabled(selfIndex: number) {
    return (data: TreeNodeData) => isTaken('dept', Number(data.id), selfIndex)
  }

  /** 替换第 i 行并回传新数组 */
  function patch(i: number, item: CustomerAssignee) {
    emit(
      'update:modelValue',
      props.modelValue.map((a, idx) => (idx === i ? item : a))
    )
  }

  /** 切换类型：清空已选对象 */
  function onTypeChange(i: number, type: CustomerAssignee['type']) {
    patch(i, { type, id: 0 })
  }

  function onTargetChange(i: number, id: number | undefined) {
    patch(i, { ...props.modelValue[i], id: id ?? 0 })
  }

  function add() {
    emit('update:modelValue', [...props.modelValue, { type: 'user', id: 0 }])
  }

  function remove(i: number) {
    emit(
      'update:modelValue',
      props.modelValue.filter((_, idx) => idx !== i)
    )
  }
</script>

<style lang="scss" scoped>
  .assignees-field {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-start;
    width: 100%;

    &__row {
      display: flex;
      gap: 8px;
      align-items: center;
      width: 100%;
    }

    // 类型下拉只有两个短选项，固定窄宽；对象选择占满剩余
    &__type {
      flex-shrink: 0;
      width: 96px;
    }

    &__target {
      flex: 1;
      min-width: 0;
    }
  }
</style>
