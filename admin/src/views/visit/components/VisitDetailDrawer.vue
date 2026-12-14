<!-- 客户拜访详情抽屉：拜访信息（可切换编辑态就地修改）+ TO DO 清单，与全系统详情抽屉统一为 960px 竖排 section -->
<template>
  <ElDrawer
    class="crm-detail-drawer"
    :model-value="open"
    title="拜访详情"
    size="1600px"
    @update:model-value="handleClose"
    @closed="editMode = false"
  >
    <div v-if="current" class="detail-wrap">
      <!-- 拜访信息：顶部信息块，只读/编辑态切换 -->
      <DetailSection title="拜访信息">
        <!-- 只读态显示编辑/操作日志（日志入口统一排在最后），编辑态显示保存/取消 -->
        <template #actions>
          <template v-if="!editMode">
            <ElButton
              v-if="canManage && context !== 'workbench'"
              link
              type="primary"
              @click="editMode = true"
            >
              编辑
            </ElButton>
            <!-- 可见范围切换与编辑同属 customer:visit:edit -->
            <ElButton
              v-if="shouldShowVisibilityToggle(current, context) && canVisit('edit')"
              link
              type="primary"
              :loading="savingVisibility"
              @click="handleVisibilityChange"
            >
              {{ current.visibility === 'private' ? '恢复本人及上级可见' : '设为仅自己可见' }}
            </ElButton>
            <AuditLogButton
              v-if="canVisit('audit-log')"
              entity-type="visit"
              :entity-id="current?.id ?? null"
            />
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
          presentation="summary"
          v-else
          menu="customer"
          sub-page="visit_record"
          sub-module="visit_basic"
          :entity="current || {}"
          :column="3"
          :tag-maps="{ customerGrade: gradeTagMap }"
        >
          <!-- 派生/关联字段(顺序由编排决定，插槽仅提供渲染) -->
          <template #detail:applicantDeptId="{ entity }">{{
            entity.applicantDept || '-'
          }}</template>
          <template #detail:customerId="{ entity }">{{ entity.customerName || '-' }}</template>
          <template #detail:parentCustomer="{ entity }">{{
            entity.parentCustomer || '无'
          }}</template>
          <template #detail:subCustomers="{ entity }">{{ entity.subCustomers || '无' }}</template>
          <!-- 尾部固定：系统字段(拜访编号/时间/附件)，不参与编排 -->
          <template #append>
            <ElDescriptionsItem label="拜访编号">{{ current?.code }}</ElDescriptionsItem>
            <ElDescriptionsItem label="可见范围">
              {{
                current.visibility === 'private'
                  ? '仅自己可见（超级管理员可查看）'
                  : getVisitVisibilityLabel(current.visibility)
              }}
            </ElDescriptionsItem>
            <!-- 客户编号：与编排区的客户名称成对，按 customerId 反查客户档案 code 派生。
                 同 code 一样是只读派生值故走 #append——visit_basic 位置与编辑表单共用，
                 加进编排会在表单里多出不可编辑却可见的字段 -->
            <ElDescriptionsItem label="客户编号">{{
              current?.customerCode || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="创建时间">{{
              current?.createTime || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="更新时间">{{
              current?.updateTime || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="附件" :span="3">
              <AttachmentListView :model-value="current?.attachments" />
            </ElDescriptionsItem>
          </template>
        </DynamicDetail>
      </DetailSection>
      <!-- TO DO 清单：仅只读态展示，支持行内新增/编辑/废弃 -->
      <DetailSection v-if="!editMode" title="TO DO清单">
        <!-- 头部新增待办 -->
        <template #actions>
          <ElButton
            v-if="canManage && context !== 'workbench'"
            link
            type="primary"
            :icon="Plus"
            @click="openTodoEdit()"
          >
            新增待办
          </ElButton>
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
          <template #col:dueDate="{ row }"
            ><span>{{ row.dueDate || '-' }}</span
            ><ElTag v-if="row.overdue" type="danger" size="small" class="timeout-tag"
              >已超时</ElTag
            ></template
          >
          <template #col:status="{ row }">
            <ElTag
              :type="row.overdue ? 'danger' : todoStatusTag(row.status).type"
              size="small"
              disable-transitions
            >
              {{ row.overdue ? '已超时' : todoStatusTag(row.status).label }}
            </ElTag>
          </template>
          <template #col:feedback="{ row }">
            <div v-if="row.status === 'done'" class="feedback-cell">
              <p class="feedback-text">{{ row.feedback || '-' }}</p>
              <AttachmentListView
                v-if="row.feedbackAttachments?.length"
                :model-value="row.feedbackAttachments"
              />
              <span class="feedback-time">{{ row.feedbackTime }}</span>
            </div>
            <span v-else class="feedback-empty">未反馈</span>
          </template>
          <template #actions="{ row }">
            <!-- 待反馈：该待办负责人可填写反馈，超级管理员可代填他人非私密拜访的待办；废弃只有申请人本人、且仅拜访记录管理页提供 -->
            <template
              v-if="
                canFeedbackVisitTodo(row as VisitTodo) ||
                (canManage && showDiscardAction && row.status === 'pending' && row.id)
              "
            >
              <ElButton
                v-if="canFeedbackVisitTodo(row as VisitTodo)"
                link
                type="primary"
                @click="openFeedback(row as VisitTodo)"
                >填写反馈</ElButton
              >
              <ElButton
                v-if="canManage && showDiscardAction && row.status === 'pending' && row.id"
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
  import { computed, ref, watch } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import { discardVisitTodo, updateVisitVisibility, type Visit, type VisitTodo } from '@/api/visit'
  import { getVisitVisibilityLabel } from '@/utils/visitVisibility'
  import { errorText } from '@/utils/errorText'
  import { gradeTagMap } from '@/api/customer'
  import { useDictOptions } from '@/composables/useDictOptions'
  import VisitInfoEdit from './VisitInfoEdit.vue'
  import TodoFeedbackDialog from './TodoFeedbackDialog.vue'
  import TodoEditDialog from './TodoEditDialog.vue'
  import DetailSection from '@/components/business/DetailSection/index.vue'
  import DynamicDetail from '@/components/DynamicForm/DynamicDetail.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import {
    canFeedbackVisitTodo,
    canManageVisitRecord,
    shouldShowDiscardVisitTodoAction,
    shouldShowVisibilityToggle,
    type VisitTodoActionContext
  } from '../visitTodoPermissions'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'VisitDetailDrawer' })

  const props = withDefaults(
    defineProps<{ open: boolean; record?: Visit | null; context?: VisitTodoActionContext }>(),
    { context: 'visit-management' }
  )
  const showDiscardAction = computed(() =>
    shouldShowDiscardVisitTodoAction('pending', props.context)
  )
  const emit = defineEmits<{
    (e: 'update:open', value: boolean): void
    (e: 'success'): void
  }>()

  const editMode = ref(false)
  const editRef = ref<InstanceType<typeof VisitInfoEdit>>()
  // 本地记录副本：保存后就地刷新只读展示，不依赖父级重新传入
  const current = ref<Visit | null>(null)
  // 按钮权限：编辑 / 可见范围 / 待办新增与废弃同属 customer:visit:edit，操作日志按 customer:visit:audit-log
  const { hasAuth } = useAuth()
  const canVisit = (action: string) => hasAuth(`customer:visit:${action}`)
  // 编辑/布置/废弃只给申请人本人且须有 customer:visit:edit；上级与待办负责人只读（反馈按每条待办的 canFeedback 单独判定）
  const canManage = computed(() => canManageVisitRecord(current.value) && canVisit('edit'))
  const savingVisibility = ref(false)

  /** 申请人确认后切换可见范围，成功后刷新父页面。 */
  async function handleVisibilityChange() {
    const record = current.value
    if (!record?.canChangeVisibility || savingVisibility.value) return
    const visibility = record.visibility === 'private' ? 'superiors' : 'private'
    const label = getVisitVisibilityLabel(visibility)
    savingVisibility.value = true
    try {
      const description =
        visibility === 'private'
          ? '设为仅自己可见后，超级管理员仍可查看。确定设置吗？'
          : `确定将这条拜访记录设为「${label}」吗？`
      await ElMessageBox.confirm(description, '修改可见范围', {
        type: 'warning'
      })
      if (!props.open || current.value !== record) return
      const { data } = await updateVisitVisibility(record.id, visibility)
      if (current.value?.id === record.id) Object.assign(current.value, data)
      ElMessage.success(`已设为${label}`)
      emit('success')
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close') {
        ElMessage.error(errorText(error, '修改可见范围失败'))
      }
    } finally {
      savingVisibility.value = false
    }
  }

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
  // 待办状态名称取数据字典「待办状态」，颜色留在代码里
  const { labelMap: todoStatusLabels } = useDictOptions('visit_todo_status')

  /** 待办状态标签：颜色按状态固定，名称取字典（字典缺项时用原文） */
  function todoStatusTag(status?: string): { type: 'success' | 'warning' | 'info'; label: string } {
    const labels = todoStatusLabels.value
    if (status === 'done') return { type: 'success', label: labels.done || '已反馈' }
    if (status === 'discarded') return { type: 'info', label: labels.discarded || '已废弃' }
    return { type: 'warning', label: labels.pending || '待反馈' }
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
    } catch (error: unknown) {
      // 仅在服务端返回明确原因时提示，保持原有行为
      const message = errorText(error, '')
      if (message) ElMessage.error(message)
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
  .timeout-tag {
    margin-left: 6px;
  }

  .detail-wrap {
    display: flex;
    flex-direction: column;
    gap: 20px;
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

    .feedback-time {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  .feedback-empty {
    color: var(--el-text-color-placeholder);
  }
</style>
