<!-- 映射明细二级弹窗：编辑单条上级字典项→下级字典项(多选)映射，确定后回传父级子表 -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="isEditing ? '编辑映射明细' : '添加映射明细'"
    width="520px"
    append-to-body
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px">
      <ElFormItem label="上级字典项" prop="parentItemId">
        <ElSelect
          fit-input-width
          v-model="form.parentItemId"
          placeholder="请选择上级字典项"
          filterable
          style="width: 100%"
        >
          <ElOption v-for="p in parentItems" :key="p.id" :label="p.itemName" :value="p.id" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="下级字典项" prop="childItemIds">
        <ElSelect
          fit-input-width
          v-model="form.childItemIds"
          multiple
          filterable
          placeholder="请选择下级字典项（可多选）"
          style="width: 100%"
        >
          <ElOption v-for="c in childItems" :key="c.id" :label="c.itemName" :value="c.id" />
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

  /** 单条映射明细：上级字典项 → 下级字典项(多选) */
  export interface MappingItem {
    parentItemId: number | null
    childItemIds: number[]
  }
  /** 字典项下拉选项 */
  interface DictItemOption {
    id: number
    itemName: string
  }

  const props = defineProps<{
    modelValue: boolean
    item: MappingItem | null
    parentItems: DictItemOption[]
    childItems: DictItemOption[]
  }>()
  const emit = defineEmits<{
    'update:modelValue': [v: boolean]
    save: [data: MappingItem]
  }>()

  const formRef = ref<FormInstance>()
  const isEditing = ref(false)
  const initialForm = (): MappingItem => ({ parentItemId: null, childItemIds: [] })
  const form = reactive<MappingItem>(initialForm())
  const rules: FormRules = {
    parentItemId: [{ required: true, message: '请选择上级字典项', trigger: 'change' }],
    childItemIds: [
      {
        required: true,
        type: 'array',
        min: 1,
        message: '请至少选择一个下级字典项',
        trigger: 'change'
      }
    ]
  }

  // 打开时载入待编辑数据；item 为空表示新增
  watch(
    () => props.modelValue,
    (open) => {
      if (!open) return
      if (props.item) {
        isEditing.value = true
        Object.assign(form, {
          parentItemId: props.item.parentItemId,
          childItemIds: [...props.item.childItemIds]
        })
      } else {
        isEditing.value = false
        Object.assign(form, initialForm())
      }
    }
  )

  async function handleConfirm() {
    await formRef.value?.validate()
    emit('save', { parentItemId: form.parentItemId, childItemIds: [...form.childItemIds] })
    emit('update:modelValue', false)
  }
  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
