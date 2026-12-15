<!-- 批量归档对话框：与批量起拟同一交互（上传 → 匹配预览与确认 → 完成） -->
<!-- 扫描件按文件名识别合同编号、原件按导入表格登记，确认后逐条提交即归档（不走审批，归档人取各合同自身的归档人） -->
<template>
  <ElDialog
    v-model="visible"
    title="批量归档"
    width="900px"
    top="6vh"
    append-to-body
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <!-- 步骤条：上传 → 预览确认 → 完成 -->
    <ElSteps :active="step" align-center finish-status="success" class="import-steps">
      <ElStep title="上传文件" />
      <ElStep title="匹配预览与确认" />
      <ElStep title="提交完成" />
    </ElSteps>

    <!-- 第 1 步：选择扫描件（只取文件名做识别，不自动上传） -->
    <div v-if="step === 0" class="step-body">
      <ElRadioGroup v-model="archiveType" class="archive-type-picker" @change="clearBatchSelection">
        <ElRadioButton value="扫描件">扫描件</ElRadioButton>
        <ElRadioButton value="原件">原件</ElRadioButton>
      </ElRadioGroup>
      <ElAlert type="info" :closable="false" show-icon class="tip-alert">
        <template #title>
          {{
            archiveType === '扫描件'
              ? '扫描件文件名需包含合同编号，系统按文件名匹配合同'
              : '上传原件归档表格，表头需包含合同编号，可选合同名称、归档编号、存放位置、原件数量、是否复印件、未复印原因、备注'
          }}
        </template>
      </ElAlert>
      <ElButton
        v-if="archiveType === '原件'"
        :icon="Download"
        class="template-button"
        @click="downloadOriginalTemplate"
      >
        下载导入模板
      </ElButton>
      <ElUpload
        drag
        :multiple="archiveType === '扫描件'"
        :auto-upload="false"
        :file-list="fileList"
        :on-change="handleFileChange"
        :on-remove="handleFileRemove"
        :accept="archiveType === '扫描件' ? '.pdf,.png,.jpg,.jpeg' : '.xls,.xlsx'"
      >
        <ElIcon class="upload-icon"><UploadFilled /></ElIcon>
        <div class="upload-text"
          >将{{ archiveType === '扫描件' ? '扫描件' : '归档表格' }}拖到此处，或<em
            >点击选择文件</em
          ></div
        >
        <template #tip>
          <FileUploadTip
            :accept="archiveType === '扫描件' ? '.pdf,.png,.jpg,.jpeg' : '.xls,.xlsx'"
            :multiple="archiveType === '扫描件'"
          />
        </template>
      </ElUpload>
    </div>

    <!-- 第 2 步：匹配结果预览（成功 / 失败 双 Tab） -->
    <div v-else-if="step === 1 && result" class="step-body">
      <div class="summary-bar">
        <ElTag type="success" size="large">匹配成功 {{ result.items.length }} 份</ElTag>
        <ElTag v-if="result.failures.length" type="danger" size="large">
          匹配失败 {{ result.failures.length }} 份
        </ElTag>
        <ElButton link type="primary" @click="backToUpload">重新上传</ElButton>
      </div>
      <ElTabs v-model="previewTab">
        <ElTabPane :label="`匹配成功（${result.items.length}）`" name="valid">
          <ElTable :data="result.items" border stripe height="320" empty-text="无匹配成功数据">
            <ElTableColumn type="index" label="序号" width="60" align="center" />
            <ElTableColumn
              prop="fileName"
              :label="sourceLabel"
              min-width="240"
              align="center"
              show-overflow-tooltip
            />
            <ElTableColumn prop="contractCode" label="合同编号" width="200" align="center" />
            <ElTableColumn
              prop="contractName"
              label="合同名称"
              min-width="240"
              align="center"
              show-overflow-tooltip
            />
          </ElTable>
        </ElTabPane>
        <ElTabPane name="invalid">
          <template #label>
            <span :class="{ 'invalid-tab': result.failures.length }">
              匹配失败（{{ result.failures.length }}）
            </span>
          </template>
          <div class="invalid-toolbar">
            <ElButton
              size="small"
              :icon="Download"
              :disabled="!result.failures.length"
              @click="exportMatchFailures"
            >
              导出失败明细
            </ElButton>
            <span class="invalid-hint">
              {{
                archiveType === '扫描件'
                  ? '失败的扫描件不会提交，请修正文件名后重新上传或人工处理'
                  : '失败的表格行不会提交，请修正表格后重新上传或人工处理'
              }}
            </span>
          </div>
          <ElTable :data="result.failures" border stripe height="290" empty-text="无失败数据">
            <ElTableColumn type="index" label="序号" width="60" align="center" />
            <ElTableColumn
              prop="fileName"
              :label="sourceLabel"
              min-width="240"
              align="center"
              show-overflow-tooltip
            />
            <ElTableColumn label="失败原因" min-width="240" align="center">
              <template #default="{ row }">
                <span class="error-text">{{ row.reason }}</span>
              </template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>
      </ElTabs>
    </div>

    <!-- 第 3 步：提交完成（逐份提交，单份失败不阻断其余） -->
    <div v-else class="step-body">
      <ElResult
        :icon="submitFailures.length ? 'warning' : 'success'"
        :title="submitFailures.length ? '提交完成（部分失败）' : '提交完成'"
        :sub-title="`成功 ${submittedCount} 份，失败 ${submitFailures.length} 份；成功的已完成归档`"
      />
      <template v-if="submitFailures.length">
        <div class="invalid-toolbar">
          <ElButton size="small" :icon="Download" @click="exportSubmitFailures">
            导出失败明细
          </ElButton>
        </div>
        <ElTable :data="submitFailures" border stripe height="240">
          <ElTableColumn type="index" label="序号" width="60" align="center" />
          <ElTableColumn
            prop="fileName"
            :label="sourceLabel"
            min-width="200"
            align="center"
            show-overflow-tooltip
          />
          <ElTableColumn prop="contractCode" label="合同编号" width="180" align="center" />
          <ElTableColumn
            prop="contractName"
            label="合同名称"
            min-width="200"
            align="center"
            show-overflow-tooltip
          />
          <!-- 失败原因统一放最后一列，与匹配失败列表、失败明细导出一致 -->
          <ElTableColumn label="失败原因" min-width="200" align="center" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="error-text">{{ row.reason }}</span>
            </template>
          </ElTableColumn>
        </ElTable>
      </template>
    </div>

    <template #footer>
      <template v-if="step === 0">
        <ElButton @click="visible = false">取消</ElButton>
        <ElButton
          type="primary"
          :loading="loading"
          :disabled="!fileList.length"
          @click="handleRecognize"
        >
          识别匹配
        </ElButton>
      </template>
      <template v-else-if="step === 1">
        <ElButton @click="backToUpload">上一步</ElButton>
        <ElButton
          type="primary"
          :loading="loading"
          :disabled="!result?.items.length"
          @click="handleConfirm"
        >
          {{
            loading && submitProgress ? submitProgress : `确认归档 ${result?.items.length || 0} 份`
          }}
        </ElButton>
      </template>
      <template v-else>
        <ElButton type="primary" @click="visible = false">完成</ElButton>
      </template>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { ElMessage, type UploadFile, type UploadFiles } from 'element-plus'
  import { UploadFilled, Download } from '@element-plus/icons-vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import { isUploadOversize, uploadOversizeMessage } from '@/utils/uploadFormat'
  import { batchRecognize, batchArchive } from '@/api/contractFlow'
  import { fetchAllPages } from '@/utils/http/pagination'
  import { mapWithConcurrency } from '@/composables/useExcelExport'
  import { exportRowsToExcel, type ExportColumn } from '@/utils/exportExcel'
  import { reportExportAudit } from '@/utils/auditReport'
  import { getContractList } from '@/api/contract'
  import { ARCHIVABLE_STATUSES } from '@/config/contractRules'
  import {
    downloadOriginalTemplate,
    readOriginalSheet,
    parseOriginalRows,
    toBatchEntry,
    type MatchedItem,
    type PreviewResult
  } from './originalSheet'

  type SubmitFailure = MatchedItem & { reason: string }

  // 逐份提交的并发数：与批量起拟同口径，避免一次性打满请求
  const SUBMIT_CONCURRENCY = 5

  defineOptions({ name: 'BatchArchiveDialog' })

  const props = defineProps<{ open: boolean }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  const visible = ref(false)
  const archiveType = ref<'扫描件' | '原件'>('扫描件')
  // 来源列名：扫描件按文件、原件按表格行，页面与导出共用
  const sourceLabel = computed(() => (archiveType.value === '扫描件' ? '扫描件' : '表格行'))
  const loading = ref(false)
  // 步骤：0 上传 / 1 预览确认 / 2 完成
  const step = ref(0)
  const previewTab = ref<'valid' | 'invalid'>('valid')
  const fileList = ref<UploadFile[]>([])
  const result = ref<PreviewResult | null>(null)
  const submittedCount = ref(0)
  const submitFailures = ref<SubmitFailure[]>([])
  const submitProgress = ref('')
  watch(
    () => props.open,
    (val) => {
      visible.value = val
      if (val) {
        resetAll()
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  /** 选择文件：超过单文件上限的剔除；同名文件只保留一份，避免同一份扫描件重复识别 */
  function handleFileChange(file: UploadFile, files: UploadFiles) {
    if (file.status === 'ready' && isUploadOversize(file.size)) {
      ElMessage.error(uploadOversizeMessage(file.name))
      files = files.filter((f) => f.uid !== file.uid)
    }
    // 原件只解析一份表格：再次选择时以最后选的为准，避免多出的文件在提交时被静默忽略
    if (archiveType.value === '原件' && files.length > 1) files = files.slice(-1)
    // 每次按文件名整体去重（保留首个）：同批多选时上次剔除结果可能尚未回传到 ElUpload
    const seen = new Set<string>()
    const unique = files.filter((f) => !seen.has(f.name) && !!seen.add(f.name))
    if (unique.length < files.length) ElMessage.warning(`已选择同名文件：${file.name}`)
    fileList.value = unique
  }

  function handleFileRemove(_file: UploadFile, files: UploadFiles) {
    fileList.value = [...files]
  }

  /** 识别匹配：只返回识别与匹配结果，不落库；成功后进入预览步骤 */
  async function handleRecognize() {
    const fileNames = [...new Set(fileList.value.map((f) => f.name.trim()).filter(Boolean))]
    if (!fileNames.length) return
    loading.value = true
    try {
      if (archiveType.value === '原件') {
        await recognizeOriginalSheet()
        return
      }
      const { data } = await batchRecognize({ fileNames })
      if (!data) throw new Error('识别匹配失败')
      result.value = data
      // 有失败数据时默认切到失败页，让用户第一眼看到问题
      previewTab.value = data.failures.length ? 'invalid' : 'valid'
      step.value = 1
    } catch (error: any) {
      ElMessage.error(error?.message || '识别匹配失败')
    } finally {
      loading.value = false
    }
  }

  /** 原件：读取归档表格，按合同编号匹配可归档合同并校验原件登记字段（解析见 originalSheet.ts） */
  async function recognizeOriginalSheet() {
    const file = fileList.value[0]?.raw
    if (!file) throw new Error('请选择归档表格')
    const { headers, rows, firstDataRow } = await readOriginalSheet(file)
    const contracts = await fetchAllPages((page) =>
      getContractList({ statuses: ARCHIVABLE_STATUSES.join(','), ...page })
    )
    const data = parseOriginalRows(headers, rows, contracts, firstDataRow)
    result.value = data
    previewTab.value = data.failures.length ? 'invalid' : 'valid'
    step.value = 1
  }

  /** 对匹配成功的合同逐份提交即归档（归档人取各合同自身的归档人），失败的进提交失败明细 */
  async function handleConfirm() {
    const items = result.value?.items || []
    if (!items.length) return
    loading.value = true
    submitProgress.value = ''
    const failures: { index: number; row: SubmitFailure }[] = []
    let okCount = 0
    try {
      // 逐份提交：单份失败（如识别后合同状态已变）不阻断其余，与批量起拟逐行提交同口径
      await mapWithConcurrency(
        items,
        SUBMIT_CONCURRENCY,
        async (item, index) => {
          try {
            await batchArchive({
              archiveType: archiveType.value,
              items: [toBatchEntry(archiveType.value, item)]
            })
            okCount++
          } catch (error: unknown) {
            const reason = (error instanceof Error && error.message) || '提交失败'
            failures.push({ index, row: { ...item, reason } })
          }
        },
        (done) => {
          submitProgress.value = `正在提交 ${done}/${items.length}`
        }
      )
      // 并发完成顺序不定，按匹配列表原顺序展示失败明细
      submitFailures.value = failures.sort((a, b) => a.index - b.index).map((f) => f.row)
      submittedCount.value = okCount
      if (!failures.length) ElMessage.success(`已完成 ${okCount} 份${archiveType.value}归档`)
      else ElMessage.warning(`提交完成：成功 ${okCount} 份，失败 ${failures.length} 份`)
      step.value = 2
      if (okCount) emit('success')
    } finally {
      loading.value = false
      submitProgress.value = ''
    }
  }

  /** 导出失败明细：列 = 表格展示列 + 失败原因，并记导出日志 */
  function exportFailures(name: string, columns: ExportColumn[], rows: Record<string, unknown>[]) {
    if (!rows.length) {
      ElMessage.warning('没有失败数据可导出')
      return
    }
    exportRowsToExcel(name, columns, rows)
    reportExportAudit(name, [{ name: '失败明细', columns, rows }])
  }

  // 匹配失败：识别阶段未匹配上的扫描件文件或原件表格行
  function exportMatchFailures() {
    exportFailures(
      '批量归档匹配失败明细',
      [
        // 导出列名随归档类型切换，与页面列名一致
        { prop: 'fileName', label: sourceLabel.value },
        { prop: 'reason', label: '失败原因' }
      ],
      result.value?.failures || []
    )
  }

  // 提交失败：匹配成功但提交归档时被服务端拒绝的扫描件或原件
  function exportSubmitFailures() {
    exportFailures(
      '批量归档提交失败明细',
      [
        { prop: 'fileName', label: sourceLabel.value },
        { prop: 'contractCode', label: '合同编号' },
        { prop: 'contractName', label: '合同名称' },
        { prop: 'reason', label: '失败原因' }
      ],
      submitFailures.value
    )
  }

  /** 返回上传步骤：清空文件与匹配结果 */
  function backToUpload() {
    fileList.value = []
    result.value = null
    step.value = 0
  }

  function clearBatchSelection() {
    backToUpload()
  }

  function resetAll() {
    backToUpload()
    archiveType.value = '扫描件'
    previewTab.value = 'valid'
    submittedCount.value = 0
    submitFailures.value = []
  }

  // 关闭后重置全部状态，避免下次打开残留
  function handleClosed() {
    resetAll()
  }
</script>

<!-- 样式与通用 ImportDialog 一致，保证两处批量交互观感相同 -->
<style lang="scss" scoped>
  .import-steps {
    margin-bottom: 20px;
  }

  .step-body {
    min-height: 300px;
  }

  .tip-alert {
    margin-bottom: 16px;
  }

  .upload-icon {
    font-size: 48px;
    color: var(--el-text-color-placeholder);
  }

  .upload-text {
    margin-top: 8px;
    font-size: 14px;
    color: var(--el-text-color-regular);

    em {
      font-style: normal;
      color: var(--el-color-primary);
    }
  }

  .summary-bar {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: 12px;
  }

  .invalid-tab {
    color: var(--el-color-danger);
  }

  .invalid-toolbar {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: 10px;

    .invalid-hint {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  .error-text {
    color: var(--el-color-danger);
  }
</style>
