<!-- 字典分类新增/编辑弹窗：字典编码创建后不可改，编码全局唯一由后端校验 -->
<template>
  <ElDialog
    :model-value="open"
    :title="isEditing ? '编辑字典分类' : '新增字典分类'"
    width="520px"
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="字典编码" prop="dictCode">
        <ElInput
          v-model="form.dictCode"
          placeholder="如 customer_category，创建后不可修改"
          maxlength="50"
          :disabled="isEditing"
        />
      </ElFormItem>
      <ElFormItem label="字典名称" prop="dictName">
        <ElInput v-model="form.dictName" placeholder="请输入字典名称" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="所属模块" prop="module">
        <ElSelect v-model="form.module" placeholder="请选择所属模块" clearable style="width: 100%">
          <ElOption v-for="m in moduleOptions" :key="m.value" :label="m.label" :value="m.value" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="状态" prop="status">
        <ElRadioGroup v-model="form.status">
          <ElRadio :value="1">启用</ElRadio>
          <ElRadio :value="0">停用</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
      <ElFormItem label="备注" prop="remark">
        <ElInput
          v-model="form.remark"
          type="textarea"
          :rows="3"
          placeholder="请输入备注"
          maxlength="500"
          show-word-limit
        />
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
  import {
    addDictDefinition,
    updateDictDefinition,
    getDictModuleOptions,
    type DictDefinition
  } from '@/api/dictionary'

  const props = defineProps<{
    open: boolean
    /** 编辑目标，null 表示新增 */
    editData: DictDefinition | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)
  const moduleOptions = ref<{ label: string; value: string }[]>([])

  const initialForm = () => ({
    id: undefined as number | undefined,
    dictCode: '',
    dictName: '',
    module: '',
    status: 1,
    remark: ''
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    dictCode: [
      { required: true, message: '请输入字典编码', trigger: 'blur' },
      { min: 2, max: 50, message: '字典编码长度为2-50个字符', trigger: 'blur' }
    ],
    dictName: [
      { required: true, message: '请输入字典名称', trigger: 'blur' },
      { min: 2, max: 50, message: '字典名称长度为2-50个字符', trigger: 'blur' }
    ],
    status: [{ required: true, message: '请选择状态', trigger: 'change' }]
  }

  /** 加载所属模块下拉 */
  async function loadModuleOptions() {
    if (moduleOptions.value.length) return
    try {
      const { data } = await getDictModuleOptions()
      moduleOptions.value = data || []
    } catch {
      moduleOptions.value = []
    }
  }

  // 打开时回填数据
  watch(
    () => props.open,
    (val) => {
      if (!val) return
      loadModuleOptions()
      isEditing.value = !!props.editData
      if (props.editData) {
        Object.assign(form, {
          id: props.editData.id,
          dictCode: props.editData.dictCode,
          dictName: props.editData.dictName,
          module: props.editData.module,
          status: props.editData.status,
          remark: props.editData.remark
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
        await updateDictDefinition({ ...form, id: form.id })
        ElMessage.success('字典分类已保存')
      } else {
        await addDictDefinition({ ...form })
        ElMessage.success('字典分类已保存')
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
