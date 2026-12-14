<!-- 通用批量导入对话框：下载模板 → 上传解析 → 成功/失败分离预览 → 二次确认提交 -->
<!-- 接收字段定义与单条提交函数，内部用 useExcelImport 驱动全流程；提交成功后 emit success -->
<template>
  <ElDialog
    :model-value="modelValue"
    :title="`批量导入${objectName}`"
    width="900px"
    top="6vh"
    append-to-body
    :close-on-click-modal="false"
    :show-close="!busy"
    :close-on-press-escape="!busy"
    :before-close="beforeClose"
    @update:model-value="handleVisibleChange"
    @closed="handleClosed"
  >
    <!-- 步骤条：上传 → 预览确认 → 完成 -->
    <ElSteps :active="step" align-center finish-status="success" class="import-steps">
      <ElStep title="下载模板并上传" />
      <ElStep title="校验预览与确认" />
      <ElStep title="导入完成" />
    </ElSteps>

    <!-- 第 1 步：模板下载 + 文件上传 -->
    <div v-if="step === 0" class="step-body">
      <ElAlert type="info" :closable="false" show-icon class="tip-alert">
        <template #title>
          请先下载模板，按「填写说明」页要求填写后上传。带 *
          为必填项，下拉字段请从单元格下拉中选择。
        </template>
      </ElAlert>
      <div class="upload-actions">
        <ElButton :icon="Download" @click="handleDownload">下载导入模板</ElButton>
      </div>
      <ElUpload
        drag
        :auto-upload="false"
        :show-file-list="false"
        :accept="ACCEPT"
        :disabled="parsing"
        :on-change="handleFileChange"
      >
        <ElIcon class="upload-icon"><UploadFilled /></ElIcon>
        <div class="upload-text">将填写好的 Excel 拖到此处，或<em>点击选择文件</em></div>
        <template #tip>
          <div class="upload-hint">仅支持xlsx、xls格式</div>
        </template>
      </ElUpload>
      <div v-if="parsing" class="parsing-tip"
        ><ElIcon class="is-loading"><Loading /></ElIcon> 正在解析校验…</div
      >
    </div>

    <!-- 第 2 步：校验结果预览（成功 / 失败 双 Tab） -->
    <div v-else-if="step === 1" class="step-body">
      <div class="summary-bar">
        <ElTag type="success" size="large">校验通过 {{ validRows.length }} 条</ElTag>
        <ElTag v-if="invalidRows.length" type="danger" size="large">
          校验失败 {{ invalidRows.length }} 行，共 {{ invalidIssues.length }} 项问题
        </ElTag>
        <ElButton link type="primary" :disabled="busy" @click="backToUpload">重新上传</ElButton>
      </div>
      <ElTabs v-model="previewTab">
        <ElTabPane :label="`校验通过（${validRows.length}）`" name="valid">
          <ElTable :data="validRows" border stripe height="360" empty-text="无通过数据">
            <!-- 行号取 Excel 数据行号（row.index），不用 type=index：那是筛选后列表内序号 -->
            <ElTableColumn prop="index" label="行号" width="60" align="center" />
            <ElTableColumn
              v-for="f in fields"
              :key="f.prop"
              :prop="`raw.${f.label}`"
              :label="f.label"
              min-width="130"
              align="center"
              show-overflow-tooltip
            >
              <template #default="{ row }">{{ row.raw[f.label] || '-' }}</template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>
        <ElTabPane name="invalid">
          <template #label>
            <span :class="{ 'invalid-tab': invalidRows.length }">
              校验失败（{{ invalidRows.length }}）
            </span>
          </template>
          <div class="invalid-toolbar">
            <ElButton
              size="small"
              :icon="Download"
              :disabled="!invalidRows.length"
              @click="handleExportInvalid"
            >
              导出失败明细
            </ElButton>
            <span class="invalid-hint">失败数据不会提交，请修正后重新上传</span>
          </div>
          <ElTable :data="invalidIssues" border stripe height="320" empty-text="无失败数据">
            <ElTableColumn type="expand" width="42">
              <template #default="{ row }">
                <div class="issue-context">
                  <span v-for="field in fields" :key="field.prop">
                    <strong>{{ field.label }}</strong>
                    {{ row.raw[field.label] || '（空）' }}
                  </span>
                </div>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="index" label="Excel 行号" width="100" align="center" />
            <ElTableColumn prop="field" label="问题字段" width="150" align="center" />
            <ElTableColumn prop="value" label="单元格内容" min-width="160" show-overflow-tooltip>
              <template #default="{ row }">
                <span :class="{ 'error-text': !row.value }">{{ row.value || '（空）' }}</span>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="message" label="问题说明" min-width="260" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="error-text">{{ row.message }}</span>
              </template>
            </ElTableColumn>
          </ElTable>
        </ElTabPane>
      </ElTabs>
    </div>

    <!-- 第 3 步：导入完成结果 -->
    <div v-else class="step-body">
      <ElResult
        :icon="failureCount ? 'warning' : 'success'"
        :title="failureCount ? '导入完成（部分失败）' : '导入完成'"
        :sub-title="`成功 ${submitOkCount} 条，${approvalCount ? `已提交审批 ${approvalCount} 条，` : ''}失败 ${failureCount} 条`"
      />
      <div v-if="failureCount" class="invalid-toolbar result-toolbar">
        <ElButton size="small" :icon="Download" @click="exportFailures">
          下载失败明细 Excel
        </ElButton>
        <span class="invalid-hint">包含校验失败和提交失败的行、字段、原值及原因</span>
      </div>
      <ElTable
        v-if="failedResults.length"
        :data="failedResults"
        border
        stripe
        height="240"
        class="result-table"
      >
        <ElTableColumn type="index" label="序号" width="60" align="center" />
        <ElTableColumn
          prop="message"
          label="失败原因"
          min-width="200"
          align="center"
          show-overflow-tooltip
        />
        <ElTableColumn
          v-for="f in fields"
          :key="f.prop"
          :label="f.label"
          min-width="120"
          align="center"
          show-overflow-tooltip
        >
          <template #default="{ row }">{{ row.raw[f.label] || '-' }}</template>
        </ElTableColumn>
      </ElTable>
    </div>

    <template #footer>
      <template v-if="step === 0">
        <ElButton :disabled="busy" @click="handleVisibleChange(false)">取消</ElButton>
      </template>
      <template v-else-if="step === 1">
        <ElButton :disabled="busy" @click="backToUpload">上一步</ElButton>
        <ElButton
          type="primary"
          :loading="submitting"
          :disabled="busy || !validRows.length"
          @click="handleSubmit"
        >
          {{ submitting ? submitProgress || '提交中…' : `确认导入 ${validRows.length} 条` }}
        </ElButton>
      </template>
      <template v-else>
        <ElButton type="primary" @click="handleVisibleChange(false)">完成</ElButton>
      </template>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { ref, computed, watch } from 'vue'
  import { ElMessage, type UploadFile } from 'element-plus'
  import { Download, UploadFilled, Loading } from '@element-plus/icons-vue'
  import { useExcelImport, type UseExcelImportOptions } from '@/composables/useExcelImport'

  defineOptions({ name: 'ImportDialog' })

  // 复用 useExcelImport 的配置：字段定义 + 提交/富化函数由各业务页传入
  const props = defineProps<
    {
      modelValue: boolean
    } & UseExcelImportOptions
  >()
  const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    // 导入结束（哪怕部分失败）通知父级刷新列表，携带成功条数
    (e: 'success', okCount: number): void
  }>()

  const ACCEPT = '.xlsx,.xls'
  // 步骤：0 上传 / 1 预览确认 / 2 完成
  const step = ref(0)
  const previewTab = ref<'valid' | 'invalid'>('valid')

  const {
    validRows,
    invalidRows,
    parsing,
    submitting,
    submitProgress,
    submitResults,
    downloadTemplate,
    parseAndValidate,
    submit,
    exportInvalid,
    exportFailures,
    reset
  } = useExcelImport({
    objectName: props.objectName,
    fields: props.fields,
    notice: props.notice,
    enrich: props.enrich,
    submitRow: props.submitRow,
    batchSize: props.batchSize,
    preload: props.preload,
    beforeSubmit: props.beforeSubmit
  })

  const busy = computed(() => parsing.value || submitting.value)
  // 成功只计直接入库的行；转为提交审批的行单独计数
  const submitOkCount = computed(
    () => submitResults.value.filter((r) => r.success && !r.approval).length
  )
  const approvalCount = computed(() => submitResults.value.filter((r) => r.approval).length)
  const failedResults = computed(() => submitResults.value.filter((r) => !r.success))
  const failureCount = computed(() => invalidRows.value.length + failedResults.value.length)
  const invalidIssues = computed(() =>
    invalidRows.value.flatMap((row) =>
      row.issues.map((issue) => ({ index: row.index, raw: row.raw, ...issue }))
    )
  )

  /** 下载模板 */
  function handleDownload() {
    downloadTemplate()
  }

  /** 选择文件后解析校验，成功则进入预览步骤 */
  async function handleFileChange(file: UploadFile) {
    if (!file.raw) return
    const ok = await parseAndValidate(file.raw)
    if (ok) {
      // 有失败数据时默认切到失败页，让用户第一眼看到问题
      previewTab.value = invalidRows.value.length ? 'invalid' : 'valid'
      step.value = 1
    }
  }

  /** 二次确认提交 */
  async function handleSubmit() {
    if (busy.value) return
    if (!validRows.value.length) {
      ElMessage.warning('没有可提交的有效数据')
      return
    }
    const okCount = await submit()
    step.value = 2
    emit('success', okCount)
  }

  function handleExportInvalid() {
    exportInvalid()
  }

  /** 返回上传步骤并清空已解析数据 */
  function backToUpload() {
    if (busy.value) return
    reset()
    step.value = 0
  }

  function beforeClose(done: () => void) {
    if (!busy.value) done()
  }

  function handleVisibleChange(value: boolean) {
    if (!value && busy.value) return
    emit('update:modelValue', value)
  }

  /** 对话框关闭后重置全部状态，避免下次打开残留 */
  function handleClosed() {
    reset()
    step.value = 0
    previewTab.value = 'valid'
  }

  // 每次打开对话框时回到第 1 步
  watch(
    () => props.modelValue,
    (val) => {
      if (val) {
        reset()
        step.value = 0
      }
    }
  )
</script>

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

  .upload-actions {
    margin-bottom: 12px;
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

  .upload-hint {
    margin-top: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .parsing-tip {
    margin-top: 16px;
    font-size: 14px;
    color: var(--el-color-primary);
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

  .issue-context {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px 20px;
    padding: 8px 28px;

    strong {
      margin-right: 6px;
      color: var(--el-text-color-secondary);
    }
  }

  .result-table {
    margin-top: 16px;
  }
</style>
