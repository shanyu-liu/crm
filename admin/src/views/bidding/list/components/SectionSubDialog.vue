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
        <ElSelect
          v-model="form.owner"
          filterable
          placeholder="请选择组织架构人员"
          style="width: 100%"
        >
          <ElOption
            v-for="user in personOptions"
            :key="user.value"
            :label="user.label"
            :value="user.value"
            :disabled="user.disabled"
          />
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
  import { ref, reactive, watch, computed } from 'vue'
  import { type FormInstance, type FormRules } from 'element-plus'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import type { BidDocSection } from '@/api/bidDocument'
  import { buildBidDocPersonOptions } from './bidDocPersonOptions'

  const props = defineProps<{ modelValue: boolean; section: BidDocSection | null }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: BidDocSection]
  }>()

  const formRef = ref<FormInstance>()
  const isEditing = ref(false)
  const initialForm = (): BidDocSection => ({ name: '', owner: '' })
  const form = reactive<BidDocSection>(initialForm())
  const userOptions = ref<{ id: number; name: string }[]>([])
  const personOptions = computed(() => buildBidDocPersonOptions(userOptions.value, [form.owner]))
  const rules: FormRules = {
    name: [{ required: true, message: '请输入章节名称', trigger: 'blur' }]
  }

  async function loadUsers() {
    try {
      userOptions.value = await fetchAllPages((page) => getUserList({ status: 1, ...page }))
    } catch {
      userOptions.value = []
    }
  }

  // 打开时载入待编辑数据；section 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      loadUsers()
      if (props.section) {
        isEditing.value = true
        const { status: _legacyStatus, ...section } = props.section as BidDocSection & {
          status?: string
        }
        Object.assign(form, initialForm(), section)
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
