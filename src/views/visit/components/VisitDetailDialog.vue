<!-- 客户拜访详情弹窗：默认只读展示全部字段+附件+TO DO 清单，可切换编辑态就地修改 -->
<template>
  <ElDialog
    :model-value="open"
    title="拜访详情"
    width="720px"
    @update:model-value="handleClose"
    @closed="editMode = false"
  >
    <template v-if="current">
      <!-- 编辑态：复用统一编辑表单 -->
      <VisitInfoEdit v-if="editMode" ref="editRef" :record="current" @success="handleSaved" />

      <!-- 只读态：描述列表 + TO DO 清单 -->
      <template v-else>
        <!-- 只读态：配置驱动，字段与顺序由「拜访记录/拜访基本信息」编排决定 -->
        <DynamicDetail
          menu="customer"
          sub-page="visit_record"
          sub-module="visit_basic"
          :entity="current || {}"
          :column="2"
          :tag-maps="{ customerGrade: gradeTagMap }"
        >
          <!-- 派生/关联字段(顺序由编排决定，插槽仅提供渲染) -->
          <template #detail:applicantDeptId="{ entity }">{{ entity.applicantDept || '-' }}</template>
          <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
          <template #detail:parentCustomer="{ entity }">{{ entity.parentCustomer || '无' }}</template>
          <template #detail:subCustomers="{ entity }">{{ entity.subCustomers || '无' }}</template>
          <!-- 尾部固定：系统字段(拜访ID/时间/附件)，不参与编排 -->
          <template #append>
            <ElDescriptionsItem label="拜访ID">{{ current?.id }}</ElDescriptionsItem>
            <ElDescriptionsItem label="创建时间">{{ current?.createTime || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="更新时间">{{ current?.updateTime || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="附件" :span="2">
              <div v-if="current?.attachments?.length" class="attach-list">
                <ElTag
                  v-for="a in current.attachments"
                  :key="a.name"
                  size="small"
                  disable-transitions
                >
                  {{ a.name }}
                </ElTag>
              </div>
              <span v-else>无</span>
            </ElDescriptionsItem>
          </template>
        </DynamicDetail>

        <div class="todo-block">
          <div class="block-title">TO DO清单</div>
          <!-- 待办清单：列表列走配置驱动，序号走引擎index,状态/反馈结果虚拟列走插槽,操作走#actions；原表无斑马纹 -->
          <DynamicTable
            menu="customer"
            sub-page="visit_record"
            sub-module="todo_column"
            :data="(current.todoList || []) as unknown as Record<string, unknown>[]"
            size="small"
            :stripe="false"
            :action-width="90"
            empty-text="暂无待办任务"
          >
            <template #col:status="{ row }">
              <ElTag
                :type="row.status === 'done' ? 'success' : 'warning'"
                size="small"
                disable-transitions
              >
                {{ row.status === 'done' ? '已反馈' : '待反馈' }}
              </ElTag>
            </template>
            <template #col:feedback="{ row }">
              <div v-if="row.status === 'done'" class="feedback-cell">
                <p class="feedback-text">{{ row.feedback || '-' }}</p>
                <div v-if="row.feedbackAttachments?.length" class="feedback-attach">
                  <ElTag
                    v-for="a in row.feedbackAttachments"
                    :key="a.name"
                    size="small"
                    type="info"
                    disable-transitions
                  >
                    {{ a.name }}
                  </ElTag>
                </div>
                <span class="feedback-time">{{ row.feedbackTime }}</span>
              </div>
              <span v-else class="feedback-empty">未反馈</span>
            </template>
            <template #actions="{ row }">
              <ElButton
                v-if="row.status !== 'done' && row.id"
                link
                type="primary"
                @click="openFeedback(row as VisitTodo)"
              >
                填写反馈
              </ElButton>
              <span v-else>-</span>
            </template>
          </DynamicTable>
        </div>

        <!-- 审批流程：独立展示本次拜访的审批流，为后续接入审批流系统预留 -->
        <div class="approval-block">
          <div class="block-title">审批流程</div>
          <ApprovalFlow entity-type="visit" :entity-id="current.id ?? null" />
        </div>
      </template>
    </template>

    <!-- 待办反馈填写弹窗 -->
    <TodoFeedbackDialog
      v-model:open="feedbackVisible"
      :visit-id="current?.id ?? null"
      :todo-id="feedbackTodoId"
      :todo-content="feedbackTodoContent"
      @success="handleFeedbackSuccess"
    />

    <template #footer>
      <!-- 编辑态：保存/取消；只读态：编辑/关闭 -->
      <template v-if="editMode">
        <ElButton @click="editMode = false">取消</ElButton>
        <ElButton type="primary" :loading="editRef?.submitting" @click="handleConfirm"
          >保存</ElButton
        >
      </template>
      <template v-else>
        <ElButton type="primary" @click="editMode = true">编辑</ElButton>
        <ElButton @click="handleClose(false)">关闭</ElButton>
      </template>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import type { Visit, VisitTodo } from '@/api/visit'
  import { gradeTagMap } from '@/api/customer'
  import VisitInfoEdit from './VisitInfoEdit.vue'
  import TodoFeedbackDialog from './TodoFeedbackDialog.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'

  defineOptions({ name: 'VisitDetailDialog' })

  const props = defineProps<{ open: boolean; record?: Visit | null }>()
  const emit = defineEmits<{
    (e: 'update:open', value: boolean): void
    (e: 'success'): void
  }>()

  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof VisitInfoEdit>>()
  // 本地记录副本：保存后就地刷新只读展示，不依赖父级重新传入
  const current = ref<Visit | null>(null)

  // 待办反馈弹窗状态
  const feedbackVisible = ref(false)
  const feedbackTodoId = ref<number | null>(null)
  const feedbackTodoContent = ref('')

  /** 打开某条待办的反馈填写弹窗 */
  function openFeedback(todo: VisitTodo) {
    feedbackTodoId.value = todo.id ?? null
    feedbackTodoContent.value = todo.content
    feedbackVisible.value = true
  }

  /** 反馈提交成功：就地更新本地待办展示，并通知父级刷新列表 */
  function handleFeedbackSuccess(saved: VisitTodo) {
    const todo = current.value?.todoList?.find((t) => t.id === saved.id)
    if (todo) Object.assign(todo, saved)
    emit('success')
  }

  // 打开或切换记录时同步本地副本并回到只读态
  watch(
    () => [props.open, props.record] as const,
    ([openVal]) => {
      if (openVal) {
        current.value = props.record ? { ...props.record } : null
        editMode.value = false
      }
    },
    { immediate: true }
  )

  function handleClose(val: boolean) {
    emit('update:open', val)
  }

  /** 点击保存：触发子表单提交 */
  async function handleConfirm() {
    await editRef.value?.submit()
  }

  /** 编辑保存成功：更新本地展示、回到只读态、通知父级刷新列表 */
  function handleSaved(saved: Visit) {
    current.value = { ...current.value, ...saved }
    editMode.value = false
    emit('success')
  }
</script>

<style lang="scss" scoped>
  .attach-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .todo-block,
  .approval-block {
    margin-top: 20px;

    .block-title {
      margin-bottom: 12px;
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }

    .feedback-cell {
      display: flex;
      flex-direction: column;
      gap: 6px;

      .feedback-text {
        margin: 0;
        line-height: 1.5;
        word-break: break-all;
      }

      .feedback-attach {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .feedback-time {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .feedback-empty {
      color: var(--el-text-color-placeholder);
    }
  }
</style>
