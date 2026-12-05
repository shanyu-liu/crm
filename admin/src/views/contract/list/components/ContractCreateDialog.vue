<!-- 新增合同抽屉（有合同起拟）：表单本体为共享组件 ContractBasicForm，
     提交后保存为「未提交」或直接送审；批量起拟入口在列表页右上角独立按钮 -->
<template>
  <ElDrawer
    v-model="visible"
    title="新增合同"
    size="1600px"
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <div class="create-body">
      <ElAlert
        class="delivery-initiation-tip"
        type="warning"
        :closable="false"
        show-icon
        title="仅框架合同、单项合同、子合同和订单可发起交付立项。其他合同类型不可发起。"
      />
      <!-- 合同信息表单：每次打开重建（formKey），关闭不残留上次填写 -->
      <ContractBasicForm v-if="visible" :key="formKey" ref="formRef" :edit-data="null" />
    </div>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton :loading="saving" @click="handleSave('draft')">保存</ElButton>
      <ElButton type="primary" :loading="saving" @click="handleSave('submit')"
        >保存并提交审批</ElButton
      >
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { addContract, updateContract } from '@/api/contract'
  import { submitApproval } from '@/api/contractFlow'
  import ContractBasicForm from '@/views/contract/shared/ContractBasicForm.vue'

  defineOptions({ name: 'ContractCreateDialog' })

  const props = defineProps<{
    open: boolean
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  watch(
    () => props.open,
    (val) => {
      visible.value = val
    }
  )
  watch(visible, (val) => emit('update:open', val))

  const formRef = ref<InstanceType<typeof ContractBasicForm>>()
  const formKey = ref(0)
  const saving = ref(false)
  // 本次打开已建好的合同 id：「保存并提交审批」建档成功但送审失败时记下，
  // 重试时用当前表单内容更新这份合同再送审，既不重复建合同，也不丢失用户按报错做的修改
  const createdId = ref<number | null>(null)

  /** 保存：draft 仅保存为「未提交」，submit 保存后立即送审 */
  async function handleSave(action: 'draft' | 'submit') {
    const payload = await formRef.value?.collect()
    if (!payload) return
    try {
      saving.value = true
      if (createdId.value == null) {
        const res: any = await addContract(payload)
        createdId.value = res?.data?.id ?? null
      } else {
        // 已建档（状态「未提交」可直接编辑）：先落最新表单内容，再按 action 送审
        await updateContract({ ...payload, id: createdId.value })
      }
      const newId = createdId.value
      if (action === 'submit' && newId) {
        await submitApproval(newId)
        ElMessage.success('合同已提交审批')
      } else {
        ElMessage.success('合同已保存，状态为「未提交」')
      }
      createdId.value = null
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      saving.value = false
    }
  }

  // 关闭后重建表单，避免下次打开残留；已建档但送审失败的合同已落为「未提交」，通知列表刷新
  function handleClosed() {
    if (createdId.value != null) emit('success')
    createdId.value = null
    formKey.value++
  }
</script>

<style lang="scss" scoped>
  .delivery-initiation-tip {
    padding: 12px 16px;
    margin-bottom: 16px;
    background-color: var(--el-color-warning-light-9);
    border: 1px solid var(--el-color-warning-light-5);
    border-radius: 8px;

    :deep(.el-alert__title) {
      color: var(--el-color-warning-dark-2);
    }

    :deep(.el-alert__icon) {
      color: var(--el-color-warning-dark-2);
    }
  }
</style>
