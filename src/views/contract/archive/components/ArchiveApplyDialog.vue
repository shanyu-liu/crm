<!-- 归档申请弹窗：合同生效后发起归档申请，通知档案管理员。
     关联合同/档案管理员/纸质份数/归档说明由「页面字段编排」配置驱动（contract/contract_archive/archive_apply） -->
<template>
  <ElDrawer v-model="visible" title="发起归档申请" size="960px" @closed="handleClosed">
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_archive"
      sub-module="archive_apply"
      label-width="110px"
      :extra-options="extraOptions"
    >
      <!-- 关联合同：合同列表数据源，选中后回填冗余展示字段 -->
      <template #field:contractId="{ value, set }">
        <ElSelect fit-input-width
          :model-value="(value as number | null) ?? undefined"
          placeholder="请选择合同"
          filterable
          style="width: 100%"
          @change="(id: number) => onContractChange(id, set)"
        >
          <ElOption
            v-for="c in contractOptions"
            :key="c.id"
            :label="`${c.code} ${c.name}`"
            :value="c.id"
          />
        </ElSelect>
      </template>
    </DynamicFormRuntime>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch, computed } from 'vue'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { applyArchive } from '@/api/contractFlow'
  import { getContractList, type Contract } from '@/api/contract'

  defineOptions({ name: 'ArchiveApplyDialog' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  // 档案管理员候选：注入给编排引擎的 archivist 下拉
  const ARCHIVISTS = ['档案管理员', '档案管理员-张', '档案管理员-李']
  const extraOptions = computed(() => ({
    archivist: ARCHIVISTS.map((a) => ({ label: a, value: a }))
  }))

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const contractOptions = ref<Contract[]>([])
  // 冗余展示字段：随合同选择带出，便于归档列表直接呈现
  const picked = ref({ contractCode: '', contractName: '', customerName: '' })

  async function loadContracts() {
    try {
      const { data } = await getContractList({ page: 1, pageSize: 200 })
      contractOptions.value = data?.list || []
    } catch {
      contractOptions.value = []
    }
  }

  /** 合同选择变化：写回模型并同步冗余展示字段 */
  function onContractChange(id: number, set: (v: unknown) => void) {
    set(id)
    const target = contractOptions.value.find((c) => c.id === id)
    picked.value = {
      contractCode: target?.code || '',
      contractName: target?.name || '',
      customerName: target?.customerName || ''
    }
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
    const runtime = runtimeRef.value
    if (!runtime) return
    if (!(await runtime.validate())) return
    submitting.value = true
    try {
      const model = runtime.getModel()
      await applyArchive({
        contractId: model.contractId as number,
        archivist: model.archivist as string,
        applyNote: (model.applyNote as string) || undefined,
        paperCount: model.paperCount as number,
        // 冗余展示字段，便于归档列表直接呈现
        contractCode: picked.value.contractCode,
        contractName: picked.value.contractName,
        customerName: picked.value.customerName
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
    runtimeRef.value?.setModel({
      contractId: undefined,
      archivist: '',
      paperCount: 1,
      applyNote: ''
    })
    picked.value = { contractCode: '', contractName: '', customerName: '' }
  }
</script>
