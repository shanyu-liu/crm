<!-- 地域组表格：搜索、固定表头内滚动、分页；编辑和删除回传行对象，不依赖页内行号。 -->
<template>
  <section class="assignment-table" :aria-label="title">
    <div class="rule-toolbar">
      <div class="rule-heading">
        <h3>{{ title }}</h3>
        <span>{{ rows.length }} 组</span>
      </div>
      <ElInput
        v-model="keyword"
        class="rule-search"
        :prefix-icon="Search"
        clearable
        placeholder="搜索地域 / 人员"
        aria-label="搜索地域或人员"
      />
      <div class="toolbar-actions">
        <slot name="toolbar" />
      </div>
    </div>
    <div class="table-area">
      <ElTable :data="pageRows" stripe height="100%">
        <ElTableColumn label="地域" min-width="220">
          <template #default="{ row }">
            {{ regionText(row as ClueRegionAssignment) }}
          </template>
        </ElTableColumn>
        <ElTableColumn label="分配人员（按顺序）" min-width="280">
          <template #default="{ row }">
            <ol class="people">
              <li
                v-for="(id, index) in (row as ClueRegionAssignment).userIds"
                :key="`${index}-${id}`"
              >
                <span class="seq">{{ seqOf(index) }}</span>
                <span>{{ nameOf(id) }}</span>
                <ElTag v-if="statusOf(id)" size="small" type="info" disable-transitions>
                  {{ statusOf(id) }}
                </ElTag>
              </li>
            </ol>
          </template>
        </ElTableColumn>
        <ElTableColumn v-if="canUpdate || canRemove" label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <div class="op-actions">
              <ElButton
                v-if="canUpdate"
                link
                type="primary"
                :disabled="!canEdit"
                @click="emit('edit', row as ClueRegionAssignment)"
              >
                编辑
              </ElButton>
              <ElButton
                v-if="canRemove"
                link
                type="danger"
                :disabled="!canEdit"
                @click="emit('remove', row as ClueRegionAssignment)"
              >
                删除
              </ElButton>
            </div>
          </template>
        </ElTableColumn>
        <template #empty>
          <ElEmpty
            v-if="keyword.trim() && rows.length"
            :image-size="64"
            description="未找到匹配的地域组"
          >
            <ElButton @click="keyword = ''">清除搜索</ElButton>
          </ElEmpty>
          <ElEmpty v-else :image-size="64" description="暂无地域组" />
        </template>
      </ElTable>
    </div>
    <footer class="table-footer">
      <ElPagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="filtered.length"
        :page-sizes="PAGE_SIZES"
        layout="slot, sizes, prev, pager, next"
      >
        <span class="total">共 {{ filtered.length }} 组</span>
      </ElPagination>
    </footer>
  </section>
</template>
<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { Search } from '@element-plus/icons-vue'
  import type { ClueRegionAssignment } from '@/api/clue'
  import { formatRegionPath } from '@/utils/constants/chinaRegion'
  import { buildAssignmentUserLabels } from '../regionAssignmentDraft'
  import { formatPersonRecordRef, type RegionAssignmentUser } from '../regionAssignmentExcel'

  const PAGE_SIZES = [20, 50, 100]
  // ①-⑳ 显示轮流顺序，超过 20 人退回数字序号
  const CIRCLED_DIGITS = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'

  const props = defineProps<{
    /** 区块标题（取字段编排配置） */
    title: string
    /** 已保存的全部地域组 */
    rows: ClueRegionAssignment[]
    users: RegionAssignmentUser[]
    canEdit: boolean
    /** 编辑、删除按钮权限；两者都无时隐藏整列 */
    canUpdate?: boolean
    canRemove?: boolean
  }>()
  const emit = defineEmits<{
    edit: [row: ClueRegionAssignment]
    remove: [row: ClueRegionAssignment]
  }>()

  const keyword = ref('')
  const page = ref(1)
  const pageSize = ref(PAGE_SIZES[0])

  const userLabels = computed(() => buildAssignmentUserLabels(props.users))
  const userById = computed(() => new Map(props.users.map((user) => [user.id, user])))

  function regionText(row: ClueRegionAssignment) {
    return row.regionPaths.map(formatRegionPath).join('、') || '-'
  }

  function nameOf(id: number) {
    return userLabels.value.get(id) || formatPersonRecordRef(id)
  }

  /** 停用或已删除人员的状态标签；启用人员返回空串 */
  function statusOf(id: number) {
    const user = userById.value.get(id)
    if (!user) return props.users.length ? '已删除' : ''
    return user.status === 1 ? '' : '已停用'
  }

  function seqOf(index: number) {
    return CIRCLED_DIGITS[index] ?? `${index + 1}.`
  }

  // 前端过滤：地域全称或人员姓名包含关键字即命中，不区分大小写
  const filtered = computed(() => {
    const text = keyword.value.trim().toLowerCase()
    if (!text) return props.rows
    return props.rows.filter(
      (row) =>
        regionText(row).toLowerCase().includes(text) ||
        row.userIds.some((id) => nameOf(id).toLowerCase().includes(text))
    )
  })

  const pageRows = computed(() => {
    const start = (page.value - 1) * pageSize.value
    return filtered.value.slice(start, start + pageSize.value)
  })

  // 改关键字或每页条数回到第 1 页
  watch([keyword, pageSize], () => {
    page.value = 1
  })

  // 删除后当前页为空时回退到最后一页
  watch(
    () => filtered.value.length,
    (total) => {
      const last = Math.max(1, Math.ceil(total / pageSize.value))
      if (page.value > last) page.value = last
    }
  )
</script>

<style scoped lang="scss">
  .assignment-table {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  .rule-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    margin-bottom: 12px;
  }

  .rule-heading {
    display: flex;
    gap: 8px;
    align-items: baseline;

    h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    span {
      font-size: 13px;
      color: var(--el-text-color-secondary);
    }
  }

  .rule-search {
    width: 240px;
  }

  .toolbar-actions {
    margin-left: auto;
  }

  // 表格区占满剩余高度，表头固定、数据在表格内滚动
  .table-area {
    flex: 1;
    min-height: 240px;
  }

  .people {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 0;
    margin: 0;
    list-style: none;

    li {
      display: inline-flex;
      gap: 4px;
      align-items: center;
    }
  }

  .seq {
    color: var(--el-color-primary);
  }

  .table-footer {
    display: flex;
    flex-shrink: 0;
    justify-content: flex-end;
    padding-top: 12px;
  }

  .total {
    margin-right: 12px;
    font-weight: normal;
    color: var(--el-text-color-regular);
  }
</style>
