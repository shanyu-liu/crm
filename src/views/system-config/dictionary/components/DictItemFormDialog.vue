<!-- 字典项新增/编辑弹窗：编码在所属字典内唯一，上级字典项供存在映射关系的字典使用 -->
<template>
  <ElDialog
    :model-value="open"
    :title="isEditing ? '编辑字典项' : '新增字典项'"
    width="520px"
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="所属字典">
        <span>{{ dictName }}</span>
      </ElFormItem>
      <ElFormItem label="字典项编码" prop="itemCode">
        <ElInput v-model="form.itemCode" placeholder="同一字典下唯一" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="字典项名称" prop="itemName">
        <ElInput v-model="form.itemName" placeholder="下拉展示的枚举文本" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="排序号" prop="orderNum">
        <ElInputNumber
          v-model="form.orderNum"
          :min="0"
          :max="9999"
          controls-position="right"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="上级字典项" prop="parentItemId">
        <ElSelect fit-input-width
          v-model="form.parentItemId"
          placeholder="存在映射关系时选择（可空）"
          filterable
          clearable
          style="width: 100%"
        >
          <ElOption v-for="p in parentItemOptions" :key="p.id" :label="p.itemName" :value="p.id" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="状态" prop="status">
        <ElRadioGroup v-model="form.status">
          <ElRadio :value="1">启用</ElRadio>
          <ElRadio :value="0">停用</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { addDictItem, updateDictItem, type DictItem } from '@/api/dictionary'

  const props = defineProps<{
    open: boolean
    /** 当前所属字典编码 */
    dictCode: string
    /** 当前所属字典名称（展示用） */
    dictName: string
    /** 编辑目标，null 表示新增 */
    editData: DictItem | null
    /** 可选上级字典项（存在映射关系时的上级字典项列表） */
    parentItemOptions: { id: number; itemName: string }[]
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)

  const initialForm = () => ({
    id: undefined as number | undefined,
    itemCode: '',
    itemName: '',
    orderNum: 0,
    parentItemId: null as number | null,
    status: 1
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    itemCode: [
      { required: true, message: '请输入字典项编码', trigger: 'blur' },
      { min: 1, max: 50, message: '字典项编码长度为1-50个字符', trigger: 'blur' }
    ],
    itemName: [
      { required: true, message: '请输入字典项名称', trigger: 'blur' },
      { min: 1, max: 50, message: '字典项名称长度为1-50个字符', trigger: 'blur' }
    ],
    status: [{ required: true, message: '请选择状态', trigger: 'change' }]
  }

  // 打开时回填
  watch(
    () => props.open,
    (val) => {
      if (!val) return
      isEditing.value = !!props.editData
      if (props.editData) {
        Object.assign(form, {
          id: props.editData.id,
          itemCode: props.editData.itemCode,
          itemName: props.editData.itemName,
          orderNum: props.editData.orderNum,
          parentItemId: props.editData.parentItemId,
          status: props.editData.status
        })
      }
    }
  )

  function handleClose(val: boolean) {
    if (!val) emit('update:open', false)
  }

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      if (isEditing.value && form.id) {
        await updateDictItem({ ...form, id: form.id, dictCode: props.dictCode })
        ElMessage.success('字典项已保存')
      } else {
        await addDictItem({ ...form, dictCode: props.dictCode })
        ElMessage.success('字典项已保存')
      }
      emit('update:open', false)
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
