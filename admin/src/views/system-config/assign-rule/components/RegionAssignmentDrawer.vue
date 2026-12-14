<!-- 新增和编辑地域组：本地校验通过后调用父组件的 save 立即保存，成功才关闭，失败在抽屉内提示。 -->
<template>
  <ElDrawer
    v-model="visible"
    append-to-body
    :title="assignment ? '编辑地域组' : '新增地域组'"
    size="1600px"
    :close-on-click-modal="false"
    :close-on-press-escape="!submitting"
    :before-close="handleBeforeClose"
    @open="loadDraft"
  >
    <ElForm label-position="top" @submit.prevent="confirm">
      <ElFormItem label="地域" required>
        <ElCascader
          v-model="draft.regionPaths"
          :options="regionOptions"
          :props="{ multiple: true, checkStrictly: true, expandTrigger: 'hover' }"
          filterable
          clearable
          placeholder="选择省 / 市，可多选"
          class="drawer-field"
        />
      </ElFormItem>
      <ElFormItem label="对应人员" required>
        <ElSelect
          v-model="draft.userIds"
          multiple
          filterable
          placeholder="选择负责该地域的人员"
          class="drawer-field"
        >
          <ElOption
            v-for="user in selectableUsers"
            :key="user.id"
            :label="userLabels.get(user.id)"
            :value="user.id"
            :disabled="!activeIds.has(user.id)"
          />
        </ElSelect>
      </ElFormItem>
      <div v-if="draft.userIds.length" class="rotation">
        <h3>轮流分配顺序</h3>
        <ol>
          <li v-for="(id, index) in draft.userIds" :key="id">
            <span>{{ userLabels.get(id) || formatPersonRecordRef(id) }}</span>
            <div class="op-actions">
              <ElButton v-if="!activeIds.has(id)" link type="danger" @click="removeUser(id)">
                移除
              </ElButton>
              <ElButton link :disabled="index === 0" @click="moveUser(index, -1)">上移</ElButton>
              <ElButton
                link
                :disabled="index === draft.userIds.length - 1"
                @click="moveUser(index, 1)"
              >
                下移
              </ElButton>
            </div>
          </li>
        </ol>
      </div>
      <ElAlert v-if="error" :title="error" type="error" :closable="false" show-icon />
    </ElForm>
    <template #footer>
      <ElButton :disabled="submitting" @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="confirm">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import type { ClueRegionAssignment } from '@/api/clue'
  import { CHINA_REGIONS, type RegionNode } from '@/utils/constants/chinaRegion'
  import {
    buildAssignmentUserLabels,
    copyAssignment,
    retainedUserIds,
    validateAssignment,
    validateAssignmentUsers
  } from '../regionAssignmentDraft'
  import {
    formatPersonRecordRef,
    isRegionConflict,
    type RegionAssignmentUser
  } from '../regionAssignmentExcel'
  import { errorText } from '../useRegionRuleSave'

  const visible = defineModel<boolean>({ required: true })
  const props = defineProps<{
    assignment?: ClueRegionAssignment
    occupied: string[][]
    users: RegionAssignmentUser[]
    /** 已保存配置：判断哪些停用人员本来就负责这些地域，与保存校验同口径 */
    savedRows: ClueRegionAssignment[]
    /** 保存这一组：返回 false 表示用户在确认框中取消（抽屉保持打开）；失败抛错 */
    save: (assignment: ClueRegionAssignment) => Promise<boolean>
  }>()
  const draft = ref<ClueRegionAssignment>({ regionPaths: [], userIds: [] })
  const error = ref('')
  const submitting = ref(false)

  const userLabels = computed(() => {
    // 选人下拉每人都附工号，可按姓名或工号搜索
    const labels = buildAssignmentUserLabels(props.users, true)
    for (const user of props.users) {
      if (user.status !== 1) labels.set(user.id, `${labels.get(user.id)}（已停用）`)
    }
    return labels
  })
  const activeIds = computed(
    () => new Set(props.users.filter((user) => user.status === 1).map((user) => user.id))
  )
  // 停用人员不进下拉；本组已选的停用人员仍需作为选项，标签才能显示姓名（置灰不可重选，移除后即消失）
  const selectableUsers = computed(() =>
    props.users.filter(
      (user) => activeIds.value.has(user.id) || draft.value.userIds.includes(user.id)
    )
  )

  function availableRegions(nodes: RegionNode[], parent: string[] = []): RegionNode[] {
    return nodes.map((node) => {
      const path = [...parent, node.value]
      return {
        ...node,
        disabled: isRegionConflict(path, props.occupied),
        children: node.children && availableRegions(node.children, path)
      }
    })
  }

  const regionOptions = computed(() =>
    props.occupied.length ? availableRegions(CHINA_REGIONS) : CHINA_REGIONS
  )

  function loadDraft() {
    draft.value = props.assignment
      ? copyAssignment(props.assignment)
      : { regionPaths: [], userIds: [] }
    error.value = ''
  }

  function moveUser(index: number, direction: 1 | -1) {
    const ids = [...draft.value.userIds]
    const target = index + direction
    if (target < 0 || target >= ids.length) return
    const [id] = ids.splice(index, 1)
    ids.splice(target, 0, id)
    draft.value.userIds = ids
  }

  function removeUser(id: number) {
    draft.value.userIds = draft.value.userIds.filter((userId) => userId !== id)
    error.value = ''
  }

  // 保存进行中不允许关闭抽屉（遮罩、ESC、右上角关闭都会经过这里）
  function handleBeforeClose(done: () => void) {
    if (!submitting.value) done()
  }

  // 本地校验通过后立即保存；成功才关闭，失败把原因显示在抽屉内
  async function confirm() {
    if (submitting.value) return
    error.value =
      validateAssignment(draft.value, props.occupied) ||
      validateAssignmentUsers(
        draft.value.userIds,
        props.users,
        retainedUserIds(draft.value, props.savedRows)
      ) ||
      ''
    if (error.value) return
    submitting.value = true
    try {
      if (await props.save(copyAssignment(draft.value))) visible.value = false
    } catch (e: unknown) {
      error.value = errorText(e, '保存失败')
    } finally {
      submitting.value = false
    }
  }
</script>

<style scoped lang="scss">
  .drawer-field {
    width: 100%;
  }

  .rotation {
    margin-bottom: 16px;

    h3 {
      margin: 0 0 8px;
      font-size: 14px;
      font-weight: 500;
    }

    ol {
      padding-left: 24px;
      margin: 0;
    }

    li {
      padding: 6px 0;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    .op-actions {
      display: inline-flex;
      margin-left: 12px;
    }
  }
</style>
