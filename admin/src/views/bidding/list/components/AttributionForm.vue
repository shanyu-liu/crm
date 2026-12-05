<!-- 未中标/废标归因录入弹窗：登记或修改归因类型、详细原因、改进建议 -->
<template>
  <ElDrawer
    v-model="visible"
    :title="isEditing ? '编辑归因分析' : '登记归因分析'"
    size="1600px"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="90px">
      <ElFormItem label="归因类型" prop="types">
        <ElCheckboxGroup v-model="form.types">
          <ElCheckbox v-for="t in ATTR_TYPES" :key="t" :value="t">{{ t }}</ElCheckbox>
        </ElCheckboxGroup>
      </ElFormItem>
      <ElFormItem label="详细原因" prop="reason">
        <ElInput
          v-model="form.reason"
          type="textarea"
          :rows="4"
          maxlength="1000"
          show-word-limit
          placeholder="补充说明具体原因（10-1000字）"
        />
      </ElFormItem>
      <ElFormItem label="改进建议">
        <ElInput
          v-model="form.suggestion"
          type="textarea"
          :rows="3"
          maxlength="1000"
          placeholder="请输入改进建议"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { submitAttribution, type Bidding } from '@/api/bidding'

  defineOptions({ name: 'BiddingAttributionForm' })

  const props = defineProps<{
    open: boolean
    biddingId: number | null
    editData?: Bidding | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const ATTR_TYPES = ['价格因素', '技术因素', '商务因素', '政策因素', '关系因素']

  // 已存在归因记录时进入编辑模式，回填原有数据
  const isEditing = computed(() => !!props.editData?.attribution)
  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = () => ({ types: [] as string[], reason: '', suggestion: '' })
  const form = reactive(initialForm())

  const formRules: FormRules = {
    types: [
      {
        required: true,
        type: 'array',
        min: 1,
        message: '请至少选择一种归因类型',
        trigger: 'change'
      }
    ],
    reason: [
      { required: true, message: '请输入详细原因', trigger: 'blur' },
      { min: 10, max: 1000, message: '详细原因长度为10-1000字', trigger: 'blur' }
    ]
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      // 编辑模式打开时回填已登记的归因数据
      if (val && props.editData?.attribution) {
        Object.assign(form, {
          types: [...props.editData.attribution.types],
          reason: props.editData.attribution.reason,
          suggestion: props.editData.attribution.suggestion
        })
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    if (!props.biddingId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await submitAttribution(props.biddingId, {
        types: form.types,
        reason: form.reason,
        suggestion: form.suggestion
      })
      ElMessage.success(isEditing.value ? '归因分析已更新' : '归因分析已保存')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
