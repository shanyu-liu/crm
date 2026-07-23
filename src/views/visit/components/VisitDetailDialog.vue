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
        <ElDescriptions :column="2" border>
          <ElDescriptionsItem label="拜访日期">{{ current.visitDate || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="拜访方式">{{ current.visitMethod || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="申请人">{{ current.applicant || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="申请部门">{{ current.applicantDept || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户名称">{{ current.customerName || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户等级">
            <ElTag
              v-if="current.customerGrade"
              :type="gradeTagMap[current.customerGrade]?.tagType || 'info'"
              size="small"
              disable-transitions
            >
              {{ gradeTagMap[current.customerGrade]?.label || current.customerGrade }}
            </ElTag>
            <span v-else>-</span>
          </ElDescriptionsItem>
          <ElDescriptionsItem label="上级客户">{{ current.parentCustomer || '无' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="下级客户">{{ current.subCustomers || '无' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="客户关键人">{{ current.keyContact || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="所在部门">{{ current.contactDept || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="职务层级">{{ current.jobLevel || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="创建时间">{{ current.createTime || '-' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="沟通内容" :span="2">
            {{ current.communication || '-' }}
          </ElDescriptionsItem>
          <ElDescriptionsItem label="附件" :span="2">
            <div v-if="current.attachments?.length" class="attach-list">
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
        </ElDescriptions>

        <div class="todo-block">
          <div class="block-title">TO DO清单</div>
          <ElTable
            :data="current.todoList || []"
            border
            size="small"
            empty-text="暂无待办任务"
            style="width: 100%"
          >
            <ElTableColumn type="index" label="序号" width="60" align="center" />
            <ElTableColumn prop="content" label="待办任务" min-width="220" show-overflow-tooltip />
            <ElTableColumn prop="assignee" label="指定负责人" min-width="120" />
            <ElTableColumn prop="dueDate" label="截止日期" min-width="120" />
          </ElTable>
        </div>
      </template>
    </template>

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
  import type { Visit } from '@/api/visit'
  import { gradeTagMap } from '@/api/customer'
  import VisitInfoEdit from './VisitInfoEdit.vue'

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

  .todo-block {
    margin-top: 20px;

    .block-title {
      margin-bottom: 12px;
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }
</style>
