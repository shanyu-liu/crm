<!-- 发起归档 / 重新归档抽屉：提交即归档（不走审批）。
     字段由「页面字段编排」配置驱动（contract/contract_archive/archive_apply）：
     扫描件只填扫描件附件；原件填归档编号、存放位置、原件数量、是否复印件、未复印原因、备注。
     传入 record 即重新归档：关联合同、归档类型不可改，按原记录回填；
     传入 contract 即从合同详情发起：关联合同锁定为该合同 -->
<template>
  <!-- 会叠加在合同详情抽屉上打开，需挂到 body 下避免被父抽屉遮挡 -->
  <ElDrawer
    v-model="visible"
    :title="isReArchive ? '重新归档' : '发起归档'"
    size="1600px"
    append-to-body
    @closed="handleClosed"
  >
    <DynamicFormRuntime
      ref="runtimeRef"
      menu="contract"
      sub-page="contract_archive"
      sub-module="archive_apply"
      label-width="110px"
      :extra-options="extraOptions"
      :hidden-codes="hiddenCodes"
    >
      <!-- 关联合同：选中后带出归档人；重新归档时只读 -->
      <template #field:contractId="{ value, set }">
        <ElSelect
          fit-input-width
          :model-value="(value as number | null) ?? undefined"
          placeholder="请选择合同"
          filterable
          no-match-text="暂无匹配数据"
          no-data-text="暂无数据"
          :disabled="isReArchive || !!contract"
          style="width: 100%"
          @change="(id: number) => onContractChange(id, set)"
        >
          <ElOption v-for="c in contractChoices" :key="c.id" :label="c.label" :value="c.id" />
        </ElSelect>
      </template>
      <!-- 归档类型：决定显示原件字段还是扫描件附件；重新归档时只读 -->
      <template #field:archiveType="{ value, set }">
        <ElSelect
          :model-value="(value as string) || undefined"
          placeholder="请选择归档类型"
          :disabled="isReArchive"
          style="width: 100%"
          @change="(v: ArchiveType) => onTypeChange(v, set)"
        >
          <ElOption
            v-for="option in extraOptions.archiveType"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </ElSelect>
      </template>
      <!-- 扫描件附件：扫描件必填，可多个，仅 PDF/JPG/JPEG/PNG -->
      <template #label:attachments>
        <span><span class="required-mark">*</span>扫描件附件</span>
      </template>
      <template #field:attachments>
        <ElUpload
          v-model:file-list="attachments"
          :auto-upload="false"
          multiple
          :accept="SCAN_ACCEPT"
          :limit="ARCHIVE_SCAN_MAX_COUNT"
          :on-change="dropInvalid"
          :on-exceed="handleExceed"
        >
          <ElButton>选择扫描件</ElButton>
          <template #tip>
            <FileUploadTip :accept="SCAN_ACCEPT" multiple :max-count="ARCHIVE_SCAN_MAX_COUNT" />
          </template>
        </ElUpload>
      </template>
      <!-- 是否复印件：选「否」时未复印原因必填 -->
      <template #field:copyFlag="{ value, set }">
        <ElSelect
          :model-value="(value as string) || undefined"
          placeholder="请选择是否复印件"
          clearable
          style="width: 100%"
          @change="(v: CopyFlag | '') => onCopyFlagChange(v, set)"
        >
          <ElOption
            v-for="option in extraOptions.copyFlag"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </ElSelect>
      </template>
      <!-- 未复印原因：仅「是否复印件」选「否」时出现，出现即必填 -->
      <template #label:copyReason>
        <span><span class="required-mark">*</span>未复印原因</span>
      </template>
    </DynamicFormRuntime>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, watch, computed, nextTick } from 'vue'
  import type { UploadFile, UploadUserFile } from 'element-plus'
  import { ElMessage } from 'element-plus'
  import { isUploadOversize, uploadOversizeMessage } from '@/utils/uploadFormat'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import {
    applyArchive,
    reArchive,
    type ArchiveRecord,
    type ArchiveType,
    type ArchiveFormPayload,
    type CopyFlag
  } from '@/api/contractFlow'
  import { getContractList, type Contract } from '@/api/contract'
  import { fetchAllPages } from '@/utils/http/pagination'
  import {
    ARCHIVABLE_STATUSES,
    ARCHIVE_SCAN_MAX_COUNT,
    ARCHIVE_SCAN_EXCEED_MESSAGE
  } from '@/config/contractRules'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import { errorText } from '@/utils/errorText'

  defineOptions({ name: 'ArchiveApplyDialog' })

  const props = defineProps<{
    open: boolean
    /** 重新归档的记录；为空即发起归档 */
    record?: ArchiveRecord | null
    /** 从合同详情发起时的当前合同：关联合同锁定为它，不再拉可归档合同列表 */
    contract?: Contract | null
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const ARCHIVE_TYPES: ArchiveType[] = ['原件', '扫描件']
  const COPY_FLAGS: CopyFlag[] = ['是', '否']
  // 扫描件附件格式：仅 PDF/JPG/JPEG/PNG（与服务端校验同口径）
  const SCAN_ACCEPT = '.pdf,.jpg,.jpeg,.png'
  const SCAN_EXT_RE = /\.(pdf|jpe?g|png)$/i
  // 原件专属字段（扫描件下隐藏）与扫描件专属字段（原件下隐藏）
  const ORIGINAL_CODES = ['archiveNo', 'location', 'paperCount', 'copyFlag', 'copyReason', 'remark']
  const SCAN_CODES = ['attachments']

  const visible = ref(false)
  const submitting = ref(false)
  const runtimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()
  const contractOptions = ref<Contract[]>([])
  // 当前所选合同：决定归档类型可选项（已归档的类型不再可选），并带出归档人
  const pickedContract = ref<Contract | null>(null)
  const selectedType = ref<ArchiveType | ''>('')
  const copyFlag = ref<CopyFlag | ''>('')
  const attachments = ref<UploadUserFile[]>([])
  const isReArchive = computed(() => !!props.record)

  // 按归档类型隐藏另一类专属字段；未选类型时两类都不显示
  // 未复印原因仅在「是否复印件」选「否」时出现，默认不展示
  const hiddenCodes = computed(() => {
    if (selectedType.value === '原件') {
      return copyFlag.value === '否' ? SCAN_CODES : [...SCAN_CODES, 'copyReason']
    }
    if (selectedType.value === '扫描件') return ORIGINAL_CODES
    return [...ORIGINAL_CODES, ...SCAN_CODES]
  })

  // 合同下拉：重新归档只列原记录的合同（该合同可能已不在可归档列表里）；从合同详情发起只列当前合同
  const contractChoices = computed(() => {
    const r = props.record
    if (r) return [{ id: r.contractId, label: `${r.contractCode} ${r.contractName}` }]
    const c = props.contract
    if (c) return [{ id: c.id, label: `${c.code} ${c.name}` }]
    return contractOptions.value.map((o) => ({ id: o.id, label: `${o.code} ${o.name}` }))
  })

  // 归档类型只列所选合同尚未归档的类型；重新归档只列原类型
  const extraOptions = computed(() => ({
    archiveType: ARCHIVE_TYPES.filter((t) => {
      if (props.record) return t === props.record.archiveType
      const c = pickedContract.value
      if (!c) return true
      return t === '原件' ? c.archiveOriginal !== '是' : c.archiveScan !== '是'
    }).map((t) => ({ label: t, value: t })),
    copyFlag: COPY_FLAGS.map((v) => ({ label: v, value: v }))
  }))

  // 已生效或已终止、且原件与扫描件至少一项未归档的合同可归档；有在途审批的不列出
  async function loadContracts() {
    try {
      const list = await fetchAllPages((p) =>
        getContractList({ statuses: ARCHIVABLE_STATUSES.join(','), ...p })
      )
      contractOptions.value = list.filter(
        (c) => !c.pendingAction && (c.archiveOriginal !== '是' || c.archiveScan !== '是')
      )
    } catch {
      contractOptions.value = []
    }
  }

  /** 合同选择变化：写回模型、带出归档人，并清掉已不可选的归档类型 */
  function onContractChange(id: number, set: (v: unknown) => void) {
    set(id)
    pickedContract.value = contractOptions.value.find((c) => c.id === id) || null
    runtimeRef.value?.setField('archivistName', pickedContract.value?.archivistName || '')
    const type = selectedType.value
    if (type && !extraOptions.value.archiveType.some((o) => o.value === type)) {
      runtimeRef.value?.setField('archiveType', undefined)
      selectedType.value = ''
    }
  }

  /** 归档类型变化：切换字段显隐，非扫描件时清空已选附件 */
  function onTypeChange(v: ArchiveType, set: (v: unknown) => void) {
    set(v)
    selectedType.value = v
    if (v !== '扫描件') attachments.value = []
    nextTick(() => runtimeRef.value?.clearValidate())
  }

  /** 是否复印件变化：非「否」时未复印原因不适用，一并清空 */
  function onCopyFlagChange(v: CopyFlag | '', set: (v: unknown) => void) {
    set(v || '')
    copyFlag.value = v || ''
    if (v !== '否') runtimeRef.value?.setField('copyReason', '')
  }

  /** 新选入的扫描件格式不符或超过单文件上限：从列表剔除并提示 */
  function dropInvalid(file: UploadFile) {
    if (file.status !== 'ready') return
    let message = ''
    if (!SCAN_EXT_RE.test(file.name)) message = `「${file.name}」格式不支持，仅限 PDF/JPG/JPEG/PNG`
    else if (isUploadOversize(file.size)) message = uploadOversizeMessage(file.name)
    if (!message) return
    ElMessage.error(message)
    attachments.value = attachments.value.filter((f) => f.uid !== file.uid)
  }

  /** 本次选择会使扫描件超过数量上限：上传控件整批不加入，这里给出提示 */
  function handleExceed() {
    ElMessage.warning(ARCHIVE_SCAN_EXCEED_MESSAGE)
  }

  /** 重新归档：按原记录回填表单与附件 */
  function fillFromRecord(r: ArchiveRecord) {
    selectedType.value = r.archiveType
    copyFlag.value = r.copyFlag || ''
    attachments.value = (r.attachments || []).map((name, i) => ({
      name,
      uid: -(i + 1),
      status: 'success'
    }))
    runtimeRef.value?.setModel({
      contractId: r.contractId,
      archiveType: r.archiveType,
      archivistName: r.archivistName || '',
      archiveNo: r.archiveNo || '',
      location: r.location || '',
      paperCount: r.paperCount ?? 1,
      copyFlag: r.copyFlag || '',
      copyReason: r.copyReason || '',
      remark: r.remark || ''
    })
  }

  /** 从合同详情发起：锁定当前合同并带出归档人，归档类型按该合同未归档的类型过滤 */
  function fillFromContract(c: Contract) {
    pickedContract.value = c
    runtimeRef.value?.setField('contractId', c.id)
    runtimeRef.value?.setField('archivistName', c.archivistName || '')
  }

  // 抽屉内容首次打开才渲染，回填放到 nextTick 等表单实例就绪
  watch(
    () => props.open,
    async (val) => {
      visible.value = val
      if (!val) return
      if (!props.record && !props.contract) loadContracts()
      await nextTick()
      // 打开时先清一次：关闭动画未结束就重开时 closed 尚未触发，不先清会残留上次的数据
      handleClosed()
      if (props.record) fillFromRecord(props.record)
      else if (props.contract) fillFromContract(props.contract)
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 读取字段文本值（去首尾空格） */
  function text(key: string) {
    return String(runtimeRef.value?.getValue(key) ?? '').trim()
  }

  /** 按归档类型校验条件必填项，返回提示文案（空串表示通过） */
  function checkTypeFields(type: ArchiveType) {
    if (type === '扫描件') return attachments.value.length ? '' : '请上传扫描件附件'
    if (text('copyFlag') === '否' && !text('copyReason'))
      return '是否复印件为「否」时请填写未复印原因'
    return ''
  }

  /** 按归档类型组装填写内容：扫描件只带附件，原件只带原件登记字段 */
  function buildForm(type: ArchiveType): ArchiveFormPayload {
    if (type === '扫描件') return { attachments: attachments.value.map((f) => f.name) }
    const count = runtimeRef.value?.getValue('paperCount')
    const flag = text('copyFlag') as CopyFlag | ''
    return {
      archiveNo: text('archiveNo'),
      location: text('location'),
      // 留空按 1 份提交：与表格批量导入「留空默认为1」同口径
      paperCount: count == null || count === '' ? 1 : Number(count),
      copyFlag: flag,
      copyReason: flag === '否' ? text('copyReason') : '',
      remark: text('remark')
    }
  }

  async function handleSubmit() {
    const runtime = runtimeRef.value
    if (!runtime || !(await runtime.validate())) return
    const type = runtime.getValue('archiveType') as ArchiveType
    // 发起归档时所选合同有在途审批不可归档；重新归档不带合同信息，在途拦截由服务端校验并返回提示
    const pending = !props.record && pickedContract.value?.pendingAction
    const warning = pending ? `合同${pending}，不能发起归档` : checkTypeFields(type)
    if (warning) {
      ElMessage.warning(warning)
      return
    }
    // await 之前先取定模式，避免提交期间抽屉被关闭重开导致提示文案错位
    const record = props.record
    submitting.value = true
    try {
      // 归档人、合同编号/名称/客户由服务端按 contractId 从合同取，不信任前端冗余值
      const payload = { archiveType: type, ...buildForm(type) }
      if (record) await reArchive(record.id, payload)
      else await applyArchive({ contractId: runtime.getValue('contractId') as number, ...payload })
      ElMessage.success(record ? '重新归档成功' : '归档成功')
      visible.value = false
      emit('success')
    } catch (error: unknown) {
      // 服务端返回明确原因时才提示
      const message = errorText(error, '')
      if (message) ElMessage.error(message)
    } finally {
      submitting.value = false
    }
  }

  /** 清空表单与本地状态；本地显隐状态从重置后的模型同步，字段配了默认值时也不会与模型不一致 */
  function handleClosed() {
    runtimeRef.value?.reset()
    selectedType.value = (runtimeRef.value?.getValue('archiveType') as ArchiveType) || ''
    copyFlag.value = (runtimeRef.value?.getValue('copyFlag') as CopyFlag) || ''
    attachments.value = []
    pickedContract.value = null
  }
</script>

<style scoped>
  .required-mark {
    margin-right: 4px;
    color: var(--el-color-danger);
  }
</style>
