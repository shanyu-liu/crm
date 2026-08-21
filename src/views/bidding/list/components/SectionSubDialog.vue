<!-- 章节结构二级弹窗：编辑单条章节信息，章节名称必填，确定后回传父级子表 -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="isEditing ? '编辑章节' : '添加章节'"
    width="520px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="90px">
      <ElFormItem label="章节名称" prop="name">
        <ElInput v-model="form.name" placeholder="请输入章节名称" maxlength="100" />
      </ElFormItem>
      <ElFormItem label="负责人">
        <ElInput v-model="form.owner" placeholder="请输入负责人" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="状态">
        <ElSelect fit-input-width filterable v-model="form.status" placeholder="请选择状态" style="width: 100%">
          <ElOption v-for="s in SECTION_STATUS" :key="s" :label="s" :value="s" />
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
  import type { BidDocSection } from '@/api/bidDocument'

  const props = defineProps<{ modelValue: boolean; section: BidDocSection | null }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: BidDocSection]
  }>()

  const SECTION_STATUS = ['未开始', '编写中', '已完成']

  const formRef = ref<FormInstance>()
  const isEditing = ref(false)
  const initialForm = (): BidDocSection => ({ name: '', owner: '', status: '未开始' })
  const form = reactive<BidDocSection>(initialForm())
  const rules: FormRules = {
    name: [{ required: true, message: '请输入章节名称', trigger: 'blur' }]
  }

  // 打开时载入待编辑数据；section 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      if (props.section) {
        isEditing.value = true
        Object.assign(form, initialForm(), props.section)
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
