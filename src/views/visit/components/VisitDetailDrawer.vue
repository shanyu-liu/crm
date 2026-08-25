<!-- 客户拜访详情抽屉：拜访信息（可切换编辑态就地修改）+ TO DO 清单 + 审批流程，与全系统详情抽屉统一为 960px 竖排 section -->
<template>
  <ElDrawer
    :model-value="open"
    title="拜访详情"
    size="960px"
    @update:model-value="handleClose"
    @closed="editMode = false"
  >
    <div v-if="current" class="detail-wrap">
      <!-- 拜访信息：顶部信息块，只读/编辑态切换 -->
      <DetailSection title="拜访信息">
        <!-- 只读态显示编辑，编辑态显示保存/取消 -->
        <template #actions>
          <template v-if="!editMode">
            <AuditLogButton entity-type="visit" :entity-id="current?.id ?? null" />
            <ElButton link type="primary" @click="editMode = true">编辑</ElButton>
          </template>
          <template v-else>
            <ElButton link @click="editMode = false">取消</ElButton>
            <ElButton link type="primary" :loading="editRef?.submitting" @click="handleConfirm"
              >保存</ElButton
            >
          </template>
        </template>

        <!-- 编辑态：复用统一编辑表单 -->
        <VisitInfoEdit v-if="editMode" ref="editRef" :record="current" @success="handleSaved" />

        <!-- 只读态：配置驱动，字段与顺序由「拜访记录/拜访基本信息」编排决定 -->
        <DynamicDetail
          v-else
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
          <!-- 尾部固定：系统字段(拜访编号/时间/附件)，不参与编排 -->
          <template #append>
            <ElDescriptionsItem label="拜访编号">{{ current?.code }}</ElDescriptionsItem>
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
      </DetailSection>
      <!-- TO DO 清单：仅只读态展示，支持行内新增/编辑/废弃 -->
      <DetailSection v-if="!editMode" title="TO DO清单">
        <!-- 头部新增待办 -->
        <template #actions>
          <ElButton link type="primary" :icon="Plus" @click="openTodoEdit()">新增待办</ElButton>
        </template>
        <!-- 待办清单：列表列走配置驱动，序号走引擎index,状态/反馈结果虚拟列走插槽,操作走#actions；原表无斑马纹 -->
        <DynamicTable
          menu="customer"
          sub-page="visit_record"
          sub-module="todo_column"
          :data="(current.todoList || []) as unknown as Record<string, unknown>[]"
          size="small"
          :stripe="false"
          :action-width="180"
          empty-text="暂无待办任务"
        >
          <template #col:status="{ row }">
            <ElTag :type="todoStatusTag(row.status).type" size="small" disable-transitions>
              {{ todoStatusTag(row.status).label }}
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
            <!-- 待反馈：可填写反馈/编辑/废弃；已反馈或已废弃无操作 -->
            <template v-if="row.status === 'pending' && row.id">
              <ElButton link type="primary" @click="openFeedback(row as VisitTodo)">填写反馈</ElButton>
              <ElButton link type="primary" @click="openTodoEdit(row as VisitTodo)">编辑</ElButton>
              <ElButton
                link
                type="danger"
                :loading="discardingId === row.id"
                :disabled="discardingId !== null"
                @click="handleDiscard(row as VisitTodo)"
              >
                废弃
              </ElButton>
            </template>
            <span v-else>-</span>
          </template>
        </DynamicTable>
      </DetailSection>

      <!-- 审批流程：独立展示本次拜访的审批流，为后续接入审批流系统预留；仅只读态展示 -->
      <DetailSection v-if="!editMode" :title="`审批流程 (${approvalCount})`">
        <ApprovalFlow
          entity-type="visit"
          :entity-id="current.id ?? null"
          @count-change="approvalCount = $event"
        />
      </DetailSection>
    </div>

    <!-- 待办反馈填写弹窗 -->
    <TodoFeedbackDialog
      v-model:open="feedbackVisible"
      :visit-id="current?.id ?? null"
      :todo-id="feedbackTodoId"
      :todo-content="feedbackTodoContent"
      @success="handleFeedbackSuccess"
    />

    <!-- 待办新增/编辑弹窗 -->
    <TodoEditDialog
      v-model:open="todoEditVisible"
      :visit-id="current?.id ?? null"
      :todo="todoEditTarget"
      @success="handleTodoSaved"
    />
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { discardVisitTodo, type Visit, type VisitTodo } from '@/api/visit'
  import { gradeTagMap } from '@/api/customer'
  import VisitInfoEdit from './VisitInfoEdit.vue'
  import TodoFeedbackDialog from './TodoFeedbackDialog.vue'
  import TodoEditDialog from './TodoEditDialog.vue'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'

  defineOptions({ name: 'VisitDetailDrawer' })

  const props = defineProps<{ open: boolean; record?: Visit | null }>()
  const emit = defineEmits<{
    (e: 'update:open', value: boolean): void
    (e: 'success'): void
  }>()

  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof VisitInfoEdit>>()
  // 本地记录副本：保存后就地刷新只读展示，不依赖父级重新传入
  const current = ref<Visit | null>(null)
  // 审批流条数（ApprovalFlow 上报），用于「审批流程」区块标题括号数字
  const approvalCount = ref(0)

  // 待办反馈弹窗状态
  const feedbackVisible = ref(false)
  const feedbackTodoId = ref<number | null>(null)
  const feedbackTodoContent = ref('')

  // 待办新增/编辑弹窗状态
  const todoEditVisible = ref(false)
  const todoEditTarget = ref<VisitTodo | null>(null)
  // 正在废弃的待办 ID：请求期间禁用废弃按钮，避免重复提交
  const discardingId = ref<number | null>(null)

  /** 待办状态标签映射：待反馈/已反馈/已废弃 */
  function todoStatusTag(status?: string): { type: 'success' | 'warning' | 'info'; label: string } {
    if (status === 'done') return { type: 'success', label: '已反馈' }
    if (status === 'discarded') return { type: 'info', label: '已废弃' }
    return { type: 'warning', label: '待反馈' }
  }

  /** 打开某条待办的反馈填写弹窗 */
  function openFeedback(todo: VisitTodo) {
    feedbackTodoId.value = todo.id ?? null
    feedbackTodoContent.value = todo.content
    feedbackVisible.value = true
  }

  /** 打开待办新增/编辑弹窗（传入 todo 为编辑，缺省为新增） */
  function openTodoEdit(todo?: VisitTodo) {
    todoEditTarget.value = todo ?? null
    todoEditVisible.value = true
  }

  /** 反馈提交成功：就地更新本地待办展示，并通知父级刷新列表 */
  function handleFeedbackSuccess(saved: VisitTodo) {
    const todo = current.value?.todoList?.find((t) => t.id === saved.id)
    if (todo) Object.assign(todo, saved)
    emit('success')
  }

  /** 待办新增/编辑成功：新增追加、编辑就地更新，并通知父级刷新列表 */
  function handleTodoSaved(saved: VisitTodo) {
    if (!current.value) return
    const list = current.value.todoList || (current.value.todoList = [])
    const existing = list.find((t) => t.id === saved.id)
    if (existing) Object.assign(existing, saved)
    else list.push(saved)
    emit('success')
  }

  /** 废弃待办：二次确认后调用接口，成功后就地标记为已废弃 */
  async function handleDiscard(todo: VisitTodo) {
    if (current.value?.id == null || todo.id == null) return
    try {
      await ElMessageBox.confirm(`确定废弃待办任务「${todo.content}」吗？`, '废弃待办', {
        type: 'warning',
        confirmButtonText: '确定废弃',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    try {
      discardingId.value = todo.id
      const { data } = await discardVisitTodo({ visitId: current.value.id, todoId: todo.id })
      const target = current.value.todoList?.find((t) => t.id === todo.id)
      if (target) Object.assign(target, data)
      ElMessage.success('待办已废弃')
      emit('success')
    } catch (error: any) {
      if (error?.message) ElMessage.error(error.message)
    } finally {
      discardingId.value = null
    }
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
  .detail-wrap {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .attach-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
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
</style>
