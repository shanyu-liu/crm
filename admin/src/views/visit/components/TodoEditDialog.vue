<!-- 待办新增/编辑弹窗：内容 + 负责人 + 截止日期，拜访详情内直接维护单条待办 -->
<!-- 提交由本组件直接调用接口，成功后 emit('success') 给父级就地刷新 -->
<template>
  <ElDialog
    :model-value="open"
    :title="isEdit ? '编辑待办任务' : '新增待办任务'"
    width="520px"
    append-to-body
    @update:model-value="handleClose"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="待办内容" prop="content">
        <ElInput
          v-model="form.content"
          type="textarea"
          :rows="3"
          maxlength="100"
          show-word-limit
          placeholder="请输入待办任务内容"
        />
      </ElFormItem>
      <ElFormItem label="负责人" prop="assigneeId">
        <!-- 认人只按人员编号：选项值用编号，重名人员不会互相串 -->
        <ElSelect
          fit-input-width
          v-model="form.assigneeId"
          placeholder="请选择负责人"
          filterable
          style="width: 100%"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="截止时间" prop="dueDate">
        <ElDatePicker
          v-model="form.dueDate"
          type="datetime"
          placeholder="请选择截止时间"
          value-format="YYYY-MM-DD HH:mm"
          style="width: 100%"
        />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addVisitTodo, updateVisitTodo, type VisitTodo } from '@/api/visit'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { errorText } from '@/utils/errorText'

  defineOptions({ name: 'TodoEditDialog' })

  const props = defineProps<{
    open: boolean
    /** 拜访记录 ID */
    visitId: number | null
    /** 编辑目标待办；为空则为新增 */
    todo?: VisitTodo | null
  }>()
  const emit = defineEmits<{
    (e: 'update:open', value: boolean): void
    (e: 'success', saved: VisitTodo): void
  }>()

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const userOptions = ref<{ id: number; name: string }[]>([])
  const isEdit = computed(() => !!props.todo?.id)

  const form = reactive<{ content: string; assigneeId: number | undefined; dueDate: string }>({
    content: '',
    assigneeId: undefined,
    dueDate: ''
  })

  const rules: FormRules = {
    content: [{ required: true, message: '请输入待办任务内容', trigger: 'blur' }],
    assigneeId: [{ required: true, message: '请选择负责人', trigger: 'change' }],
    dueDate: [{ required: true, message: '请选择截止时间', trigger: 'change' }]
  }

  /** 加载用户下拉数据（负责人来源，容错不阻断弹窗） */
  async function loadUsers() {
    if (userOptions.value.length) return
    try {
      // 只列启用人员
      userOptions.value = await fetchAllPages((p) => getUserList({ status: 1, ...p }))
    } catch (error: unknown) {
      ElMessage.warning(errorText(error, '负责人列表加载失败'))
    }
  }

  // 打开时回填（编辑）或清空（新增），并加载负责人列表
  watch(
    () => props.open,
    (openVal) => {
      if (!openVal) return
      loadUsers()
      const t = props.todo
      form.content = t?.content || ''
      form.assigneeId = t?.assigneeId ?? undefined
      form.dueDate = t?.dueDate || ''
      formRef.value?.clearValidate()
    }
  )

  function handleClose(val: boolean) {
    emit('update:open', val)
  }

  /** 提交：校验通过后按新增/编辑分支调用接口，成功回抛保存结果 */
  async function handleSubmit() {
    if (props.visitId == null) {
      ElMessage.error('拜访信息缺失，无法保存')
      return
    }
    const valid = await formRef.value?.validate().catch(() => false)
    if (!valid) return
    try {
      submitting.value = true
      const payload = {
        visitId: props.visitId,
        content: form.content.trim(),
        assigneeId: form.assigneeId as number,
        dueDate: form.dueDate || ''
      }
      const { data } = isEdit.value
        ? await updateVisitTodo({ ...payload, todoId: props.todo!.id! })
        : await addVisitTodo(payload)
      ElMessage.success(isEdit.value ? '待办已更新' : '待办已新增')
      emit('success', data as VisitTodo)
      emit('update:open', false)
    } catch (error: unknown) {
      // 仅服务端返回明确原因时提示
      const message = errorText(error, '')
      if (message) ElMessage.error(message)
    } finally {
      submitting.value = false
    }
  }
</script>
