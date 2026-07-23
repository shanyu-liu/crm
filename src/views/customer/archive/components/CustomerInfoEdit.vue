<!-- 客户基本信息编辑表单：新增/编辑共用字段主体，通过 ref 暴露 submit() 供父级调用 -->
<template>
  <ElForm ref="formRef" :model="form" :rules="formRules" label-width="120px">
    <ElFormItem label="客户名称" prop="name">
      <ElInput v-model="form.name" placeholder="请输入客户名称" maxlength="100" />
    </ElFormItem>
    <ElFormItem label="信用代码" prop="creditCode">
      <ElInput v-model="form.creditCode" placeholder="请输入18位统一社会信用代码" maxlength="18" />
    </ElFormItem>
    <ElFormItem label="所属行业" prop="industry">
      <ElSelect v-model="form.industry" placeholder="请选择行业" style="width: 100%">
        <ElOption v-for="item in INDUSTRY_OPTIONS" :key="item" :label="item" :value="item" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="客户规模" prop="scale">
      <ElSelect v-model="form.scale" placeholder="请选择客户规模" style="width: 100%">
        <ElOption v-for="item in SCALE_OPTIONS" :key="item" :label="item" :value="item" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="客户来源" prop="source">
      <ElSelect v-model="form.source" placeholder="请选择客户来源" style="width: 100%">
        <ElOption v-for="s in SOURCE_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="客户状态" prop="customerStatus">
      <ElSelect v-model="form.customerStatus" placeholder="请选择客户状态" style="width: 100%">
        <ElOption v-for="s in STATUS_OPTIONS" :key="s.value" :label="s.label" :value="s.value" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="客户等级" prop="customerGrade">
      <ElSelect v-model="form.customerGrade" placeholder="请选择客户等级" style="width: 100%">
        <ElOption v-for="g in GRADE_OPTIONS" :key="g.value" :label="g.label" :value="g.value" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="上级客户">
      <ElTreeSelect
        v-model="form.parentId"
        :data="parentTreeOptions"
        :props="{ label: 'name' }"
        node-key="id"
        placeholder="请选择上级客户（可空）"
        clearable
        check-strictly
        :render-after-expand="false"
        style="width: 100%"
      />
    </ElFormItem>
    <ElFormItem label="联系人" prop="contactPerson">
      <ElInput v-model="form.contactPerson" placeholder="请输入联系人" maxlength="50" />
    </ElFormItem>
    <ElFormItem label="联系电话" prop="contactPhone">
      <ElInput v-model="form.contactPhone" placeholder="请输入手机号或座机" />
    </ElFormItem>
    <ElFormItem label="联系邮箱" prop="contactEmail">
      <ElInput v-model="form.contactEmail" placeholder="请输入邮箱" />
    </ElFormItem>
    <ElFormItem label="联系地址">
      <ElInput v-model="form.address" placeholder="请输入联系地址" maxlength="200" />
    </ElFormItem>
    <ElFormItem label="客户备注">
      <ElInput
        v-model="form.remark"
        type="textarea"
        :rows="3"
        placeholder="请输入备注"
        maxlength="1000"
      />
    </ElFormItem>
  </ElForm>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import {
    addCustomer,
    updateCustomer,
    getCustomerTree,
    GRADE_OPTIONS,
    type Customer
  } from '@/api/customer'
  import { INDUSTRY_OPTIONS, SCALE_OPTIONS, STATUS_OPTIONS, SOURCE_OPTIONS } from '../constants'

  defineOptions({ name: 'CustomerInfoEdit' })

  const props = defineProps<{ editData?: Customer | null }>()
  const emit = defineEmits<{ (e: 'success', saved: Customer): void }>()

  const formRef = ref<FormInstance>()
  const submitting = ref(false)
  const parentTreeOptions = ref<Customer[]>([])

  const initialForm = () => ({
    id: undefined as number | undefined,
    name: '',
    creditCode: '',
    industry: '',
    scale: '',
    source: undefined as number | undefined,
    customerStatus: 1,
    customerGrade: 'C' as 'A' | 'B' | 'C',
    parentId: null as number | null,
    contactPerson: '',
    contactPhone: '',
    contactEmail: '',
    address: '',
    remark: ''
  })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    name: [
      { required: true, message: '请输入客户名称', trigger: 'blur' },
      { min: 2, max: 100, message: '客户名称长度为2-100个字符', trigger: 'blur' }
    ],
    creditCode: [
      { required: true, message: '请输入统一社会信用代码', trigger: 'blur' },
      { len: 18, message: '统一社会信用代码为18位', trigger: 'blur' }
    ],
    industry: [{ required: true, message: '请选择行业', trigger: 'change' }],
    scale: [{ required: true, message: '请选择客户规模', trigger: 'change' }],
    source: [{ required: true, message: '请选择客户来源', trigger: 'change' }],
    customerStatus: [{ required: true, message: '请选择客户状态', trigger: 'change' }],
    customerGrade: [{ required: true, message: '请选择客户等级', trigger: 'change' }],
    contactPerson: [{ required: true, message: '请输入联系人', trigger: 'blur' }],
    contactPhone: [
      { required: true, message: '请输入联系电话', trigger: 'blur' },
      { pattern: /^(1\d{10}|0\d{2,3}-?\d{7,8})$/, message: '联系电话格式不正确', trigger: 'blur' }
    ],
    contactEmail: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }]
  }

  /** 排除指定客户及其子树，用于上级客户可选项（防止选自身或后代造成环） */
  function excludeSubtree(tree: Customer[], excludeId?: number): Customer[] {
    if (!excludeId) return tree
    return tree
      .filter((node) => node.id !== excludeId)
      .map((node) => ({
        ...node,
        children: node.children ? excludeSubtree(node.children, excludeId) : []
      }))
  }

  /** 初始化：加载上级客户树（编辑时排除自身子树），回填或重置 */
  async function init() {
    try {
      const { data } = await getCustomerTree()
      parentTreeOptions.value = excludeSubtree(data || [], props.editData?.id)
    } catch (error: any) {
      ElMessage.warning(error.message || '上级客户列表加载失败')
      parentTreeOptions.value = []
    }
    if (props.editData) fillForm(props.editData)
    else resetForm()
  }

  function fillForm(data: Customer) {
    Object.assign(form, {
      id: data.id,
      name: data.name,
      creditCode: data.creditCode,
      industry: data.industry,
      scale: data.scale,
      source: data.source,
      customerStatus: data.customerStatus,
      customerGrade: data.customerGrade,
      parentId: data.parentId,
      contactPerson: data.contactPerson,
      contactPhone: data.contactPhone,
      contactEmail: data.contactEmail,
      address: data.address,
      remark: data.remark
    })
  }

  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }

  /** 提交表单：由父级通过 ref 调用，成功返回 true */
  async function submit(): Promise<boolean> {
    try {
      await formRef.value?.validate()
      submitting.value = true
      const payload = { ...form }
      let saved: Customer
      if (props.editData && form.id) {
        const { data } = await updateCustomer({ ...payload, id: form.id })
        saved =
          data && typeof data === 'object'
            ? (data as Customer)
            : ({ ...payload, id: form.id } as unknown as Customer)
        ElMessage.success('更新成功')
      } else {
        const { data } = await addCustomer(payload)
        saved =
          data && typeof data === 'object' ? (data as Customer) : (payload as unknown as Customer)
        ElMessage.success('新增客户成功')
      }
      emit('success', saved)
      return true
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
      return false
    } finally {
      submitting.value = false
    }
  }

  watch(() => props.editData, init, { immediate: true })

  defineExpose({ submit, submitting, resetForm })
</script>
