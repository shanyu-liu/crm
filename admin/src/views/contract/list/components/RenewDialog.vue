<!-- 发起续签抽屉：由原合同发起，起拟一份空白新合同（字段全部重新填写，仅「合同新续」固定为续签），
     记下来源合同供原合同详情「续签/顺延」页签展示；合同文件走附件上传，审批流程与普通合同一致 -->
<template>
  <ElDrawer
    v-model="visible"
    title="发起续签"
    size="1600px"
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <div class="renew-body">
      <p class="preset-contract">原合同：{{ source?.code }} {{ source?.name }}</p>
      <!-- 每次打开重建（formKey），关闭不残留上次填写 -->
      <ContractBasicForm v-if="visible" :key="formKey" ref="formRef" :edit-data="presetData" />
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
  import { addContract, updateContract, type Contract } from '@/api/contract'
  import { submitApproval } from '@/api/contractFlow'
  import ContractBasicForm from '@/views/contract/shared/ContractBasicForm.vue'

  defineOptions({ name: 'RenewDialog' })

  const props = defineProps<{
    open: boolean
    /** 原合同（由合同详情传入） */
    source: Contract | null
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

  // 续签合同由发起人重新填写全部字段，不沿用原合同内容；只固定「合同新续」为续签
  const presetData: Partial<Contract> = { renewFlag: '续签' }

  const formRef = ref<InstanceType<typeof ContractBasicForm>>()
  const formKey = ref(0)
  const saving = ref(false)
  // 建档成功但送审失败时记下 id，重试改为更新再送审，避免重复建合同
  const createdId = ref<number | null>(null)

  async function handleSave(action: 'draft' | 'submit') {
    if (!props.source) return
    const payload = await formRef.value?.collect()
    if (!payload) return
    try {
      saving.value = true
      if (createdId.value == null) {
        const res: any = await addContract({ ...payload, renewSourceId: props.source.id })
        createdId.value = res?.data?.id ?? null
      } else {
        await updateContract({ ...payload, id: createdId.value })
      }
      const newId = createdId.value
      if (action === 'submit' && newId) {
        await submitApproval(newId)
        ElMessage.success('续签合同已提交审批')
      } else {
        ElMessage.success('续签合同已保存，状态为「未提交」')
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

  function handleClosed() {
    if (createdId.value != null) emit('success')
    createdId.value = null
    formKey.value++
  }
</script>

<style lang="scss" scoped>
  .preset-contract {
    margin: 0 0 12px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
</style>
