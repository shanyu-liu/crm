<!-- 资质与证照页签：证照维护，证照状态按有效期自动判定并标签展示 -->
<template>
  <div class="tab-wrap">
    <div class="tab-toolbar">
      <div class="toolbar-filters">
        <ElSelect
          v-model="filterSubjectId"
          placeholder="按投标主体筛选"
          clearable
          style="width: 220px"
          @change="handleFilter"
        >
          <ElOption v-for="s in subjectOptions" :key="s.id" :label="s.name" :value="s.id" />
        </ElSelect>
        <ElSelect
          v-model="filterType"
          placeholder="按证照类型筛选"
          clearable
          style="width: 180px"
          @change="handleFilter"
        >
          <ElOption v-for="t in LICENSE_TYPES" :key="t" :label="t" :value="t" />
        </ElSelect>
      </div>
      <div class="toolbar-actions">
        <ElButton
          plain
          type="primary"
          :icon="Download"
          :disabled="!selectedRows.length"
          @click="handleBatchDownload"
          >批量下载{{ selectedRows.length ? `(${selectedRows.length})` : '' }}</ElButton
        >
        <ElButton type="primary" :icon="Plus" @click="handleAdd">新增证照</ElButton>
      </div>
    </div>
    <div class="tab-table">
      <ElTable
        v-loading="loading"
        :data="list"
        border
        stripe
        height="100%"
        empty-text="暂无数据"
        @selection-change="handleSelectionChange"
      >
        <ElTableColumn type="selection" width="46" align="center" />
        <ElTableColumn prop="licenseName" label="证照名称" min-width="180" show-overflow-tooltip />
        <ElTableColumn prop="licenseType" label="证照类型" width="120" />
        <ElTableColumn prop="licenseNo" label="证照编号" min-width="150" show-overflow-tooltip />
        <ElTableColumn prop="subjectName" label="归属主体" min-width="180" show-overflow-tooltip />
        <ElTableColumn prop="validEnd" label="有效期至" width="120" />
        <ElTableColumn prop="licenseStatus" label="状态" width="100" align="center">
          <template #default="{ row }">
            <ElTag
              :type="statusTagMap[row.licenseStatus] || 'info'"
              size="small"
              disable-transitions
              >{{ row.licenseStatus }}</ElTag
            >
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="270" align="center" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="handleDetail(row as CreditLicense)">详情</ElButton>
            <ElButton link type="primary" @click="handleEdit(row as CreditLicense)">编辑</ElButton>
            <ElButton link type="primary" @click="openHistory((row as CreditLicense).id)"
              >操作日志</ElButton
            >
            <ElButton link type="danger" @click="handleDelete(row as CreditLicense)">删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>
    <div class="tab-pager">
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

    <ElDialog
      v-model="dialogVisible"
      :title="isEditing ? '编辑证照' : '新增证照'"
      width="720px"
      @closed="resetForm"
    >
      <ElForm ref="formRef" :model="form" :rules="rules" label-width="120px">
        <ElRow :gutter="16">
          <ElCol :span="12"
            ><ElFormItem label="证照类型" prop="licenseType">
              <ElSelect v-model="form.licenseType" placeholder="请选择" style="width: 100%">
                <ElOption v-for="t in LICENSE_TYPES" :key="t" :label="t" :value="t" />
              </ElSelect> </ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="证照名称" prop="licenseName"
              ><ElInput v-model="form.licenseName" maxlength="100" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="证照编号" prop="licenseNo"
              ><ElInput v-model="form.licenseNo" maxlength="50" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="发证机关" prop="issuer"
              ><ElInput v-model="form.issuer" maxlength="100" /></ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="归属主体" prop="subjectId">
              <ElSelect
                v-model="form.subjectId"
                placeholder="请选择"
                style="width: 100%"
                @change="onSubjectChange"
              >
                <ElOption v-for="s in subjectOptions" :key="s.id" :label="s.name" :value="s.id" />
              </ElSelect> </ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="发证日期" prop="issueDate">
              <ElDatePicker
                v-model="form.issueDate"
                type="date"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              /> </ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="有效期起始" prop="validStart">
              <ElDatePicker
                v-model="form.validStart"
                type="date"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              /> </ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="有效期截止" prop="validEnd">
              <ElDatePicker
                v-model="form.validEnd"
                type="date"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              /> </ElFormItem
          ></ElCol>
          <ElCol :span="12"
            ><ElFormItem label="证照状态">
              <ElSelect
                v-model="form.licenseStatus"
                placeholder="默认按有效期自动判定"
                clearable
                style="width: 100%"
              >
                <ElOption v-for="s in LICENSE_STATUSES" :key="s" :label="s" :value="s" />
              </ElSelect> </ElFormItem
          ></ElCol>
          <ElCol :span="24"
            ><ElFormItem label="证照扫描件" prop="licenseFile"
              ><FileUploadField v-model="form.licenseFile" accept="PDF/图片" /></ElFormItem
          ></ElCol>
        </ElRow>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</ElButton>
      </template>
    </ElDialog>

    <AssetDetailDrawer
      v-model="detailVisible"
      :title="detailTitle"
      :fields="detailFields"
      :attachments="detailAttachments"
    />

    <!-- 操作日志抽屉 -->
    <OperationHistoryDrawer
      v-model:open="historyVisible"
      entity-type="creditLicense"
      :entity-id="historyId"
    />
  </div>
</template>

<script setup lang="ts">
  import { ref, reactive } from 'vue'
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import { Plus, Download } from '@element-plus/icons-vue'
  import {
    getLicenseList,
    addLicense,
    updateLicense,
    deleteLicense,
    type CreditLicense
  } from '@/api/enterpriseCredit'
  import FileUploadField from './FileUploadField.vue'
  import AssetDetailDrawer from '@/components/AssetDetailDrawer/index.vue'
  import OperationHistoryDrawer from '@/components/OperationHistoryDrawer/index.vue'
  import { useCreditList } from '../useCreditList'
  import { useCreditAssets } from '../useCreditAssets'

  const props = defineProps<{ subjectOptions: { id: number; name: string }[] }>()

  // 操作日志抽屉
  const historyVisible = ref(false)
  const historyId = ref<number | null>(null)
  /** 打开某条记录的操作日志 */
  function openHistory(id: number) {
    historyId.value = id
    historyVisible.value = true
  }

  // 证照类型（对应数据字典 license_type，原型阶段用固定枚举）
  const LICENSE_TYPES = ['营业执照', '企业资质证书', '分支机构证照', '安全生产许可证', '其他']
  // 证照状态：默认按有效期自动判定（有效/即将到期/已过期），仅支持人工标注「已注销」
  // 其余状态由系统按有效期计算，故不作为可选项，避免手选后被自动判定静默覆盖
  const LICENSE_STATUSES = ['已注销']
  const statusTagMap: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
    有效: 'success',
    即将到期: 'warning',
    已过期: 'danger',
    已注销: 'info'
  }

  const filterSubjectId = ref<number | undefined>(undefined)
  const filterType = ref('')
  const { loading, list, pagination, submitLoading, fetchList } = useCreditList<CreditLicense>(
    (p) =>
      getLicenseList({
        subjectId: filterSubjectId.value,
        licenseType: filterType.value || undefined,
        ...p
      })
  )
  function handleFilter() {
    pagination.page = 1
    fetchList()
  }

  // 多选批量下载 + 查看详情
  const {
    selectedRows,
    handleSelectionChange,
    handleBatchDownload,
    detailVisible,
    detailTitle,
    detailFields,
    detailAttachments,
    openDetail
  } = useCreditAssets<CreditLicense>((row) => [row.licenseFile])

  function handleDetail(row: CreditLicense) {
    openDetail({
      title: `证照详情 - ${row.licenseName}`,
      fields: [
        { label: '证照名称', value: row.licenseName, span: 2 },
        { label: '证照类型', value: row.licenseType },
        { label: '证照编号', value: row.licenseNo },
        { label: '发证机关', value: row.issuer, span: 2 },
        { label: '归属主体', value: row.subjectName, span: 2 },
        { label: '发证日期', value: row.issueDate },
        { label: '有效期起始', value: row.validStart },
        { label: '有效期截止', value: row.validEnd },
        { label: '状态', value: row.licenseStatus },
        { label: '上传人', value: row.uploader },
        { label: '上传时间', value: row.createTime },
        { label: '最后更新人', value: row.updater },
        { label: '最后更新时间', value: row.updateTime }
      ],
      attachments: [{ label: '证照扫描件', fileName: row.licenseFile }]
    })
  }

  const dialogVisible = ref(false)
  const isEditing = ref(false)
  const formRef = ref<FormInstance>()
  const initialForm = (): Partial<CreditLicense> => ({
    id: undefined,
    licenseType: '',
    licenseName: '',
    licenseNo: '',
    issuer: '',
    issueDate: '',
    validStart: '',
    validEnd: '',
    subjectId: undefined,
    subjectName: '',
    licenseStatus: '',
    licenseFile: ''
  })
  const form = reactive<Partial<CreditLicense>>(initialForm())
  const rules: FormRules = {
    licenseType: [{ required: true, message: '请选择证照类型', trigger: 'change' }],
    licenseName: [{ required: true, message: '请输入证照名称', trigger: 'blur' }],
    licenseNo: [{ required: true, message: '请输入证照编号', trigger: 'blur' }],
    issuer: [{ required: true, message: '请输入发证机关', trigger: 'blur' }],
    subjectId: [{ required: true, message: '请选择归属主体', trigger: 'change' }],
    issueDate: [{ required: true, message: '请选择发证日期', trigger: 'change' }],
    validStart: [{ required: true, message: '请选择有效期起始', trigger: 'change' }],
    validEnd: [{ required: true, message: '请选择有效期截止', trigger: 'change' }],
    licenseFile: [{ required: true, message: '请上传证照扫描件', trigger: 'change' }]
  }

  function onSubjectChange(id: number) {
    form.subjectName = props.subjectOptions.find((s) => s.id === id)?.name || ''
  }
  function handleAdd() {
    isEditing.value = false
    dialogVisible.value = true
  }
  function handleEdit(row: CreditLicense) {
    isEditing.value = true
    Object.assign(form, row)
    dialogVisible.value = true
  }
  async function handleDelete(row: CreditLicense) {
    try {
      await ElMessageBox.confirm(`确定删除证照"${row.licenseName}"吗？`, '提示', {
        type: 'warning'
      })
      await deleteLicense(row.id)
      ElMessage.success('删除成功')
      fetchList()
    } catch (e: any) {
      if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除失败')
    }
  }
  async function handleSubmit() {
    try {
      await formRef.value?.validate()
      submitLoading.value = true
      if (isEditing.value && form.id) {
        await updateLicense({ ...form, id: form.id })
        ElMessage.success('保存成功')
      } else {
        await addLicense({ ...form })
        ElMessage.success('新增成功')
      }
      dialogVisible.value = false
      fetchList()
    } catch (e: any) {
      if (e !== false && e?.message) ElMessage.error(e.message)
    } finally {
      submitLoading.value = false
    }
  }
  function resetForm() {
    formRef.value?.resetFields()
    Object.assign(form, initialForm())
  }

  fetchList()
</script>

<style lang="scss" scoped>
  @use '../creditTab.scss';
  .toolbar-filters {
    display: flex;
    gap: 12px;
  }
  .toolbar-actions {
    flex-shrink: 0;
    display: flex;
    gap: 12px;
  }
</style>
