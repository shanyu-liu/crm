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
      </dl>

      <!-- 操作区：主操作突出，次要操作靠后 -->
      <footer class="detail-actions">
        <!-- 拜访待办：主操作为填写反馈，反馈即完成 -->
        <ElButton v-if="isVisitTodo" type="primary" @click="emit('feedback', todo)">
          填写反馈<ElIcon class="go-icon"><EditPen /></ElIcon>
        </ElButton>
        <ElButton v-else type="primary" @click="emit('go', todo.path)">
          立即处理<ElIcon class="go-icon"><ArrowRight /></ElIcon>
        </ElButton>
        <div class="secondary-actions">
          <ElButton v-if="isVisitTodo" link type="primary" @click="emit('go', todo.path)">
            查看拜访
          </ElButton>
          <ElButton v-else link type="success" @click="emit('complete', todo.id)">标记完成</ElButton>
          <ElButton link type="info" @click="emit('ignore', todo.id)">忽略</ElButton>
        </div>
      </footer>
    </template>

    <ElEmpty v-else description="选择一条待办查看详情" :image-size="90" />
  </div>
</template>

<script setup lang="ts">
  // 详情面板：受控展示单条待办，操作以事件上抛给父级处理
  import { computed } from 'vue'
  import { ArrowRight, Clock, EditPen, OfficeBuilding, User } from '@element-plus/icons-vue'
  import { getTypeTagType, type WorkbenchTodo } from '../workbench'

  const props = defineProps<{
    /** 当前选中的待办，null 表示未选中 */
    todo: WorkbenchTodo | null
  }>()

  const emit = defineEmits<{
    go: [path: string]
    complete: [id: number]
    ignore: [id: number]
    feedback: [todo: WorkbenchTodo]
  }>()

  // 拜访待办支持就地填写反馈（反馈即完成）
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

    .detail-actions {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: auto;
      padding-top: 16px;

      .el-button {
        margin: 0;
      }

      .go-icon {
        margin-left: 4px;
      }

      .secondary-actions {
        display: flex;
        gap: 16px;
        align-items: center;
      }
    }
  }
</style>
