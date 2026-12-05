<!-- 客户详情-拜访记录页签：新增拜访（预置当前客户）+ 拜访列表 + 待办展开行 + 操作日志/删除 -->
<template>
  <div class="customer-visit-tab">
    <div class="tab-header">
      <ElButton v-if="!readonly" type="primary" :icon="Plus" :disabled="!customerId" @click="formVisible = true">
        新增拜访
      </ElButton>
    </div>
    <!-- 主表列配置驱动（页面字段编排 / 拜访记录列表），展开行(待办子表)由 #expand 插槽保留 -->
    <DynamicTable
      menu="customer"
      sub-page="customer_detail"
      sub-module="rel_visit"
      :data="visits as unknown as Record<string, unknown>[]"
      :row-class-name="({ row }) => (row.overdue ? 'timeout-row' : '')"
      empty-text="暂无拜访记录"
      row-key="id"
      :default-expand-all="true"
      :action-width="160"
    >
      <!-- 拜访编号列：点击跳转拜访记录列表并自动打开对应拜访详情 -->
      <template #col:code="{ row }">
        <ElButton link type="primary" @click="goVisit(row.id)">{{ row.code }}</ElButton>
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
            :row-class-name="({ row: todo }) => (todo.overdue ? 'timeout-row' : '')"
            size="small"
            :stripe="false"
          >
            <template #col:dueDate="{ row: todo }"
              ><span :class="{ 'timeout-text': todo.overdue }">{{ todo.dueDate || '-' }}</span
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
      <!-- 操作列：与拜访记录菜单同一条数据，日志与删除口径一致；日志入口统一排在最后 -->
      <template #actions="{ row }">
        <ElButton
          v-if="!readonly && !isVisitReadOnly(row)"
          link
          type="danger"
          @click="handleDelete(row as RelatedVisit)"
        >
          删除
        </ElButton>
        <AuditLogButton entity-type="visit" :entity-id="(row as RelatedVisit).id" />
      </template>
    </DynamicTable>

    <!-- 新增拜访：与拜访记录菜单同一表单组件，客户预置为当前客户 -->
    <VisitFormDialog
      v-model:open="formVisible"
      :preset-customer-id="customerId"
      @success="emit('refresh')"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { Plus } from '@element-plus/icons-vue'
  import type { RelatedVisit } from '@/api/customer'
  import { deleteVisit } from '@/api/visit'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import VisitFormDialog from '@/views/visit/components/VisitFormDialog.vue'
  import AttachmentListView from '@/components/AttachmentListView/index.vue'
  import { getVisitVisibilityLabel, isVisitReadOnly } from '@/utils/visitVisibility'

  defineOptions({ name: 'CustomerVisitTab' })

  defineProps<{ customerId: number | null; visits: RelatedVisit[]; readonly?: boolean }>()
  const emit = defineEmits<{ refresh: [] }>()

  const router = useRouter()
  const formVisible = ref(false)

  /** 跳转拜访记录列表并携带 detailId，自动打开对应拜访详情 */
  function goVisit(id: number) {
    router.push({ name: 'VisitRecord', query: { detailId: String(id) } })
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
  .customer-visit-tab :deep(.el-table__row.timeout-row > td .cell),
  .customer-visit-tab :deep(.el-table__row.timeout-row > td .cell *) {
    color: var(--el-color-danger) !important;
  }
  .timeout-text {
    color: var(--el-color-danger);
    font-weight: 600;
  }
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
