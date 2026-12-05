<!-- 归档申请弹窗：合同生效后按原件/扫描件分别发起归档审批。
     关联合同/归档类型/档案管理员/纸质份数/归档说明由「页面字段编排」配置驱动（contract/contract_archive/archive_apply） -->
<template>
  <ElDrawer v-model="visible" title="发起归档申请" size="1600px" @closed="handleClosed">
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
        <ElSelect
          fit-input-width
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
      <template #field:archiveType="{ value, set }">
        <ElSelect :model-value="value as string" placeholder="请选择归档类型" @change="(v: string) => { set(v); selectedType = v; if (v !== '扫描件') attachments = [] }">
          <ElOption v-for="option in extraOptions.archiveType" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
      </template>
      <template #after-fields>
        <ElFormItem v-if="selectedType === '扫描件'" label="扫描件附件" required>
          <ElUpload
            v-model:file-list="attachments"
            :auto-upload="false"
            multiple
            accept=".pdf,.png,.jpg,.jpeg"
            :limit="20"
          >
            <ElButton>选择扫描件</ElButton>
            <template #tip><FileUploadTip accept=".pdf,.png,.jpg,.jpeg" multiple /></template>
          </ElUpload>
        </ElFormItem>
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
  import type { UploadUserFile } from 'element-plus'
  import { ElMessage } from 'element-plus'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import { applyArchive } from '@/api/contractFlow'
  import { getContractList, type Contract } from '@/api/contract'
  import { getUserList } from '@/api/organization'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { EFFECTIVE_STATUSES } from '@/config/contractRules'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'

  defineOptions({ name: 'ArchiveApplyDialog' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  // 档案管理员候选：启用人员（注入给编排引擎的 archivist 下拉）。
  // 选项值用人员编号（字段是文本型故转字符串）、标签带工号：按姓名反查编号在同名时会派错人
  const archivists = ref<{ id: number; name: string; code?: string }[]>([])
  async function loadArchivists() {
    try {
      archivists.value = await fetchAllPages((p) => getUserList({ status: 1, ...p }))
    } catch {
      archivists.value = []
    }
  }
  const ARCHIVE_TYPES = ['原件', '扫描件'] as const

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const contractOptions = ref<Contract[]>([])
  // 当前所选合同：决定归档类型可选项（已归档的类型不再可选）
  const pickedContract = ref<Contract | null>(null)
  const selectedType = ref('')
  const attachments = ref<UploadUserFile[]>([])

  // 归档类型只列所选合同尚未归档的类型；未选合同时两项都列
  const extraOptions = computed(() => ({
    archivist: archivists.value.map((u) => ({
      label: u.code ? `${u.name}（${u.code}）` : u.name,
      value: String(u.id)
    })),
    archiveType: ARCHIVE_TYPES.filter((t) => {
      const c = pickedContract.value
      if (!c) return true
      return t === '原件' ? c.archiveOriginal !== '是' : c.archiveScan !== '是'
    }).map((t) => ({ label: t, value: t }))
  }))

  // 只有已生效（审批通过/扫描件已归档）的合同可归档，且原件与扫描件至少一项未归档
  async function loadContracts() {
    try {
      const list = await fetchAllPages((p) =>
        getContractList({ statuses: EFFECTIVE_STATUSES.join(','), ...p })
      )
      contractOptions.value = list.filter(
        (c) => c.archiveOriginal !== '是' || c.archiveScan !== '是'
      )
    } catch {
      contractOptions.value = []
    }
  }

  /** 合同选择变化：写回模型，并清掉已不可选的归档类型 */
  function onContractChange(id: number, set: (v: unknown) => void) {
    set(id)
    pickedContract.value = contractOptions.value.find((c) => c.id === id) || null
    const type = runtimeRef.value?.getModel().archiveType
    if (type && !extraOptions.value.archiveType.some((o) => o.value === type)) {
      runtimeRef.value?.setField('archiveType', undefined)
    }
  }

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) {
        loadContracts()
        loadArchivists()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    const runtime = runtimeRef.value
    if (!runtime) return
    if (!(await runtime.validate())) return
    if (modelArchiveType(runtime.getModel()) === '扫描件' && !attachments.value.length) {
      ElMessage.warning('请上传扫描件附件')
      return
    }
    submitting.value = true
    try {
      const model = runtime.getModel()
      // 合同编号/名称/客户由服务端按 contractId 从合同取，不信任前端冗余值
      await applyArchive({
        contractId: model.contractId as number,
        archiveType: model.archiveType as string,
        // 姓名由服务端按编号取档案，这里只传编号；archivist 保留参数位
        archivist: archivists.value.find((u) => String(u.id) === model.archivist)?.name || '',
        archivistId: model.archivist ? Number(model.archivist) : undefined,
        applyNote: (model.applyNote as string) || undefined,
        paperCount: model.paperCount as number,
        attachments: attachments.value.map((file) => file.name)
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
      archiveType: undefined,
      archivist: '',
      paperCount: 1,
      applyNote: ''
    })
    selectedType.value = ''
    attachments.value = []
    pickedContract.value = null
  }

  function modelArchiveType(model: Record<string, unknown>) {
    return String(model.archiveType || '')
  }
</script>
