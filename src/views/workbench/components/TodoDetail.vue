<!-- 工作台右侧详情操作面板：未选中时空态，选中后展开完整详情与操作（渐进式呈现） -->
<template>
  <div class="todo-detail">
    <template v-if="todo">
      <header class="detail-head" :class="{ overdue: todo.overdue }">
        <div class="detail-tags">
          <ElTag :type="getTypeTagType(todo.type)" size="small" effect="light" disable-transitions>
            {{ todo.type }}
          </ElTag>
          <ElTag v-if="todo.overdue" type="danger" size="small" effect="dark" disable-transitions>
            已逾期
          </ElTag>
        </div>
        <h2>{{ todo.content }}</h2>
      </header>

      <dl class="detail-meta">
        <div class="meta-row">
          <dt
            ><ElIcon><OfficeBuilding /></ElIcon>关联项目</dt
          >
          <dd>{{ todo.project }}</dd>
        </div>
        <div class="meta-row">
          <dt
            ><ElIcon><Clock /></ElIcon>截止时间</dt
          >
          <dd :class="{ danger: todo.overdue }">{{ todo.deadline }}</dd>
        </div>
        <div class="meta-row">
          <dt
            ><ElIcon><User /></ElIcon>派发人</dt
          >
          <dd>{{ todo.assigner }}</dd>
        </div>
        <div v-if="todo.assigneeName" class="meta-row">
          <dt
            ><ElIcon><Avatar /></ElIcon>处理人</dt
          >
          <dd>{{ todo.assigneeName }}</dd>
        </div>
      </dl>

      <!-- 操作区：单一主操作。拜访待办→查看拜访（开抽屉内写反馈）；其余→查看详情跳转 -->
      <footer class="detail-actions">
        <ElButton v-if="isVisitTodo" type="primary" @click="emit('feedback', todo)">
          查看拜访<ElIcon class="go-icon"><ArrowRight /></ElIcon>
        </ElButton>
        <ElButton v-else type="primary" @click="emit('go', todo.path)">
          查看详情<ElIcon class="go-icon"><ArrowRight /></ElIcon>
        </ElButton>
      </footer>
    </template>

    <ElEmpty v-else description="选择一条待办查看详情" :image-size="90" />
  </div>
</template>

<script setup lang="ts">
  // 详情面板：受控展示单条待办，操作以事件上抛给父级处理
  import { computed } from 'vue'
  import { ArrowRight, Avatar, Clock, OfficeBuilding, User } from '@element-plus/icons-vue'
  import { getTypeTagType, type WorkbenchTodo } from '../workbench'

  const props = defineProps<{
    /** 当前选中的待办，null 表示未选中 */
    todo: WorkbenchTodo | null
  }>()

  const emit = defineEmits<{
    go: [path: string]
    feedback: [todo: WorkbenchTodo]
  }>()

  // 拜访待办的主操作为「查看拜访」（打开拜访详情抽屉，在抽屉内填写反馈）
  const isVisitTodo = computed(() => props.todo?.sourceType === 'visit')
</script>

<style lang="scss" scoped>
  .todo-detail {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;

    // 空态垂直居中
    :deep(.el-empty) {
      margin: auto;
    }

    .detail-head {
      padding-bottom: 16px;
      border-bottom: 1px solid var(--el-border-color-lighter);

      .detail-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
      }

      h2 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        line-height: 1.5;
        color: var(--el-text-color-primary);
      }

      // 逾期时标题左侧内嵌描边强调，沿用项目手法
      &.overdue {
        padding-left: 12px;
        margin-left: -12px;
        box-shadow: inset 3px 0 0 0 var(--el-color-danger);
      }
    }

    .detail-meta {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 18px 0;
      margin: 0;

      .meta-row {
        display: flex;
        gap: 12px;
        align-items: flex-start;
      }

      dt {
        display: inline-flex;
        gap: 5px;
        align-items: center;
        flex-shrink: 0;
        width: 96px;
        font-size: 13px;
        color: var(--el-text-color-secondary);

        .el-icon {
          font-size: 14px;
        }
      }

      dd {
        flex: 1;
        min-width: 0;
        margin: 0;
        font-size: 13px;
        color: var(--el-text-color-primary);
        word-break: break-all;

        &.danger {
          font-weight: 600;
          color: var(--el-color-danger);
        }
      }
    }

    // 操作区紧跟字段，不再撑到面板底部（避免大段留白）
    .detail-actions {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-top: 4px;

      .el-button {
        margin: 0;
      }

      .go-icon {
        margin-left: 4px;
      }
    }
  }
</style>
