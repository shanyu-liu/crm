<!-- 冲突裁决弹窗：确认主商机、合并其余重复商机，为主商机指定唯一对接人 -->
<template>
  <ElDialog v-model="visible" title="冲突裁决" width="600px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="formRules" label-width="100px" class="annot-oppo-conflict-field-resolve-form">
      <ElFormItem label="涉及商机">
        <!-- 冲突涉及的全部重复商机，主商机高亮标识 -->
        <ElTable :data="conflict?.opportunities || []" border size="small" style="width: 100%">
          <ElTableColumn prop="opportunityName" label="商机名称" min-width="200" show-overflow-tooltip />
          <ElTableColumn prop="ownerName" label="当前负责人" width="120" align="center">
            <template #default="{ row }">{{ row.ownerName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="处理" width="90" align="center">
            <template #default="{ row }">
              <ElTag v-if="row.isPrimary" type="success" size="small">保留</ElTag>
              <ElTag v-else type="info" size="small">作废</ElTag>
            </template>
          </ElTableColumn>
        </ElTable>
      </ElFormItem>
      <ElFormItem label="主商机">
        <span>{{ conflict?.primaryOpportunityName || '-' }}</span>
      </ElFormItem>
      <ElFormItem label="唯一对接人" prop="ownerId">
        <ElSelect
          v-model="form.ownerId"
          filterable
          placeholder="请选择合并后唯一对接人"
          style="width: 100%"
        >
          <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.id" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem>
        <span class="tip-text"
          >确认后：其余重复商机的跟进记录归集至主商机，原商机标记为「重复商机」转入无效池，主商机对接人更新为所选人员。</span
        >
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { resolveConflict, type AssignConflict } from '@/api/opportunity'

  defineOptions({ name: 'ResolveConflictDialog' })

  interface UserOption {
    id: number
    name: string
  }

  const props = defineProps<{
    open: boolean
    conflict: AssignConflict | null
    userOptions: UserOption[]
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const form = reactive({ ownerId: undefined as number | undefined })

  const formRules: FormRules = {
    ownerId: [{ required: true, message: '请选择唯一对接人', trigger: 'change' }]
  }

  watch(
    () => props.open,
    (val) => (visible.value = val)
  )
  watch(visible, (val) => emit('update:open', val))

  /** 提交裁决 */
  async function handleSubmit() {
    if (!props.conflict) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      const owner = props.userOptions.find((u) => u.id === form.ownerId)
      await resolveConflict(props.conflict.id, form.ownerId as number, owner?.name || '')
      ElMessage.success('冲突已裁决')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitLoading.value = false
    }
  }

  /** 关闭时重置表单 */
  function handleClosed() {
    formRef.value?.resetFields()
    form.ownerId = undefined
  }
</script>

<style lang="scss" scoped>
  .tip-text {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    line-height: 1.5;
  }
</style>
