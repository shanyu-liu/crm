<!-- 投标结果登记/编辑弹窗：登记或修改中标/未中标结果、排名、得分、说明 -->
<template>
  <ElDrawer
    v-model="visible"
    :title="isEditing ? '编辑开标结果' : '登记开标结果'"
    class="bidding-result-drawer"
    size="1600px"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="formRules" label-position="top" class="result-form">
      <section class="result-section">
        <div class="section-heading">
          <h3>结果信息</h3>
          <span>登记开标结论及我司投标情况</span>
        </div>
        <ElRow :gutter="20">
          <ElCol :xs="24" :sm="12" :md="8">
            <ElFormItem label="开标结果" prop="result">
              <ElSelect
                fit-input-width
                filterable
                v-model="form.result"
                placeholder="请选择开标结果"
                style="width: 100%"
              >
                <ElOption label="中标" :value="1" />
                <ElOption label="未中标" :value="2" />
                <ElOption label="流标" :value="3" />
                <ElOption label="废标" :value="4" />
              </ElSelect>
            </ElFormItem>
          </ElCol>
          <ElCol :xs="24" :sm="12" :md="8">
            <!-- 中标标段：自由填写，一个项目可登记多条结果，按标段区分 -->
            <ElFormItem label="中标标段">
              <ElInput v-model="form.winSection" maxlength="100" placeholder="请输入中标标段" />
            </ElFormItem>
          </ElCol>
          <ElCol :xs="24" :sm="12" :md="8">
            <ElFormItem label="中标单位">
              <ElInput v-model="form.winnerUnit" maxlength="100" placeholder="中标单位名称" />
            </ElFormItem>
          </ElCol>
          <ElCol :xs="24" :sm="12" :md="8">
            <ElFormItem label="我司投标报价（万元）">
              <ElInputNumber
                v-model="form.ourQuote"
                :min="0"
                :precision="2"
                :controls="false"
                placeholder="请输入投标报价"
                style="width: 100%"
              />
            </ElFormItem>
          </ElCol>
          <ElCol :xs="24" :sm="12" :md="8">
            <ElFormItem label="我司排名">
              <!-- 文本录入：支持「并列第2」等非纯数字表述 -->
              <ElInput v-model="form.winRank" maxlength="50" placeholder="如：并列第2" />
            </ElFormItem>
          </ElCol>
          <ElCol :xs="24" :sm="12" :md="8">
            <ElFormItem label="我司得分">
              <!-- 文本录入：支持「85.5分」等带单位表述 -->
              <ElInput v-model="form.score" maxlength="50" placeholder="如：85.5分" />
            </ElFormItem>
          </ElCol>
          <ElCol :xs="24" :sm="12" :md="8">
            <ElFormItem label="项目周期">
              <ElDatePicker
                v-model="projectPeriod"
                type="daterange"
                value-format="YYYY-MM-DD"
                range-separator="至"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                style="width: 100%"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
      </section>

      <ResultAttachments
        v-model:summary-files="summaryFiles"
        v-model:result-files="resultFiles"
        v-model:publish-files="publishFiles"
        v-model:publish-links="form.publishLinks"
        :summary-required="isSummaryRequired"
        @summary-change="handleSummaryFileChange"
        @summary-remove="handleSummaryFileRemove"
        @result-change="handleResultFileChange"
        @result-remove="handleResultFileRemove"
        @publish-change="handlePublishFileChange"
        @publish-remove="handlePublishFileRemove"
      />

      <section class="result-section">
        <div class="section-heading"><h3>补充说明</h3></div>
        <ElRow :gutter="20">
          <ElCol :span="24">
            <ElFormItem v-if="form.result === 2" label="未中标原因">
              <ElInput
                v-model="form.remark"
                type="textarea"
                :rows="3"
                maxlength="1000"
                show-word-limit
                placeholder="请输入未中标原因"
              />
            </ElFormItem>
            <ElFormItem v-else-if="form.result === 3 || form.result === 4" label="废标/流标原因">
              <ElInput
                v-model="form.remark"
                type="textarea"
                :rows="3"
                maxlength="1000"
                show-word-limit
                placeholder="请输入流标或废标原因"
              />
            </ElFormItem>
            <ElFormItem v-else label="结果说明">
              <ElInput
                v-model="form.remark"
                type="textarea"
                :rows="3"
                maxlength="1000"
                show-word-limit
                placeholder="请输入结果说明"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
      </section>
    </ElForm>
    <template #footer>
      <div class="result-footer">
        <span class="result-footer__hint"><span>*</span> 为必填项</span>
        <div class="result-footer__actions">
          <ElButton @click="visible = false">取消</ElButton>
          <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">
            {{ isEditing ? '保存修改' : '登记结果' }}
          </ElButton>
        </div>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, watch } from 'vue'
  import {
    ElMessage,
    type FormInstance,
    type FormRules,
    type UploadFile,
    type UploadUserFile
  } from 'element-plus'
  import { registerResult, type OpenResult, type OpenResultAttachment } from '@/api/bidding'
  import ResultAttachments from './ResultAttachments.vue'

  defineOptions({ name: 'BiddingResultForm' })

  const props = defineProps<{
    open: boolean
    biddingId: number | null
    /** 编辑的结果条目；为空时新增一条结果 */
    editResult?: OpenResult | null
    /** 快捷创建的项目：不校验开标一览表 */
    quickCreated?: boolean
  }>()
  const emit = defineEmits<{ 'update:open': [value: boolean]; success: [] }>()

  // 由结果条目状态反推结果码：已中标→1、未中标→2、已流标→3、已废标→4，其余→undefined
  function statusToResultCode(status?: string): number | undefined {
    if (status === '已中标') return 1
    if (status === '未中标') return 2
    if (status === '已流标') return 3
    if (status === '已废标') return 4
    return undefined
  }

  // 传入结果条目时进入编辑模式，回填该条数据
  const isEditing = computed(() => !!props.editResult)
  const visible = ref(false)
  const submitLoading = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = () => ({
    result: undefined as number | undefined,
    winSection: '',
    // 排名/得分改为文本录入，支持「并列第2」「85.5分」等非纯数字表述
    winRank: '',
    score: '',
    remark: '',
    projectStartTime: '',
    projectEndTime: '',
    ourQuote: undefined as number | undefined,
    winnerUnit: '',
    // 链接多条：初始留一行空输入作为录入入口，提交时过滤空行
    publishLinks: [''] as string[],
    publishAttachments: [] as OpenResultAttachment[],
    openSummaryAttachments: [] as OpenResultAttachment[],
    resultAttachments: [] as OpenResultAttachment[]
  })
  const form = reactive(initialForm())
  const projectPeriod = computed<string[] | null>({
    get() {
      if (!form.projectStartTime && !form.projectEndTime) return null
      return [form.projectStartTime, form.projectEndTime]
    },
    set(value) {
      form.projectStartTime = value?.[0] || ''
      form.projectEndTime = value?.[1] || ''
    }
  })

  // 公示附件的 ElUpload 受控列表（多文件）
  const publishFiles = ref<UploadUserFile[]>([])
  // 单文件大小上限 50MB
  const MAX_PUBLISH_SIZE = 50 * 1024 * 1024

  /** 由 ElUpload 当前列表同步附件数组，仅保留文件名与大小(KB) */
  function syncPublishAttachments() {
    form.publishAttachments = publishFiles.value.map((f) => ({
      name: f.name,
      size: Math.round((f.size || 0) / 1024)
    }))
  }

  /** 选择公示附件：单个超限则移除该文件，其余保留 */
  function handlePublishFileChange(file: UploadFile) {
    if (file.raw && file.raw.size > MAX_PUBLISH_SIZE) {
      ElMessage.error(`文件「${file.name}」超过 50MB，已移除`)
      publishFiles.value = publishFiles.value.filter((f) => f.uid !== file.uid)
    }
    syncPublishAttachments()
  }

  // ElUpload 的 onRemove 同步触发、早于 v-model:file-list 回写，必须用回调给出的新列表
  function handlePublishFileRemove(_file: UploadFile, list: UploadUserFile[]) {
    publishFiles.value = list
    syncPublishAttachments()
  }

  // 开标一览表的 ElUpload 受控列表（多文件），大小上限同公示附件
  const summaryFiles = ref<UploadUserFile[]>([])

  /** 由开标一览表上传列表同步附件数组，并重新校验必填 */
  function syncSummaryAttachments() {
    form.openSummaryAttachments = summaryFiles.value.map((f) => ({
      name: f.name,
      size: Math.round((f.size || 0) / 1024)
    }))
    formRef.value?.validateField('openSummaryAttachments').catch(() => {})
  }

  /** 选择开标一览表：单个超限则移除该文件，其余保留 */
  function handleSummaryFileChange(file: UploadFile) {
    if (file.raw && file.raw.size > MAX_PUBLISH_SIZE) {
      ElMessage.error(`文件「${file.name}」超过 50MB，已移除`)
      summaryFiles.value = summaryFiles.value.filter((f) => f.uid !== file.uid)
    }
    syncSummaryAttachments()
  }

  // 附件（其他开标材料）的 ElUpload 受控列表（多文件，选填），大小上限同公示附件
  const resultFiles = ref<UploadUserFile[]>([])

  /** 由附件上传列表同步附件数组 */
  function syncResultAttachments() {
    form.resultAttachments = resultFiles.value.map((f) => ({
      name: f.name,
      size: Math.round((f.size || 0) / 1024)
    }))
  }

  /** 选择附件：单个超限则移除该文件，其余保留 */
  function handleResultFileChange(file: UploadFile) {
    if (file.raw && file.raw.size > MAX_PUBLISH_SIZE) {
      ElMessage.error(`文件「${file.name}」超过 50MB，已移除`)
      resultFiles.value = resultFiles.value.filter((f) => f.uid !== file.uid)
    }
    syncResultAttachments()
  }

  function handleSummaryFileRemove(_file: UploadFile, list: UploadUserFile[]) {
    summaryFiles.value = list
    syncSummaryAttachments()
  }

  function handleResultFileRemove(_file: UploadFile, list: UploadUserFile[]) {
    resultFiles.value = list
    syncResultAttachments()
  }

  /** 已登记附件回填为 ElUpload 文件列表（大小 KB 还原为字节） */
  function toUploadFiles(list: OpenResultAttachment[] = []): UploadUserFile[] {
    return list.map(
      (f, i) =>
        ({
          name: f.name,
          size: (f.size || 0) * 1024,
          uid: Date.now() + i,
          status: 'success'
        }) as UploadUserFile
    )
  }

  // 开标一览表仅中标(1)、未中标(2)必填；快捷创建的项目不校验
  const isSummaryRequired = computed(
    () => !props.quickCreated && (form.result === 1 || form.result === 2)
  )

  const formRules: FormRules = {
    result: [{ required: true, message: '请选择开标结果', trigger: 'change' }],
    // 必填随结果切换：中标、未中标至少一个附件（星号由模板 :required 控制）
    openSummaryAttachments: [
      {
        validator: (_rule, _value, callback) => {
          if (isSummaryRequired.value && !form.openSummaryAttachments.length) {
            callback(new Error('请上传开标一览表'))
          } else {
            callback()
          }
        },
        trigger: 'change'
      }
    ]
  }

  watch(
    () => form.result,
    () => {
      // 切到流标/废标后一览表转为选填，清掉之前留下的必填报错
      if (!isSummaryRequired.value) formRef.value?.clearValidate('openSummaryAttachments')
    }
  )

  watch(
    () => props.open,
    (val) => {
      visible.value = val
      // 编辑模式打开时回填该条结果数据
      const or = props.editResult
      if (val && or) {
        Object.assign(form, {
          result: statusToResultCode(or.resultStatus),
          winSection: or.winSection || '',
          winRank: or.winRank ?? '',
          score: or.score ?? '',
          remark: or.remark || '',
          projectStartTime: or?.projectStartTime || '',
          projectEndTime: or?.projectEndTime || '',
          ourQuote: or?.ourQuote ?? undefined,
          winnerUnit: or?.winnerUnit || '',
          // 已登记链接为空时补一行空输入，否则编辑态没有可录入的行
          publishLinks: or?.publishLinks?.length ? [...or.publishLinks] : [''],
          publishAttachments: or?.publishAttachments ? [...or.publishAttachments] : [],
          openSummaryAttachments: or?.openSummaryAttachments ? [...or.openSummaryAttachments] : [],
          resultAttachments: or?.resultAttachments ? [...or.resultAttachments] : []
        })
        // 附件独立回填：与 publishLinks 互不影响，两者可同时有值
        publishFiles.value = toUploadFiles(or?.publishAttachments)
        summaryFiles.value = toUploadFiles(or?.openSummaryAttachments)
        resultFiles.value = toUploadFiles(or?.resultAttachments)
      }
    }
  )
  watch(visible, (val) => emit('update:open', val))

  async function handleSubmit() {
    if (!props.biddingId) return
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      await registerResult(props.biddingId, {
        resultId: props.editResult?.id,
        result: form.result!,
        winSection: form.winSection.trim(),
        // 全部字段按表单当前值显式提交：文本清空传空串、数值清空传 null，
        // 服务端只把 undefined 视为「未提交」沿用旧值，否则清空操作会被回落成旧值
        winRank: form.winRank || '',
        score: form.score || '',
        resultRemark: form.remark,
        projectStartTime: form.projectStartTime || '',
        projectEndTime: form.projectEndTime || '',
        ourQuote: form.ourQuote ?? null,
        winnerUnit: form.winnerUnit || '',
        // 两者都按表单当前值显式提交（空数组而非 undefined），否则清空操作会被服务端回落成旧值；
        // 链接过滤掉空行与首尾空格，避免占位空行被存成一条空链接
        publishLinks: form.publishLinks.map((l) => l.trim()).filter(Boolean),
        publishAttachments: form.publishAttachments,
        openSummaryAttachments: form.openSummaryAttachments,
        resultAttachments: form.resultAttachments,
        remark: form.remark || ''
      })
      ElMessage.success('开标结果审批申请已提交')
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
    publishFiles.value = []
    summaryFiles.value = []
    resultFiles.value = []
  }
</script>

<style lang="scss" scoped src="./resultForm.scss"></style>
