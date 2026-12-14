<!-- 客户详情-拜访记录页签：新增拜访（预置当前客户）+ 拜访列表 + 待办展开行 + 操作日志/删除 -->
<template>
  <div class="customer-visit-tab">
    <div class="tab-header">
      <!-- 页签按钮与拜访记录菜单共用 customer:visit:* 按钮权限 -->
      <ElButton
        v-if="!readonly && canVisit('add')"
        type="primary"
        :icon="Plus"
        :disabled="!customerId"
        @click="formVisible = true"
      >
        新增拜访
      </ElButton>
    </div>
    <!-- 主表列配置驱动（页面字段编排 / 拜访记录列表），展开行(待办子表)由 #expand 插槽保留 -->
    <DynamicTable
      menu="customer"
      sub-page="customer_detail"
      sub-module="rel_visit"
      :data="visits as unknown as Record<string, unknown>[]"
      empty-text="暂无拜访记录"
      row-key="id"
      :default-expand-all="true"
      :action-width="160"
    >
      <!-- 拜访编号列：点击在客户详情之上叠开拜访详情抽屉（不跳菜单）；无 customer:visit:detail 时只显示编号 -->
      <template #col:code="{ row }">
        <ElButton v-if="canVisit('detail')" link type="primary" @click="openVisit(row.id)">{{
          row.code
        }}</ElButton>
        <span v-else>{{ row.code }}</span>
      </template>
      <template #col:visibility="{ row }">{{ getVisitVisibilityLabel(row.visibility) }}</template>
      <!-- 展开行：展示该次拜访的 TO DO 清单及反馈结果 -->
      <template #expand="{ row }">
        <div class="visit-todo-expand">
          <!-- 待办清单：列表列走配置驱动,序号走引擎index,状态/反馈结果虚拟列走插槽；原表无斑马纹 -->
          <DynamicTable
            v-if="row.todoList?.length"
            menu="customer"
            sub-page="customer_detail"
            sub-module="visit_todo_column"
            :data="row.todoList"
            size="small"
            :stripe="false"
          >
            <template #col:dueDate="{ row: todo }"
              ><span>{{ todo.dueDate || '-' }}</span
              ><ElTag v-if="todo.overdue" type="danger" size="small" class="timeout-tag"
                >已超时</ElTag
              ></template
            >
            <template #col:status="{ row: todo }">
              <ElTag
                :type="todo.overdue ? 'danger' : todo.status === 'done' ? 'success' : 'warning'"
                size="small"
                disable-transitions
              >
                {{ todo.overdue ? '已超时' : todo.status === 'done' ? '已反馈' : '待反馈' }}
              </ElTag>
            </template>
            <template #col:feedback="{ row: todo }">
              <div v-if="todo.status === 'done'" class="todo-feedback">
                <p class="feedback-text">{{ todo.feedback || '-' }}</p>
                <AttachmentListView
                  v-if="todo.feedbackAttachments?.length"
                  :model-value="todo.feedbackAttachments"
                />
              </div>
              <span v-else class="feedback-empty">未反馈</span>
            </template>
          </DynamicTable>
          <ElEmpty v-else description="本次拜访暂无待办任务" :image-size="60" />
        </div>
      </template>
      <!-- 操作列：与拜访记录菜单同一条数据，日志与删除口径一致；日志入口统一排在最后；全部无权限时整列隐藏 -->
      <template v-if="hasAnyRowAction" #actions="{ row }">
        <!-- 删除只给申请人本人，上级与待办负责人只读；只读模式（工作台打开）下仍可删除 -->
        <ElButton
          v-if="canVisit('delete') && canManageVisitRecord(row as RelatedVisit)"
          link
          type="danger"
          @click="handleDelete(row as RelatedVisit)"
        >
          删除
        </ElButton>
        <AuditLogButton
          v-if="canVisit('audit-log')"
          entity-type="visit"
          :entity-id="(row as RelatedVisit).id"
        />
      </template>
    </DynamicTable>

    <!-- 新增拜访：与拜访记录菜单同一表单组件，客户预置为当前客户 -->
    <VisitFormDialog
      v-model:open="formVisible"
      :preset-customer-id="customerId"
      @success="emit('refresh')"
    />
    <!-- 叠开的拜访详情：关闭后回到客户详情；只读态（工作台）下走 workbench 上下文，不可编辑 -->
    <VisitDetailDrawer
      v-model:open="detailVisible"
      :record="detailRecord"
      :context="readonly ? 'workbench' : 'visit-management'"
      @success="emit('refresh')"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import type { RelatedVisit } from '@/api/customer'
  import { deleteVisit, getVisitDetail, type Visit } from '@/api/visit'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import VisitFormDialog from '@/views/visit/components/VisitFormDialog.vue'
  import VisitDetailDrawer from '@/views/visit/components/VisitDetailDrawer.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { getVisitVisibilityLabel } from '@/utils/visitVisibility'
  import { canManageVisitRecord } from '@/views/visit/visitTodoPermissions'
  import { useAuth } from '@/composables/useAuth'

  defineOptions({ name: 'CustomerVisitTab' })

  const props = defineProps<{
    customerId: number | null
    visits: RelatedVisit[]
    readonly?: boolean
  }>()
  const emit = defineEmits<{ refresh: [] }>()

  // 按钮权限：与拜访记录菜单共用 customer:visit:*；删除另限申请人本人，只读打开时仍提供
  const { hasAuth } = useAuth()
  const canVisit = (action: string) => hasAuth(`customer:visit:${action}`)
  const hasAnyRowAction = computed(() => canVisit('delete') || canVisit('audit-log'))

  const formVisible = ref(false)
  const detailVisible = ref(false)
  const detailRecord = ref<Visit | null>(null)

  /** 按 id 拉取拜访详情并叠开抽屉（与拜访记录菜单同一详情组件） */
  async function openVisit(id: number) {
    // 无 customer:visit:detail 时兜底不打开
    if (!canVisit('detail')) return
    try {
      const { data } = await getVisitDetail(id)
      if (!data) return
      detailRecord.value = data
      detailVisible.value = true
    } catch (error: any) {
      ElMessage.error(error.message || '获取拜访记录失败')
    }
  }

  /** 删除拜访记录：与拜访记录菜单同一条数据，删除后通知父级重拉详情聚合 */
  async function handleDelete(row: RelatedVisit) {
    try {
      await ElMessageBox.confirm(`确定删除拜访记录「${row.code}」吗？`, '提示', { type: 'warning' })
      await deleteVisit(row.id)
      ElMessage.success('删除成功')
      emit('refresh')
    } catch (error: any) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error.message || '删除失败')
    }
  }
</script>

<style lang="scss" scoped>
  .timeout-tag {
    margin-left: 6px;
  }
  .customer-visit-tab {
    .tab-header {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 12px;
    }
  }

  // 拜访记录展开行内的待办明细
  .visit-todo-expand {
    padding: 12px 16px;

    .todo-feedback {
      display: flex;
      flex-direction: column;
      gap: 6px;

      .feedback-text {
        margin: 0;
        line-height: 1.5;
        word-break: break-all;
      }
    }

    .feedback-empty {
      color: var(--el-text-color-placeholder);
    }
  }
</style>
