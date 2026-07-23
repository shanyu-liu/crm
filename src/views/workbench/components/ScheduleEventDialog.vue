<!-- 日程事件新增/编辑弹窗：标题/日期/时间/类型/备注，含开始晚于结束的校验 -->
<template>
  <ElDialog
    :model-value="open"
    :title="isEdit ? '编辑日程' : '新增日程'"
    width="480px"
    append-to-body
    @update:model-value="emit('update:open', $event)"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="72px">
      <ElFormItem label="标题" prop="title">
        <ElInput v-model="form.title" maxlength="50" show-word-limit placeholder="请输入日程标题" />
      </ElFormItem>
      <ElFormItem label="日期" prop="date">
        <ElDatePicker
          v-model="form.date"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择日期"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="时间">
        <div class="time-range">
          <ElTimePicker
            v-model="form.startTime"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="开始"
          />
          <span class="range-sep">至</span>
          <ElTimePicker
            v-model="form.endTime"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="结束"
          />
        </div>
      </ElFormItem>
      <ElFormItem label="类型" prop="type">
        <ElSelect v-model="form.type" style="width: 100%">
          <ElOption label="会议" value="meeting" />
          <ElOption label="拜访" value="visit" />
          <ElOption label="其他" value="other" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="备注">
        <ElInput v-model="form.remark" type="textarea" :rows="2" maxlength="200" placeholder="选填" />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="emit('update:open', false)">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  // 日程弹窗：受控显隐，新增/编辑二合一，提交前校验时间区间合法性
  import { computed, reactive, ref, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addSchedule, updateSchedule } from '@/api/schedule'
  import type { ScheduleEvent, ScheduleEventType } from '@/types/workbench-widget'

  const props = defineProps<{
    /** 弹窗显隐 */
    open: boolean
    /** 编辑目标，null 表示新增 */
    event: ScheduleEvent | null
    /** 新增时默认填充的日期 */
    defaultDate?: string
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const isEdit = computed(() => props.event !== null)

  const form = reactive<Omit<ScheduleEvent, 'id'>>({
    title: '',
    date: '',
    startTime: '',
    endTime: '',
    type: 'meeting',
    remark: ''
  })

  const rules: FormRules = {
    title: [{ required: true, message: '请输入日程标题', trigger: 'blur' }],
    date: [{ required: true, message: '请选择日期', trigger: 'change' }],
    type: [{ required: true, message: '请选择类型', trigger: 'change' }]
  }

  // 打开时按新增/编辑回填表单
  watch(
    () => props.open,
    (open) => {
      if (!open) return
      if (props.event) {
        Object.assign(form, {
          title: props.event.title,
          date: props.event.date,
          startTime: props.event.startTime || '',
          endTime: props.event.endTime || '',
          type: props.event.type,
          remark: props.event.remark || ''
        })
      } else {
        Object.assign(form, {
          title: '',
          date: props.defaultDate || '',
          startTime: '',
          endTime: '',
          type: 'meeting' as ScheduleEventType,
          remark: ''
        })
      }
    }
  )

  async function handleSubmit() {
    if (!formRef.value) return
    try {
      await formRef.value.validate()
    } catch {
      return
    }
    // 时间区间校验：都填写时开始不得晚于结束
    if (form.startTime && form.endTime && form.startTime > form.endTime) {
      ElMessage.warning('开始时间不能晚于结束时间')
      return
    }

    submitting.value = true
    try {
      if (props.event) {
        await updateSchedule({ ...form, id: props.event.id })
        ElMessage.success('日程已更新')
      } else {
        await addSchedule({ ...form })
        ElMessage.success('日程已添加')
      }
      emit('success')
      emit('update:open', false)
    } catch {
      ElMessage.error('操作失败，请稍后重试')
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
  }
</script>

<style lang="scss" scoped>
  .time-range {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;

    .range-sep {
      flex-shrink: 0;
      color: var(--el-text-color-secondary);
    }
  }
</style>
