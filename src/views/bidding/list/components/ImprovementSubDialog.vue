<!-- 改进措施二级弹窗：编辑单条改进措施，改进措施内容必填，确定后回传父级子表 -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="isEditing ? '编辑改进措施' : '添加改进措施'"
    width="560px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="改进措施" prop="action">
        <ElInput
          v-model="form.action"
          type="textarea"
          :rows="2"
          placeholder="请输入改进措施内容"
          maxlength="500"
        />
      </ElFormItem>
      <ElFormItem label="责任人">
        <ElInput v-model="form.owner" placeholder="请输入责任人" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="计划完成">
        <ElDatePicker
          v-model="form.deadline"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择计划完成时间"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="完成状态">
        <ElSelect fit-input-width filterable v-model="form.status" placeholder="请选择状态" style="width: 100%">
          <ElOption v-for="s in IMPROVEMENT_STATUS" :key="s" :label="s" :value="s" />
        </ElSelect>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" @click="handleConfirm">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { type FormInstance, type FormRules } from 'element-plus'
  import type { ImprovementItem } from '@/api/biddingReview'

  const props = defineProps<{ modelValue: boolean; improvement: ImprovementItem | null }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: ImprovementItem]
  }>()

  const IMPROVEMENT_STATUS = ['未开始', '进行中', '已完成']

  const formRef = ref<FormInstance>()
  const isEditing = ref(false)
  const initialForm = (): ImprovementItem => ({
    action: '',
    owner: '',
    deadline: '',
    status: '未开始'
  })
  const form = reactive<ImprovementItem>(initialForm())
  const rules: FormRules = {
    action: [{ required: true, message: '请输入改进措施内容', trigger: 'blur' }]
  }

  // 打开时载入待编辑数据；improvement 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      if (props.improvement) {
        isEditing.value = true
        Object.assign(form, initialForm(), props.improvement)
      } else {
        isEditing.value = false
        Object.assign(form, initialForm())
      }
    }
  )

  async function handleConfirm() {
    await formRef.value?.validate()
    emit('save', { ...form })
    emit('update:modelValue', false)
  }
  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
