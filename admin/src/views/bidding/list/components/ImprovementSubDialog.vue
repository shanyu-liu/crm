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
      <ElFormItem label="责任人" prop="ownerId">
        <ElSelect
          v-model="form.ownerId"
          filterable
          placeholder="请选择组织架构人员"
          style="width: 100%"
          @change="onOwnerChange"
        >
          <ElOption
            v-for="user in userOptions"
            :key="user.id"
            :label="user.name"
            :value="user.id"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="计划完成" prop="deadline">
        <ElDatePicker
          v-model="form.deadline"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择计划完成时间"
          style="width: 100%"
        />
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
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'

  const props = defineProps<{ modelValue: boolean; improvement: ImprovementItem | null }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: ImprovementItem]
  }>()

  const formRef = ref<FormInstance>()
  const userOptions = ref<{ id: number; name: string }[]>([])
  const isEditing = ref(false)
  // id 显式置空：Object.assign 不删已有键，不写这一行，编辑过的措施 id 会残留到下一次「添加」
  const initialForm = (): ImprovementItem => ({
    id: undefined,
    action: '',
    owner: '',
    ownerId: undefined,
    deadline: ''
  })
  const form = reactive<ImprovementItem>(initialForm())
  const rules: FormRules = {
    action: [{ required: true, message: '请输入改进措施内容', trigger: 'blur' }],
    ownerId: [{ required: true, message: '请选择责任人', trigger: 'change' }],
    // 计划完成决定改进措施待办的截止时间，必须填写
    deadline: [{ required: true, message: '请选择计划完成时间', trigger: 'change' }]
  }

  function onOwnerChange(id: number) {
    form.owner = userOptions.value.find((user) => user.id === id)?.name || ''
  }

  // 打开时载入待编辑数据；improvement 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      fetchAllPages((page) => getUserList({ status: 1, ...page }))
        .then((users) => {
          userOptions.value = users
          if (props.improvement?.ownerId == null && props.improvement?.owner) {
            // 历史数据只记了姓名：仅在姓名唯一时回填责任人，同名时留空由用户重选，不猜人
            const named = users.filter((user) => user.name === props.improvement?.owner)
            if (named.length === 1) form.ownerId = named[0].id
          }
        })
        .catch(() => {
          userOptions.value = []
        })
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
    emit('save', {
      ...form,
      owner: userOptions.value.find((user) => user.id === form.ownerId)?.name || form.owner
    })
    emit('update:modelValue', false)
  }
  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
