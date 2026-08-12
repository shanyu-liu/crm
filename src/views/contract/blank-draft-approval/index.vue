<!-- 无合同报备审批页面：无合同报备前置准入审批的发起、列表、审批操作（通过/驳回）、流转查看 -->
<template>
  <div class="blank-draft-approval">
    <!-- 筛选卡片 -->
    <ElCard shadow="never" class="filter-card">
      <ElForm :model="filterForm" :inline="true" class="filter-form">
        <ElFormItem label="申请事项">
          <ElInput v-model="filterForm.applyItem" placeholder="输入申请事项" clearable />
        </ElFormItem>
        <ElFormItem label="申请人">
          <ElInput v-model="filterForm.applicant" placeholder="输入申请人" clearable />
        </ElFormItem>
        <ElFormItem label="审批状态">
          <ElSelect v-model="filterForm.status" placeholder="请选择" clearable style="width: 160px">
            <ElOption v-for="s in STATUS_OPTIONS" :key="s" :label="s" :value="s" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem>
          <ElButton type="primary" :icon="Search" @click="handleSearch">搜索</ElButton>
          <ElButton @click="handleReset">重置</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>

    <!-- 表格卡片 -->
    <ElCard shadow="never" class="table-card">
      <div class="table-header">
        <ElButton type="primary" :icon="Plus" @click="openApply">发起无合同报备审批</ElButton>
      </div>
      <div class="table-container">
        <!-- 配置驱动列表：列由「无合同起拟审批/列表列」编排决定；图片/附件计数派生列、status 条件色标签走插槽 -->
        <DynamicTable
          menu="contract"
          sub-page="contract_blank_draft_approval"
          sub-module="list_column"
          :data="tableData"
          :data-loading="loading"
          height="100%"
          empty-text="暂无审批记录"
          :action-width="220"
        >
          <!-- 图片：计数 -->
          <template #col:images="{ row }">{{ (row.images || []).length }}</template>
          <!-- 附件：计数 -->
          <template #col:attachments="{ row }">{{ (row.attachments || []).length }}</template>
          <!-- 审批状态：审批通过 success / 已驳回 danger / 审批中 warning -->
          <template #col:status="{ row }">
            <ElTag :type="statusTag(row.status)" size="small" disable-transitions>{{
              row.status
            }}</ElTag>
          </template>
          <!-- 操作列 -->
          <template #actions="{ row }">
            <template v-if="row.status === '审批中'">
              <ElButton link type="success" @click="openHandle(row as BlankDraftApproval, '通过')"
                >通过</ElButton
              >
              <ElButton link type="danger" @click="openHandle(row as BlankDraftApproval, '驳回')"
                >驳回</ElButton
              >
            </template>
            <ElButton link type="primary" @click="openFlow(row as BlankDraftApproval)"
              >审批流转</ElButton
            >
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

    <!-- 发起申请弹窗 -->
    <ElDialog
      v-model="applyVisible"
      title="发起无合同报备审批"
      width="560px"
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
        label-width="90px"
      >
        <!-- 图片：图片墙上传，仅记录文件名与大小 -->
        <template #field:images>
          <ElUpload
            v-model:file-list="imageFiles"
            :auto-upload="false"
            accept=".png,.jpg,.jpeg,.gif,.bmp,.webp"
            list-type="picture-card"
            multiple
            :on-change="handleImageChange"
            :on-remove="handleImageRemove"
          >
            <ElIcon><Plus /></ElIcon>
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
            :on-remove="handleAttachmentRemove"
          >
            <ElButton :icon="Upload">选择文件</ElButton>
            <template #tip>
              <div class="upload-tip">支持 PDF/Word/Excel/压缩包，单文件 ≤50MB，可多选</div>
            </template>
          </ElUpload>
        </template>
        <!-- 审批人：用户列表数据源 -->
        <template #field:approver="{ value, set }">
          <ElSelect
            :model-value="(value as string) || undefined"
            placeholder="请选择审批人"
            filterable
            style="width: 100%"
            @change="(v: string) => set(v)"
          >
            <ElOption v-for="u in userOptions" :key="u.id" :label="u.name" :value="u.name" />
          </ElSelect>
        </template>
      </DynamicFormRuntime>
      <template #footer>
        <ElButton @click="applyVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitApply">提交申请</ElButton>
      </template>
    </ElDialog>

    <!-- 审批操作弹窗 -->
    <ElDialog
      v-model="handleVisible"
      :title="`审批 - ${handleResult}`"
      width="520px"
      @closed="resetHandle"
    >
      <ElForm ref="handleFormRef" :model="handleForm" :rules="handleRules" label-width="90px">
        <ElFormItem label="审批意见" prop="comment">
          <ElInput
            v-model="handleForm.comment"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            :placeholder="handleResult === '驳回' ? '驳回时必须填写审批意见' : '选填审批意见'"
          />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="handleVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="submitHandle"
          >确定{{ handleResult }}</ElButton
        >
      </template>
    </ElDialog>

    <!-- 审批流转弹窗 -->
    <ElDialog v-model="flowVisible" title="审批流转" width="640px">
      <ApprovalFlow entity-type="blankDraftApproval" :entity-id="currentFlowId" />
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive, onMounted, type Ref } from 'vue'
  import {
    ElMessage,
    type FormInstance,
    type FormRules,
    type UploadUserFile,
    type UploadFile
  } from 'element-plus'
  import { Search, Plus, Upload } from '@element-plus/icons-vue'
  import {
    getBlankDraftApprovalList,
    applyBlankDraftApproval,
    handleBlankDraftApproval,
    type BlankDraftApproval,
    type BlankDraftApprovalStatus,
    type BlankDraftFile
  } from '@/api/blankDraftApproval'
  import { getUserList } from '@/api/organization'
  import ApprovalFlow from '@/components/business/ApprovalFlow/index.vue'
  import DynamicTable from '@/components/DynamicForm/DynamicTable.vue'
  import DynamicFormRuntime from '@/components/DynamicForm/DynamicFormRuntime.vue'

  defineOptions({ name: 'ContractBlankDraftApproval' })

  const STATUS_OPTIONS: BlankDraftApprovalStatus[] = ['审批中', '审批通过', '已驳回']

  function statusTag(status: string): 'success' | 'danger' | 'warning' {
    if (status === '审批通过') return 'success'
    if (status === '已驳回') return 'danger'
    return 'warning'
  }

  // 列表
  const loading = ref(false)
  const tableData = ref<BlankDraftApproval[]>([])
  const pagination = reactive({ page: 1, pageSize: 20, total: 0 })
  const filterForm = reactive({ applyItem: '', applicant: '', status: '' as string })

  async function fetchList() {
    loading.value = true
    try {
      const { data } = await getBlankDraftApprovalList({
        applyItem: filterForm.applyItem || undefined,
        applicant: filterForm.applicant || undefined,
        status: (filterForm.status || undefined) as BlankDraftApprovalStatus | undefined,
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
    Object.assign(filterForm, { applyItem: '', applicant: '', status: '' })
    handleSearch()
  }

  // 发起申请（表单字段配置驱动，校验规则由字段编排的 required 生成）
  const applyVisible = ref(false)
  const submitting = ref(false)
  const applyRuntimeRef = ref<InstanceType<typeof DynamicFormRuntime>>()

  // 审批人可选用户列表
  const userOptions = ref<{ id: number; name: string }[]>([])
  async function loadUsers() {
    try {
      const { data } = await getUserList({ page: 1, pageSize: 200 })
      userOptions.value = data?.list || []
    } catch {
      // 用户列表加载失败不阻断填写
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
  function handleImageRemove() {}
  function handleAttachmentChange(file: UploadFile) {
    checkSize(attachmentFiles, file)
  }
  function handleAttachmentRemove() {}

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
        images: toFileList(imageFiles.value),
        attachments: toFileList(attachmentFiles.value),
        approver: model.approver as string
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
      approver: ''
    })
    imageFiles.value = []
    attachmentFiles.value = []
  }

  // 审批操作
  const handleVisible = ref(false)
  const handleResult = ref<'通过' | '驳回'>('通过')
  const currentRow = ref<BlankDraftApproval | null>(null)
  const handleFormRef = ref<FormInstance>()
  const handleForm = reactive({ comment: '' })
  const handleRules: FormRules = {
    comment: [
      {
        validator: (_r, value, cb) => {
          if (handleResult.value === '驳回' && !value?.trim()) {
            cb(new Error('驳回时必须填写审批意见'))
          } else {
            cb()
          }
        },
        trigger: 'blur'
      }
    ]
  }

  function openHandle(row: BlankDraftApproval, result: '通过' | '驳回') {
    currentRow.value = row
    handleResult.value = result
    handleVisible.value = true
  }

  async function submitHandle() {
    if (!currentRow.value) return
    try {
      await handleFormRef.value?.validate()
      submitting.value = true
      await handleBlankDraftApproval(currentRow.value.id, {
        result: handleResult.value,
        comment: handleForm.comment || undefined
      })
      ElMessage.success(handleResult.value === '通过' ? '审批通过' : '已驳回')
      handleVisible.value = false
      fetchList()
    } catch (error: any) {
      if (error !== false && error?.message) ElMessage.error(error.message)
    } finally {
      submitting.value = false
    }
  }

  function resetHandle() {
    handleForm.comment = ''
    handleFormRef.value?.clearValidate()
  }

  // 审批流转查看
  const flowVisible = ref(false)
  const currentFlowId = ref<number | null>(null)

  function openFlow(row: BlankDraftApproval) {
    currentFlowId.value = row.id
    flowVisible.value = true
  }

  onMounted(() => {
    fetchList()
    loadUsers()
  })
</script>

<style lang="scss" scoped>
  .blank-draft-approval {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;

    .upload-tip {
      color: var(--el-text-color-secondary);
      font-size: 12px;
      line-height: 1.5;
    }

    .filter-card {
      flex-shrink: 0;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;

      :deep(.el-card__body) {
        padding: 12px 20px;
      }

      .filter-form {
        @include responsiveFilterForm();
      }
    }

    .table-card {
      flex: 1;
      border: none !important;
      box-shadow: none !important;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;

      :deep(.el-card__body) {
        padding: 20px;
        height: 100%;
        display: flex;
        flex-direction: column;
      }

      .table-header {
        flex-shrink: 0;
        margin-bottom: 16px;
        display: flex;
        justify-content: flex-end;
      }

      .table-container {
        flex: 1;
        overflow: hidden;
      }

      .pagination-container {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
        flex-shrink: 0;
      }
    }
  }
</style>
