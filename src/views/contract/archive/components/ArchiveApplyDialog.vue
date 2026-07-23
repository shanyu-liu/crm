<!-- 归档申请弹窗：合同生效后发起归档申请，通知档案管理员 -->
<template>
  <ElDialog v-model="visible" title="发起归档申请" width="560px" @closed="handleClosed">
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="110px">
      <ElFormItem label="关联合同" prop="contractId">
        <ElSelect
          v-model="form.contractId"
          placeholder="请选择合同"
          filterable
          style="width: 100%"
          @change="onContractChange"
        >
          <ElOption
            v-for="c in contractOptions"
            :key="c.id"
            :label="`${c.code} ${c.name}`"
            :value="c.id"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="档案管理员" prop="archivist">
        <ElSelect v-model="form.archivist" placeholder="请选择档案管理员" style="width: 100%">
          <ElOption v-for="a in ARCHIVISTS" :key="a" :label="a" :value="a" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="纸质合同份数" prop="paperCount">
        <ElInputNumber v-model="form.paperCount" :min="1" :max="99" style="width: 100%" />
      </ElFormItem>
      <ElFormItem label="归档说明">
        <ElInput
          v-model="form.applyNote"
          type="textarea"
          :rows="3"
          maxlength="500"
          placeholder="选填归档说明"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, reactive, watch } from 'vue'
  import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
  import { applyArchive } from '@/api/contractFlow'
  import { getContractList, type Contract } from '@/api/contract'

  defineOptions({ name: 'ArchiveApplyDialog' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const ARCHIVISTS = ['档案管理员', '档案管理员-张', '档案管理员-李']

  const visible = ref(false)
  const submitting = ref(false)
  const formRef = ref<FormInstance>()
  const contractOptions = ref<Contract[]>([])

  const initialForm = () => ({
    contractId: undefined as number | undefined,
    contractCode: '',
    contractName: '',
    customerName: '',
    archivist: '',
    paperCount: 1,
    applyNote: ''
  })
  const form = reactive(initialForm())

  const rules: FormRules = {
    contractId: [{ required: true, message: '请选择关联合同', trigger: 'change' }],
    archivist: [{ required: true, message: '请选择档案管理员', trigger: 'change' }],
    paperCount: [{ required: true, message: '请输入纸质合同份数', trigger: 'blur' }]
  }

  async function loadContracts() {
    try {
      const { data } = await getContractList({ page: 1, pageSize: 200 })
      contractOptions.value = data?.list || []
    } catch {
      contractOptions.value = []
    }
  }

  function onContractChange(id: number) {
    const target = contractOptions.value.find((c) => c.id === id)
    form.contractCode = target?.code || ''
    form.contractName = target?.name || ''
    form.customerName = target?.customerName || ''
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) loadContracts()
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitting.value = true
      await applyArchive({
        contractId: form.contractId!,
        archivist: form.archivist,
        applyNote: form.applyNote || undefined,
        paperCount: form.paperCount,
        // 冗余展示字段，便于归档列表直接呈现
        contractCode: form.contractCode,
        contractName: form.contractName,
        customerName: form.customerName
      })
      ElMessage.success('归档申请已提交')
      visible.value = false
      emit('success')
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function handleClosed() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }
</script>
