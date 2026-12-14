<!-- 无合同报备审批页面：申请列表、详情与审批流转查看 -->
<template>
  <div class="blank-draft-approval">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <FilterBar :model="filterForm" @search="handleSearch" @reset="handleReset">
        <ElFormItem label="申请编号">
          <ElInput v-model="filterForm.code" placeholder="输入申请编号" clearable />
        </ElFormItem>
        <ElFormItem label="申请事项">
          <ElInput v-model="filterForm.applyItem" placeholder="输入申请事项" clearable />
        </ElFormItem>
        <ElFormItem label="申请人">
          <RemotePersonSelect v-model="filterForm.applicantId" placeholder="请选择申请人" />
        </ElFormItem>
        <ElFormItem label="审批状态">
          <ElSelect
            fit-input-width
            filterable
            v-model="filterForm.status"
            placeholder="请选择"
            clearable
          >
            <ElOption v-for="s in STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="申请时间">
          <ElDatePicker
            v-model="filterForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            clearable
          />
        </ElFormItem>
      </FilterBar>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <!-- 工具栏按钮按 contract:blank-draft-approval:* 按钮权限显隐 -->
        <ColumnSettings v-if="can('field-config')" v-model="checkList" @reset="resetColumns" />
        <ElButton v-if="can('add')" type="primary" :icon="Plus" @click="openApply"
          >发起无合同报备审批</ElButton
        >
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「无合同报备审批/列表列」编排决定；图片/附件计数派生列、status 条件色标签走插槽 -->
        <DynamicTable
          menu="contract"
          sub-page="contract_blank_draft_approval"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          :hidden-codes="hiddenCodes"
          height="100%"
          empty-text="暂无审批记录"
          :action-width="300"
          @columns-loaded="onColumnsLoaded"
        >
          <template #col:code="{ row }">
            <ElButton
              v-if="can('detail')"
              link
              type="primary"
              @click="openDetail(row as BlankDraftApproval)"
            >
              {{ row.code || '-' }}
            </ElButton>
            <span v-else>{{ row.code || '-' }}</span>
          </template>
          <!-- 图片：计数 -->
          <template #col:images="{ row }">{{ (row.images || []).length }}</template>
          <!-- 附件：计数 -->
          <template #col:attachments="{ row }">{{ (row.attachments || []).length }}</template>
          <!-- 审批状态：审批通过 success / 已驳回 danger / 审批中 warning -->
          <template #col:status="{ row }">
            <ApprovalStatusBadge :status="row.status" />
          </template>
          <!-- 操作列：全部无权限时整列隐藏 -->
          <template v-if="hasAnyRowAction" #actions="{ row }">
            <ElButton
              v-if="can('detail')"
              link
              type="primary"
              @click="openDetail(row as BlankDraftApproval)"
              >详情</ElButton
            >
            <AuditLogButton
              v-if="can('audit-log')"
              entity-type="blankDraftApproval"
              :entity-id="(row as BlankDraftApproval).id"
            />
          </template>
        </DynamicTable>
      </div>
      <div class="pagination-container">
        <ElPagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @size-change="fetchList"
          @current-change="fetchList"
        />
      </div>
    </ElCard>

    <!-- 只读申请详情：与工作台待办共用同一个详情抽屉 -->
    <BlankDraftDetailDrawer v-model:open="detailVisible" :record="detailRow" />

    <!-- 发起申请弹窗 -->
    <ElDrawer
      v-model="applyVisible"
      title="发起无合同报备审批"
      size="1600px"
      :close-on-click-modal="false"
      @closed="resetApply"
    >
      <!-- 申请字段由「页面字段编排」配置驱动（contract/contract_blank_draft_approval/apply_form）；
           图片/附件/审批人走 #field 逃生舱（上传控件、审批人数据源） -->
      <DynamicFormRuntime
        ref="applyRuntimeRef"
        menu="contract"
        sub-page="contract_blank_draft_approval"
        sub-module="apply_form"
        label-width="120px"
        :extra-options="applyExtraOptions"
      >
        <!-- 我方签约主体：合同主体档案数据源 -->
        <template #field:ourSignSubject="{ value, set }">
          <ElSelect
            fit-input-width
            :model-value="(value as string) || undefined"
            placeholder="请选择我方签约主体"
            filterable
            style="width: 100%"
            @change="(v: string) => set(v)"
          >
            <ElOption
              v-for="s in subjectOptions"
              :key="s.id"
              :label="s.subjectName"
              :value="s.subjectName"
            />
          </ElSelect>
        </template>
        <!-- 图片：图片墙上传，仅记录文件名与大小 -->
        <template #field:images>
          <ElUpload
            v-model:file-list="imageFiles"
            :auto-upload="false"
            accept=".png,.jpg,.jpeg"
            list-type="picture-card"
            multiple
            :on-change="handleImageChange"
          >
            <ElIcon><Plus /></ElIcon>
            <template #tip>
              <FileUploadTip accept=".png,.jpg,.jpeg" multiple />
            </template>
          </ElUpload>
        </template>
        <!-- 附件：文件上传，仅记录文件名与大小 -->
        <template #field:attachments>
          <ElUpload
            v-model:file-list="attachmentFiles"
            :auto-upload="false"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar"
            multiple
            :on-change="handleAttachmentChange"
          >
            <ElButton :icon="Upload">选择文件</ElButton>
            <template #tip>
              <FileUploadTip accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar" multiple />
            </template>
          </ElUpload>
        </template>
      </DynamicFormRuntime>
      <template #footer>
        <ElButton @click="applyVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitApply">提交申请</ElButton>
      </template>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, computed, onMounted, type Ref } from 'vue'
  import { ElMessage, type UploadUserFile, type UploadFile } from 'element-plus'
  import { Plus, Upload } from '@element-plus/icons-vue'
  import {
    getBlankDraftApprovalList,
    applyBlankDraftApproval,
    type BlankDraftApproval,
    type BlankDraftApprovalStatus,
    type BlankDraftFile
  } from '@/api/blankDraftApproval'
  import { getContractSubjectList, type ContractSubject } from '@/api/contractSubject'
  import ApprovalStatusBadge from '@/components/business/ApprovalStatusBadge/index.vue'
  import BlankDraftDetailDrawer from './components/BlankDraftDetailDrawer.vue'
  import AuditLogButton from '@/components/business/AuditLogButton/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import FilterBar from '@/components/FilterBar/index.vue'
  import RemotePersonSelect from '@/components/business/RemotePersonSelect/index.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'
  import FileUploadTip from '@/components/FileUploadTip/index.vue'
  import ColumnSettings from '@/components/ColumnSettings/index.vue'
  import { useDynamicColumnSettings } from '@/composables/useColumnSettings'
  import { useAuth } from '@/composables/useAuth'
  import type { PlacementFieldItem } from '@/api/dictionary'
  import { fetchAllPages } from '@/utils/http/pagination'

  defineOptions({ name: 'ContractBlankDraftApproval' })

  // 按钮权限：行内操作全部无权限时整列隐藏
  const { hasAuth } = useAuth()
  const can = (action: string) => hasAuth(`contract:blank-draft-approval:${action}`)
  const hasAnyRowAction = computed(() => ['detail', 'audit-log'].some((a) => can(a)))

  // 列显示配置：勾选清单由主列表 DynamicTable 编排列动态构建（可勾选字段=该位置全部配置列，最全且以编排为准）
  const {
    checkList,
    syncColumns,
    reset: resetColumns
  } = useDynamicColumnSettings('contract-blank-draft-approval')

  /** 配置列加载完成回调：用编排位置的全部配置列构建「字段配置」勾选清单 */
  function onColumnsLoaded(columns: PlacementFieldItem[], candidateCodes: string[]) {
    syncColumns(columns, candidateCodes)
  }

  // 运行时隐藏的列 dictCode：未勾选项，传给 DynamicTable 过滤（配置列存在但用户选择不看）
  const hiddenCodes = computed(() => checkList.value.filter((c) => !c.checked).map((c) => c.prop))

  // 审批状态筛选项：含申请人在工作台撤回的「已撤回」（3.5.6.2-3）
  const STATUS_OPTIONS: BlankDraftApprovalStatus[] = ['审批中', '审批通过', '已驳回', '已撤回']

  // 列表
  const loading = ref(false)
  const tableData = ref<BlankDraftApproval[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({
    code: '',
    applyItem: '',
    // 申请人的人员档案编号；未选为 null
    applicantId: null as number | null,
    status: '' as string,
    // 申请时间范围 [起, 止]，daterange 组件绑定
    dateRange: undefined as [string, string] | undefined
  })

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBlankDraftApprovalList({
        code: filterForm.code || undefined,
        applyItem: filterForm.applyItem || undefined,
        applicantId: filterForm.applicantId ?? undefined,
        status: (filterForm.status || undefined) as BlankDraftApprovalStatus | undefined,
        startTime: filterForm.dateRange?.[0],
        endTime: filterForm.dateRange?.[1],
        page: pagination.page,
        pageSize: pagination.pageSize
      })
      tableData.value = data?.list || []
      pagination.total = data?.pagination?.total || 0
    } catch (error: any) {
      ElMessage.error(error.message || '获取审批列表失败')
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    pagination.page = 1
    fetchList()
  }
  function handleReset() {
    Object.assign(filterForm, {
      code: '',
      applyItem: '',
      applicantId: null,
      status: '',
      dateRange: undefined
    })
    handleSearch()
  }

  // 发起申请（表单字段配置驱动，校验规则由字段编排的 required 生成）
  const applyVisible = ref(false)
  const submitting = ref(false)
  const applyRuntimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()

  // 开票税率（标准增值税率 6 档）与是否垫资选项，注入编排引擎的 select 字段
  const TAX_RATES = ['13%', '9%', '6%', '3%', '1%', '0%']
  const YES_NO = ['是', '否']
  const applyExtraOptions = computed(() => ({
    invoiceTaxRate: TAX_RATES.map((r) => ({ label: r, value: r })),
    needAdvance: YES_NO.map((v) => ({ label: v, value: v })),
    // 我方签约主体走 #field 插槽渲染，仅为标记页面已注入、抑制引擎对该 dictCode 的多余字典拉取
    ourSignSubject: subjectOptions.value.map((s) => ({
      label: s.subjectName,
      value: s.subjectName
    }))
  }))

  // 我方签约主体候选：合同主体档案（仅启用项）
  const subjectOptions = ref<ContractSubject[]>([])
  async function loadSubjects() {
    try {
      subjectOptions.value = await fetchAllPages((p) => getContractSubjectList({ status: 1, ...p }))
    } catch {
      // 签约主体加载失败不阻断填写
    }
  }

  // 图片/附件上传（原型阶段仅记录文件名与大小 KB，不真实上传）
  const MAX_SIZE = 50 * 1024 * 1024
  const imageFiles = ref<UploadUserFile[]>([])
  const attachmentFiles = ref<UploadUserFile[]>([])

  /** 校验单文件大小，超限则移除并返回 false */
  function checkSize(list: Ref<UploadUserFile[]>, file: UploadFile): boolean {
    if (file.raw && file.raw.size > MAX_SIZE) {
      ElMessage.error(`文件「${file.name}」超过 50MB，已移除`)
      list.value = list.value.filter((f) => f.uid !== file.uid)
      return false
    }
    return true
  }
  function handleImageChange(file: UploadFile) {
    checkSize(imageFiles, file)
  }
  function handleAttachmentChange(file: UploadFile) {
    checkSize(attachmentFiles, file)
  }

  /** 将 ElUpload 列表映射为持久化文件数组（大小转 KB） */
  function toFileList(list: UploadUserFile[]): BlankDraftFile[] {
    return list.map((f) => ({ name: f.name, size: Math.round((f.size || 0) / 1024) }))
  }

  function openApply() {
    applyVisible.value = true
  }

  async function submitApply() {
    try {
      const valid = await applyRuntimeRef.value?.validate()
      if (!valid) return
      const model = applyRuntimeRef.value?.getModel() || {}
      submitting.value = true
      await applyBlankDraftApproval({
        applyContent: model.applyContent as string,
        applyItem: model.applyItem as string,
        detail: model.detail as string,
        expectedSignDate: model.expectedSignDate as string,
        unsignedReason: model.unsignedReason as string,
        businessContent: model.businessContent as string,
        ourSignSubject: model.ourSignSubject as string,
        partnerSignSubject: model.partnerSignSubject as string,
        invoiceContent: model.invoiceContent as string,
        invoiceTaxRate: model.invoiceTaxRate as string,
        taxMgmtFeeStandard: model.taxMgmtFeeStandard as string,
        settleMode: model.settleMode as string,
        needAdvance: model.needAdvance as string,
        advanceRemark: model.advanceRemark as string,
        images: toFileList(imageFiles.value),
        // 审批人由服务端取默认值，不在表单选择
        attachments: toFileList(attachmentFiles.value)
      })
      ElMessage.success('无合同报备审批已发起')
      applyVisible.value = false
      handleSearch()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function resetApply() {
    applyRuntimeRef.value?.setModel({
      applyContent: '',
      applyItem: '无合同报备',
      detail: '',
      expectedSignDate: '',
      unsignedReason: '',
      businessContent: '',
      ourSignSubject: '',
      partnerSignSubject: '',
      invoiceContent: '',
      invoiceTaxRate: '',
      taxMgmtFeeStandard: '',
      settleMode: '',
      needAdvance: '',
      advanceRemark: ''
    })
    imageFiles.value = []
    attachmentFiles.value = []
  }

  const detailVisible = ref(false)
  const detailRow = ref<BlankDraftApproval | null>(null)

  function openDetail(row: BlankDraftApproval) {
    detailRow.value = row
    detailVisible.value = true
  }

  // 首次进入加载列表与主体选项
  onMounted(() => {
    fetchList()
    loadSubjects()
  })
</script>

<style lang="scss" scoped>
  .blank-draft-approval {
    @include listPageLayout;

    .table-card {
      .table-header {
        display: flex;
        flex-shrink: 0;
        gap: 12px;
        align-items: center;
        justify-content: flex-end;
        margin-bottom: 16px;
      }
    }
  }
</style>
