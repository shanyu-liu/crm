<!-- 合同主体新增/编辑弹窗：用于维护收入合同签订时可选的我方签订主体 -->
<template>
  <ElDrawer
    :model-value="open"
    :title="isEditing ? '编辑合同主体' : '新增合同主体'"
    size="1600px"
    @update:model-value="handleClose"
    @closed="resetForm"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <ElFormItem label="合同主体" prop="subjectName">
        <ElInput v-model="form.subjectName" placeholder="请输入合同主体名称" maxlength="100" />
      </ElFormItem>
      <ElFormItem label="注册地" prop="registerPlace">
        <ElInput v-model="form.registerPlace" placeholder="请输入注册地" maxlength="100" />
      </ElFormItem>
      <ElFormItem label="数据项代码" prop="dataCode">
        <ElInput v-model="form.dataCode" placeholder="选填，缺省与合同主体一致" maxlength="100" />
      </ElFormItem>
      <ElFormItem label="启用状态" prop="status">
        <ElRadioGroup v-model="form.status">
          <ElRadio v-for="o in subjectStatusOptions(form.status)" :key="o.value" :value="o.value">{{
            o.label
          }}</ElRadio>
        </ElRadioGroup>
      </ElFormItem>
      <ElFormItem label="财务编码" prop="financeCode">
        <ElInput v-model="form.financeCode" placeholder="选填" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="扩展属性" prop="extAttr">
        <ElInput v-model="form.extAttr" placeholder="选填" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="备注" prop="remark">
        <ElInput
          v-model="form.remark"
          type="textarea"
          :rows="2"
          placeholder="选填"
          maxlength="200"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="handleClose(false)">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>
<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addContractSubject,
    updateContractSubject,
    type ContractSubject
  } from '@/api/contractSubject'
  import { useDictOptions } from '@/composables/useDictOptions'

  const props = defineProps<{
    open: boolean
    /** 编辑目标，null 表示新增 */
    editData: ContractSubject | null
  }>()

  const emit = defineEmits<{
    'update:open': [value: boolean]
    success: []
  }>()

  // 启用状态选项：取字典 contract_subject_status（启用/停用）
  // 补回当前值对应的已停用项，编辑存量记录时照常回显
  const { optionsWithCurrent: subjectStatusOptions } = useDictOptions('contract_subject_status')

  const formRef = ref<FormInstance>()
  const submitLoading = ref(false)
  const isEditing = ref(false)

  const initialForm = () => ({
    id: undefined as number | undefined,
    subjectName: '',
    registerPlace: '',
    dataCode: '',
    status: 1,
    financeCode: '',
    extAttr: '',
    remark: ''
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    subjectName: [
      { required: true, message: '请输入合同主体名称', trigger: 'blur' },
      { min: 2, max: 100, message: '合同主体名称长度为2-100个字符', trigger: 'blur' }
    ],
    registerPlace: [{ required: true, message: '请输入注册地', trigger: 'blur' }]
  }

  // 打开时回填数据
  watch(
    () => props.open,
    (val) => {
      if (!val) return
      isEditing.value = !!props.editData
      if (props.editData) {
        Object.assign(form, {
          id: props.editData.id,
          subjectName: props.editData.subjectName,
          registerPlace: props.editData.registerPlace,
          dataCode: props.editData.dataCode,
          status: props.editData.status,
          financeCode: props.editData.financeCode,
          extAttr: props.editData.extAttr,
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
      // 数据项代码缺省时默认与合同主体一致（与列表既有数据口径对齐）
      const payload = { ...form, dataCode: form.dataCode || form.subjectName }
      if (isEditing.value && form.id) {
        await updateContractSubject(payload as Partial<ContractSubject> & { id: number })
      } else {
        await addContractSubject(payload)
      }
      ElMessage.success('合同主体已保存')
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
